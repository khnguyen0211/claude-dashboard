import { test } from 'node:test';
import assert from 'node:assert/strict';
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

test('run() releases even when the work throws', async () => {
  const { dir, file } = tempLockFile();
  try {
    const lock = new MachineLock(file);
    await assert.rejects(lock.run('switch', async () => { throw new Error('boom'); }), /boom/);
    assert.equal(lock.holder(), null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
