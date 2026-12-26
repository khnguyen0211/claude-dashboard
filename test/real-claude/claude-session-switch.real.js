// Opt-in tests against REAL Claude Code (always started with --dangerously-skip-permissions).
// Run: npm run test:real-claude   (Windows; needs a logged-in `claude` on PATH)
// Safety: every test stops ONLY the Claude process it started itself; other sessions on the machine
// (including the one running these tests) are never targeted.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { listClaudeCodeSessions } from '../../src/infrastructure/claude-code/claude-session-inventory.ts';
import { planTermination } from '../../src/infrastructure/os/termination-plan.ts';
import { terminateProcesses } from '../../src/infrastructure/os/process-terminator.ts';
import { ancestorPids } from '../../src/infrastructure/claude-code/claude-process-detection.ts';
import { listAllProcesses } from '../../src/infrastructure/os/process-list.ts';
import { openClaudeSession } from '../../src/infrastructure/claude-code/claude-session-opener.ts';
import { ClaudeCliRunner } from '../../src/infrastructure/claude-code/claude-cli-runner.ts';
import { SKIP_UNLESS_WINDOWS as SKIP, isAlive, killTree, removeDir, waitFor, findWindowShell, renewTokenFirst } from './real-claude-helpers.js';

if (process.platform === 'win32') await renewTokenFirst(); // these tests kill the Claude Code they open

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROBE = path.join(HERE, '..', 'fixtures', 'stop-ancestor-claude-probe.mjs').replace(/\\/g, '/');
test('"Mở Claude" opens a real session that the inventory lists and the switch stops with its tree', { skip: SKIP, timeout: 90_000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-real-'));
  const marker = `cad-real-${process.pid}`;
  const startedAt = Date.now() - 1000; // safety: only a Claude process created by THIS test may be stopped
  // The dashboard's own launcher: new console window, `claude --dangerously-skip-permissions`
  const target = { id: marker, envConfigDir: null, profile: { email: marker } };
  await openClaudeSession({ target, session: { kind: 'new', sessionId: crypto.randomUUID() }, cwd: dir, title: marker, terminal: 'powershell' });
  try {
    const { session, processes } = await waitFor(async () => {
      const inv = await listClaudeCodeSessions(new ClaudeCliRunner());
      const shell = findWindowShell(inv.processes, marker);
      const createdMs = (pid) => inv.processes.find((p) => p.ProcessId === pid)?.CreatedMs ?? 0;
      const found = shell && inv.sessions.find((s) => createdMs(s.pid) >= startedAt && ancestorPids(inv.processes, s.pid).has(shell.ProcessId));
      return found && { session: found, processes: inv.processes };
    }, 45_000, 'the new Claude session in the inventory');
    assert.match(session.commandLine, /--dangerously-skip-permissions/);
    assert.equal(session.isAncestor, false);
    const steps = planTermination(processes, [session.pid], process.pid);
    assert.deepEqual(steps, [{ pid: session.pid, tree: true }]);
    await terminateProcesses(steps);
    assert.equal(isAlive(session.pid), false);
  } finally {
    const shell = findWindowShell(await listAllProcesses(), marker);
    if (shell) killTree(shell.ProcessId);
    removeDir(dir);
  }
});

test('a Claude session that is an ANCESTOR is stopped alone and the requesting process survives', { skip: SKIP, timeout: 120_000 }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-real-'));
  const marker = `cad-real-probe-${process.pid}`;
  const out = path.join(dir, 'result.json').replace(/\\/g, '/');
  const settings = path.join(dir, 'settings.json');
  // SessionStart hook = a child of that Claude process (official hooks, passed with --settings)
  fs.writeFileSync(settings, JSON.stringify({
    hooks: { SessionStart: [{ hooks: [{ type: 'command', command: `node "${PROBE}" "${out}" "${marker}"` }] }] },
  }));
  // `/usage` is a local command (no model call); -n puts the marker on the command line
  const args = ['-p', '/usage', '--dangerously-skip-permissions', '--no-session-persistence', '--settings', settings, '-n', marker];
  // Started the way the app starts claude: ClaudeCliRunner, no shell (the path needs no quoting)
  const claude = new ClaudeCliRunner().spawn({ envConfigDir: null }, args, { cwd: dir });
  claude.stdout.resume();
  claude.stderr.resume();
  try {
    await new Promise((resolve) => claude.on('close', resolve));
    const result = await waitFor(() => {
      const data = fs.existsSync(out) && JSON.parse(fs.readFileSync(out, 'utf8'));
      return data && data.phase !== 'before-stop' && data;
    }, 30_000, 'the probe result');
    assert.equal(result.error, undefined, result.error);
    assert.deepEqual(result.steps.at(-1), { pid: result.target, tree: false }); // ancestor stopped alone
    assert.equal(result.targetAlive, false);
    assert.equal(result.probeSurvived, true);
  } finally {
    killTree(claude.pid);
    removeDir(dir);
  }
});
