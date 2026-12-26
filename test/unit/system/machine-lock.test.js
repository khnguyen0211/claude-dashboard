import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MachineLock, LockBusyError } from '../../../src/infrastructure/system/machine-lock.ts';

function tempLockFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lock-'));
  return { dir, file: path.join(dir, 'nested', 'test.lock') };
}

test('acquire, holder, release', () => {
  const { dir, file } = tempLockFile();
  try {
    const lock = new MachineLock(file);
    assert.equal(lock.holder(), null);
    const handle = lock.acquire('switch');
    assert.equal(lock.holder().pid, process.pid);
    assert.equal(lock.holder().purpose, 'switch');
    assert.equal('token' in lock.holder(), true);
    handle.release();
    assert.equal(lock.holder(), null);
    assert.equal(fs.existsSync(file), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a second acquire (same or other process) fails while the holder is alive', () => {
  const { dir, file } = tempLockFile();
  try {
    const first = new MachineLock(file).acquire('switch');
    const other = new MachineLock(file); // e.g. the CLI
    assert.throws(() => other.acquire('switch'), (err) => err instanceof LockBusyError && err.holder.pid === process.pid);
    first.release();
    other.acquire('switch').release();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('a lock left by a dead process is stale and taken over', () => {
  const { dir, file } = tempLockFile();
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ pid: 424242, purpose: 'switch', token: 'old' }));
    const lock = new MachineLock(file, { isProcessAlive: (pid) => pid === process.pid });
    assert.equal(lock.holder(), null);
    const handle = lock.acquire('switch');
    assert.equal(lock.holder().pid, process.pid);
    handle.release();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('release never removes a lock now owned by someone else', () => {
  const { dir, file } = tempLockFile();
  try {
    const lock = new MachineLock(file);
    const handle = lock.acquire('switch');
    fs.writeFileSync(file, JSON.stringify({ pid: process.pid, purpose: 'other', token: 'someone-else' }));
    handle.release();
    assert.equal(lock.holder().purpose, 'other');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

/** A lock another process left: `over` = what differs from a fresh one of this start of the machine. */
function leftLock(over = {}) {
  const { dir, file } = tempLockFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const [now, bootAt] = [Date.parse('2026-12-26T10:00:00Z'), Date.parse('2026-12-26T08:00:00Z')];
  fs.writeFileSync(file, JSON.stringify({ pid: 4242, purpose: 'switch to b', acquiredAt: new Date(now - 60_000).toISOString(), bootAt, token: 'theirs', ...over }));
  const asked = [];
  const options = { isProcessAlive: () => true, now: () => now, bootAt: () => bootAt, startedAt: (pid) => (asked.push(pid), null) };
  return { file, asked, now, options, lock: (more = {}) => new MachineLock(file, { ...options, ...more }), clean: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

test('T3: the machine was started again since: the pid belongs to another program, the lock is stale', () => {
  const t = leftLock({ bootAt: Date.parse('2026-12-25T08:00:00Z') });
  assert.equal(t.lock().holder(), null);
  t.lock().acquire('switch to c').release();
  t.clean();
});

test('T3: an old lock: stale when the process with its pid started after it, held when it did not or that is not known', () => {
  const t = leftLock({ acquiredAt: '2026-12-26T09:00:00.000Z' });
  assert.equal(t.lock({ startedAt: () => Date.parse('2026-12-26T09:30:00Z') }).holder(), null);
  assert.equal(t.lock({ startedAt: () => Date.parse('2026-12-26T08:30:00Z') }).holder().pid, 4242, 'the laptop slept in the middle of a switch');
  const unknown = t.lock();
  assert.equal(unknown.holder().pid, 4242);
  unknown.holder();
  assert.deepEqual(t.asked, [4242], 'asked once: it costs a PowerShell');
  t.clean();
});

test('a fresh lock trusts the pid and asks nothing; one of an older version (no start of the machine) too', () => {
  for (const over of [{}, { bootAt: undefined }]) {
    const t = leftLock(over);
    assert.deepEqual([t.lock().holder().pid, t.asked], [4242, []]);
    t.clean();
  }
});

test('T9: the file is complete from its first moment; an unreadable young one counts as held, an old one is cleared', () => {
  const t = leftLock();
  fs.writeFileSync(t.file, '');
  const young = t.lock({ now: () => fs.statSync(t.file).mtimeMs + 1000 });
  assert.throws(() => young.acquire('x'), LockBusyError);
  const old = t.lock({ now: () => fs.statSync(t.file, { throwIfNoEntry: false })?.mtimeMs + 60_000 });
  old.acquire('x').release();
  assert.deepEqual(fs.readdirSync(path.dirname(t.file)), [], 'nothing left behind');
  t.clean();
});

test('T9: many processes at once, over a stale lock: one after the other, never two holders', async () => {
  const t = leftLock({ bootAt: 1 });
  const url = new URL('../../../src/infrastructure/system/machine-lock.ts', import.meta.url).href;
  const [counter] = [path.join(path.dirname(t.file), 'counter')];
  // Each one takes the lock 15 times and does a read-modify-write that loses a step when two are inside
  const program = `
    const fs = require('node:fs');
    import(${JSON.stringify(url)}).then(async ({ MachineLock }) => {
      const lock = new MachineLock(${JSON.stringify(t.file)});
      for (let i = 0; i < 15; ) {
        let handle;
        try { handle = lock.acquire('p'); } catch { await new Promise((r) => setTimeout(r, 1)); continue; }
        const n = fs.existsSync(${JSON.stringify(counter)}) ? Number(fs.readFileSync(${JSON.stringify(counter)}, 'utf8')) : 0;
        await new Promise((r) => setTimeout(r, 1));
        fs.writeFileSync(${JSON.stringify(counter)}, String(n + 1));
        handle.release();
        i++;
      }
    });`;
  const codes = await Promise.all(Array.from({ length: 6 }, () => new Promise((resolve) => spawn(process.execPath, ['-e', program], { stdio: 'inherit' }).on('exit', resolve))));
  assert.deepEqual(codes, [0, 0, 0, 0, 0, 0]);
  assert.equal(fs.readFileSync(counter, 'utf8'), '90');
  t.clean();
});
