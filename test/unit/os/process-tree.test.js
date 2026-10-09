import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ProcessTree } from '../../../src/infrastructure/os/process-tree.ts';
import { planTermination } from '../../../src/infrastructure/os/termination-plan.ts';
import { buildSessionInventory } from '../../../src/infrastructure/claude-code/claude-session-inventory.ts';

const p = (ProcessId, ParentProcessId, CreatedMs, Name = 'x.exe', CommandLine = '') => ({ ProcessId, ParentProcessId, CreatedMs, Name, CommandLine });

// Real case seen 07/10/2026: explorer.exe (old) still records ParentProcessId 1652, a PID that Windows
// reused for a cmd.exe started much later by an MCP server of ANOTHER Claude session (38188).
const CLAUDE = 'C:\\nvm4w\\nodejs\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe';
const PROCS = [
  p(38188, 7064, 5_000, 'claude.exe', `"${CLAUDE}" --dangerously-skip-permissions`), // the other session
  p(1652, 38188, 6_000, 'cmd.exe'), // started by that session (reused PID)
  p(31928, 1652, 1_000, 'explorer.exe'), // created long BEFORE 1652: the link is stale
  p(40944, 31928, 2_000, 'cmd.exe'),
  p(50680, 40944, 3_000, 'claude.exe', `"${CLAUDE}" --dangerously-skip-permissions`), // session that started the dashboard
  p(12, 50680, 4_000, 'node.exe', 'node server.js'), // the dashboard (self)
];

test('a parent created after its child is a reused PID: the link is ignored', () => {
  const tree = new ProcessTree(PROCS);
  assert.equal(tree.parentOf(31928), null);
  assert.equal(tree.parentOf(40944), 31928);
  assert.deepEqual([...tree.ancestorsOf(12)], [12, 50680, 40944, 31928]);
  assert.deepEqual(tree.childrenOf(1652), []); // explorer is not its child
});

test('without creation times (POSIX snapshot) links are used as they are', () => {
  const tree = new ProcessTree([{ ProcessId: 2, ParentProcessId: 1 }, { ProcessId: 1, ParentProcessId: 0 }]);
  assert.deepEqual([...tree.ancestorsOf(2)], [2, 1]);
});

test('PID reuse cannot make an unrelated session look like the one the dashboard runs inside', () => {
  const sessions = buildSessionInventory({ processes: PROCS, agents: [], selfPid: 12 });
  assert.deepEqual(sessions.map((s) => [s.pid, s.isAncestor]), [[38188, false], [50680, true]]);
});

test('PID reuse cannot make the plan skip or stop the wrong processes', () => {
  assert.deepEqual(planTermination(PROCS, [38188, 50680], 12), [
    { pid: 38188, tree: true }, // a normal session: whole tree (its tree does NOT contain explorer)
    { pid: 50680, tree: false }, // the real ancestor: alone
  ]);
});
