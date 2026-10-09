import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planTermination } from '../lib/accounts/claude-process-termination-plan.js';

// Tree:  1 explorer
//        ├─ 10 claude (session A, started the dashboard)
//        │   ├─ 11 bash ── 12 node server.js (self) ── 13 claude -p (child of self)
//        │   └─ 14 mcp server (child of session A)
//        └─ 20 claude (session B) ── 21 mcp server
const PROCS = [
  [1, 0], [10, 1], [11, 10], [12, 11], [13, 12], [14, 10], [20, 1], [21, 20],
].map(([ProcessId, ParentProcessId]) => ({ ProcessId, ParentProcessId }));
const SELF = 12;

test('a session that is not an ancestor is stopped with its whole tree', () => {
  assert.deepEqual(planTermination(PROCS, [20], SELF), [{ pid: 20, tree: true }]);
});

test('an ancestor session is stopped alone, after the subtrees that do not lead to this process', () => {
  assert.deepEqual(planTermination(PROCS, [10], SELF), [{ pid: 14, tree: true }, { pid: 10, tree: false }]);
});

test('never plans to stop this process or the processes between it and the ancestor', () => {
  const steps = planTermination(PROCS, [10, 20, 13, SELF], SELF);
  const pids = steps.map((s) => s.pid);
  assert.equal(pids.includes(SELF), false);
  assert.equal(pids.includes(11), false); // the shell between session A and self
  assert.ok(steps.some((s) => s.pid === 13 && s.tree)); // a claude -p started by self is stopped
});

test('non-ancestor steps come first, ancestors last; duplicates are planned once', () => {
  const steps = planTermination(PROCS, [10, 20, 20], SELF);
  assert.deepEqual(steps.map((s) => s.pid), [20, 14, 10]);
});

test('console hosts (conhost.exe) of an ancestor are left to exit by themselves', () => {
  const procs = [...PROCS, { ProcessId: 15, ParentProcessId: 10, Name: 'conhost.exe' }, { ProcessId: 16, ParentProcessId: 10, Name: 'OpenConsole.exe' }];
  assert.deepEqual(planTermination(procs, [10], SELF), [{ pid: 14, tree: true }, { pid: 10, tree: false }]);
});

test('empty input plans nothing', () => {
  assert.deepEqual(planTermination(PROCS, [], SELF), []);
});
