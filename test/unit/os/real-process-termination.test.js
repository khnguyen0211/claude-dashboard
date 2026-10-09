// Real OS processes (no Claude): the termination plan + executor stop an "ancestor" without
// stopping the process that asked, and stop the ancestor's other subtrees. Windows only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listAllProcesses } from '../../../src/infrastructure/os/process-list.ts';
import { terminateProcesses } from '../../../src/infrastructure/os/process-terminator.ts';
import { planTermination } from '../../../src/infrastructure/os/termination-plan.ts';

const FIXTURE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'fixtures', 'process-tree.mjs');
const isAlive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

async function waitFor(fn, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  while (!fn()) {
    if (Date.now() > deadline) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 100));
  }
}

test('stopping an ancestor alone keeps the requesting process alive; its other subtrees are stopped', { skip: process.platform !== 'win32' }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tree-'));
  const out = path.join(dir, 'pids.json');
  spawn(process.execPath, [FIXTURE, 'parent', out], { stdio: 'ignore', windowsHide: true });
  let pids;
  try {
    await waitFor(() => fs.existsSync(out));
    pids = JSON.parse(fs.readFileSync(out, 'utf8'));
    // From the point of view of "child" (stands in for the dashboard started inside a Claude session)
    const steps = planTermination(await listAllProcesses(), [pids.parent], pids.child);
    assert.deepEqual(steps, [{ pid: pids.sibling, tree: true }, { pid: pids.parent, tree: false }]);
    await terminateProcesses(steps);
    assert.equal(isAlive(pids.parent), false);
    assert.equal(isAlive(pids.sibling), false);
    assert.equal(isAlive(pids.child), true, 'the requesting process must survive');
  } finally {
    for (const pid of Object.values(pids || {})) if (isAlive(pid)) execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
