import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSessionInventory, findUnconfirmedSessions } from '../../../src/infrastructure/claude-code/claude-session-inventory.ts';

const CLAUDE = 'C:\\nvm4w\\nodejs\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe';
const proc = (ProcessId, ParentProcessId, Name = 'claude.exe', CommandLine = `"${CLAUDE}" --dangerously-skip-permissions`) => ({
  ProcessId, ParentProcessId, Name, ExecutablePath: Name === 'claude.exe' ? CLAUDE : 'C:\\node.exe', CommandLine,
});

// 10 = interactive session that started the dashboard (12); 20 = another session; 30 = Chrome bridge;
// 40 = a `claude -p` that `claude agents` does not list; 50 = unrelated node
const PROCESSES = [
  proc(1, 0, 'explorer.exe', 'explorer'),
  proc(10, 1), proc(11, 10, 'bash.exe', 'bash'), proc(12, 11, 'node.exe', 'node server.js'),
  proc(20, 1), proc(30, 1, 'claude.exe', `"${CLAUDE}" "--chrome-native-host"`),
  proc(40, 12, 'claude.exe', `"${CLAUDE}" -p /usage`), proc(50, 1, 'node.exe', 'node other.js'),
];
// Shape printed by `claude agents --json` (Claude Code 2.1.292)
const AGENTS = [
  { pid: 10, cwd: 'C:\\work\\a', kind: 'interactive', startedAt: 1, sessionId: 's-10', name: 'a-1', status: 'busy' },
  { pid: 20, cwd: 'C:\\work\\b', kind: 'interactive', startedAt: 2, sessionId: 's-20', name: 'b-2', status: 'idle' },
  { pid: 99, cwd: 'C:\\gone', kind: 'background', startedAt: 3, sessionId: 's-99', name: 'gone', status: 'idle' }, // no longer running
];

test('lists every running Claude Code process, described by claude agents when it knows it', () => {
  const sessions = buildSessionInventory({ processes: PROCESSES, agents: AGENTS, selfPid: 12 });
  assert.deepEqual(sessions.map((s) => [s.pid, s.kind]), [[10, 'interactive'], [20, 'interactive'], [30, 'chrome-bridge'], [40, 'process']]);
  const a = sessions.find((s) => s.pid === 10);
  assert.deepEqual([a.cwd, a.name, a.sessionId, a.status, a.isAncestor], ['C:\\work\\a', 'a-1', 's-10', 'busy', true]);
  assert.equal(sessions.find((s) => s.pid === 20).isAncestor, false);
  assert.match(sessions.find((s) => s.pid === 40).commandLine, /-p \/usage/);
});

test('works from the OS list alone when claude agents is unavailable', () => {
  const sessions = buildSessionInventory({ processes: PROCESSES, agents: [], selfPid: 12 });
  assert.deepEqual(sessions.map((s) => s.pid), [10, 20, 30, 40]);
  assert.equal(sessions[0].cwd, null);
});

test('sessions missing from the confirmed preview are reported; no preview means no check', () => {
  const sessions = buildSessionInventory({ processes: PROCESSES, agents: AGENTS, selfPid: 12 });
  assert.deepEqual(findUnconfirmedSessions(sessions, [10, 20, 30]).map((s) => s.pid), [40]);
  assert.deepEqual(findUnconfirmedSessions(sessions, [10, 20, 30, 40, 77]), []); // gone since the preview: fine
  assert.deepEqual(findUnconfirmedSessions(sessions, null), []);
});
