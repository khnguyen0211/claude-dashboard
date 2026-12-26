// Opt-in (`npm run test:real-claude`), plans/16 §4 row 15: REAL Claude Code closed the way a switch closes it leaves its
// terminal as it was before Claude started — in Windows Terminal and in a PowerShell window. The terminal itself is asked
// (keyboard protocol, bracketed paste, screen, mouse) before Claude and after the close; the console must read lines again.
// No prompt is sent (no tokens). Only the Claude process and windows this test opens are touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { claudeEnvFor } from '../../src/infrastructure/claude-code/claude-cli-env.ts';
import { OsClaudeSessionManager } from '../../src/infrastructure/claude-code/claude-session-manager.ts';
import { openConsoleWindow } from '../../src/infrastructure/os/open-console-window.ts';
import { openWindowsTerminalTab } from '../../src/infrastructure/os/open-windows-terminal.ts';
import { listAllProcesses } from '../../src/infrastructure/os/process-list.ts';
import { ProcessTree } from '../../src/infrastructure/os/process-tree.ts';
import { restoreConsoleModes } from '../../src/infrastructure/os/restore-console-modes.ts';
import { SKIP_UNLESS_WINDOWS as SKIP, findWindowShell, killTree, removeDir, waitFor, renewTokenFirst } from './real-claude-helpers.js';

if (process.platform === 'win32') await renewTokenFirst(); // these tests kill the Claude Code they open

const PROBE = path.resolve(import.meta.dirname, '..', 'fixtures', 'terminal-modes-probe.mjs').replace(/\\/g, '/');
/** Claude's screen is up well before this (it switches the modes on first); nothing to wait on from outside. */
const SCREEN_MS = 6000;

async function closeLikeASwitch(terminal) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-real-tty-'));
  const out = path.join(dir, 'modes.jsonl').replace(/\\/g, '/');
  const marker = `cad-real-tty-${terminal}-${process.pid}`;
  const states = () => (fs.existsSync(out) ? fs.readFileSync(out, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []);
  const probe = (label) => `node '${PROBE}' '${out}' ${label}`;
  const command = `$m = '${marker}'; ${probe('before')}; claude --dangerously-skip-permissions; ${probe('after')}; Start-Sleep 30`;
  const env = claudeEnvFor({ envConfigDir: null });
  if (terminal === 'wt') await openWindowsTerminalTab({ title: marker, command, cwd: dir, env });
  else openConsoleWindow({ title: marker, command, cwd: dir, env, noProfile: true });
  try {
    const claude = await waitFor(async () => {
      const all = await listAllProcesses();
      const shell = findWindowShell(all, marker);
      const tree = new ProcessTree(all);
      return shell && all.find((p) => /^claude/i.test(p.Name) && tree.parentOf(p.ProcessId) === shell.ProcessId);
    }, 30_000, `${terminal}: Claude Code started`);
    await new Promise((r) => setTimeout(r, SCREEN_MS));
    await new OsClaudeSessionManager().stop([{ pid: claude.ProcessId }]);
    await waitFor(() => states().length === 2, 15_000, `${terminal}: the terminal's state after the close`);
    const shell = findWindowShell(await listAllProcesses(), marker);
    const consoleMode = (await restoreConsoleModes([shell.ProcessId])).get(shell.ProcessId);
    return { before: states()[0], after: states()[1], consoleMode };
  } finally {
    const shell = findWindowShell(await listAllProcesses(), marker);
    if (shell) killTree(shell.ProcessId);
    removeDir(dir);
  }
}

test('a terminal is as usable after the close as before Claude started', { skip: SKIP, timeout: 90_000 }, async () => {
  const results = await Promise.all(['wt', 'console'].map(closeLikeASwitch));
  for (const { before, after, consoleMode } of results) {
    assert.equal(before.kitty, 0, 'the terminal answers, plain keys at the start');
    assert.deepEqual({ ...after, label: '' }, { ...before, label: '' });
    assert.equal(consoleMode, 'untouched', 'the console reads lines: nothing left to restore');
  }
});
