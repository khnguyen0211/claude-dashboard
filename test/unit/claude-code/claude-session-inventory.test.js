import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildSessionInventory, listClaudeCodeSessions } from '../../../src/infrastructure/claude-code/claude-session-inventory.ts';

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

test('T1: a process Claude Code reports as its own is always there, wherever its program is; one nobody knows is marked', () => {
  const odd = (ProcessId) => ({ ...proc(ProcessId, 1), ExecutablePath: 'D:\\tools\\claude.exe', CommandLine: 'claude' });
  const processes = [odd(60), odd(61), { ...proc(62, 1, 'renamed.exe', 'renamed'), ExecutablePath: 'D:\\tools\\renamed.exe' }];
  const agents = [{ pid: 60, sessionId: 's-60', cwd: 'C:\\work' }, { pid: 62, sessionId: 's-62' }];
  const sessions = buildSessionInventory({ processes, agents, selfPid: 12 });
  assert.deepEqual(sessions.map((s) => [s.pid, s.recognised, s.commandLine]), [[60, true, 'claude'], [61, false, 'D:\\tools\\claude.exe'], [62, true, 'renamed']]);
});

test('works from the OS list alone when claude agents is unavailable', () => {
  const sessions = buildSessionInventory({ processes: PROCESSES, agents: [], selfPid: 12 });
  assert.deepEqual(sessions.map((s) => s.pid), [10, 20, 30, 40]);
  assert.equal(sessions[0].cwd, null);
});

test('a session of an account in a terminal of its own carries that account; the machine account\'s ones carry none', () => {
  const account = { id: 'b', email: 'b@example.com' };
  const sessions = buildSessionInventory({ processes: PROCESSES, agents: [AGENTS[0], { ...AGENTS[1], account }], selfPid: 12 });
  assert.deepEqual(sessions.map((s) => s.account), [null, account, null, null]);
});

test('other accounts are asked only when their folder has session files (no process started otherwise)', { skip: process.platform !== 'win32' }, async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-inventory-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'busy', 'sessions'), { recursive: true });
  fs.writeFileSync(path.join(root, 'busy', 'sessions', '1.json'), '{}');
  fs.mkdirSync(path.join(root, 'idle', 'sessions'), { recursive: true });
  const asked = [];
  const cli = { run: async (target) => { asked.push(target.envConfigDir); return { code: 0, stdout: '[]', stderr: '' }; } };
  const others = ['busy', 'idle', 'never-used'].map((id) => ({ id, email: `${id}@example.com`, configDir: path.join(root, id) }));
  assert.deepEqual((await listClaudeCodeSessions(cli, { others })).unread, []);
  assert.deepEqual(asked, [null, path.join(root, 'busy')]);
  // T4: a config that does not answer is named, the others still count
  const half = { run: async (target) => (target.envConfigDir ? { code: 1, stdout: '', stderr: 'boom' } : { code: 0, stdout: '[]', stderr: '' }) };
  assert.deepEqual((await listClaudeCodeSessions(half, { others })).unread, ['busy']);
});

test('B14: the search helper a session starts under its own program (2.1.358) is not a session of its own', () => {
  const exe = 'C:\\Users\\u\\.local\\bin\\claude.exe';
  const helper = (ProcessId, ParentProcessId) => ({ ...proc(ProcessId, ParentProcessId), ExecutablePath: exe, CommandLine: 'rg --ant-search-server' });
  const session = { ...proc(70, 1), ExecutablePath: exe, CommandLine: `"${exe}" --dangerously-skip-permissions` };
  const nested = { ...proc(71, 70), ExecutablePath: exe, CommandLine: 'claude -p hi' };
  const list = (processes, agents = []) => buildSessionInventory({ processes, agents, selfPid: 12 }).map((s) => s.pid);
  assert.deepEqual(list([session, nested, helper(72, 70)]), [70, 71], 'a claude started by a session is still one');
  assert.deepEqual(list([helper(72, 9999)]), [72], 'nobody it belongs to: shown, never ignored in silence');
  assert.deepEqual(list([session, helper(72, 70)], [{ pid: 72, sessionId: 's' }]), [70, 72], 'what Claude Code reports always counts');
});

test("R9: Claude Code asked for its own list (by this app, or another copy of it) is not a session", () => {
  const exe = 'C:\\Users\\u\\.local\\bin\\claude.exe';
  const run = (ProcessId, args) => ({ ...proc(ProcessId, 12), ExecutablePath: exe, CommandLine: `"${exe}" ${args}` });
  const processes = [run(80, 'agents --json'), run(81, '--version'), run(82, '-p "how do agents work" --json-schema x'), run(83, 'auth login')];
  assert.deepEqual(buildSessionInventory({ processes, agents: [], selfPid: 12 }).map((s) => s.pid), [82, 83]);
});
