// Opt-in (`npm run test:real-claude`): the dashboard opens a chosen conversation with REAL Claude Code (plans/05 §5.9,
// step 7.4). One conversation is made in a throwaway folder (Haiku, a cent), then the dashboard's own launcher
// (`openClaudeSession`: the exact command lines of new / resume / fork) opens it, and the dashboard's own "running"
// reader (`SharedSessionList` over `claude agents --json`) must see the session id each command line names:
//   resume  -> the same id runs (the window is "Đang chạy" for the list, so another Tiếp tục asks first)
//   fork    -> the copy runs under the id the dashboard made (--fork-session --session-id), the original is untouched
//   new     -> the id the dashboard made runs
// Resume / fork / new send no prompt (no tokens). Only the windows this test opens are closed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SharedSessionList } from '../../src/infrastructure/claude-code/shared-session-list.ts';
import { ClaudeCliRunner } from '../../src/infrastructure/claude-code/claude-cli-runner.ts';
import { currentLayout } from '../../src/infrastructure/claude-code/claude-config-layout.ts';
import { projectDirsFor } from '../../src/infrastructure/claude-code/claude-project-dirs.ts';
import { defaultClaudeSessionManager } from '../../src/infrastructure/claude-code/claude-session-manager.ts';
import { openClaudeSession } from '../../src/infrastructure/claude-code/claude-session-opener.ts';
import { listAllProcesses } from '../../src/infrastructure/os/process-list.ts';
import { readLines, runInteractive, transcriptsOf, turnEnded } from './interactive-claude-window.js';
import { SKIP_UNLESS_WINDOWS as SKIP, findWindowShell, killTree, removeDir, waitFor, renewTokenFirst } from './real-claude-helpers.js';
import { removeTranscriptDirs } from './transcript-scenarios.js';

if (process.platform === 'win32') await renewTokenFirst(); // these tests kill the Claude Code they open

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MARK = 'cad-conversations-real';
const sessions = defaultClaudeSessionManager(process.env, new ClaudeCliRunner());

/** What the dashboard's "running" reader says about `sid` (a fresh cache each time: no stale answer). */
const runningKind = async (sid) => (await new SharedSessionList(sessions).bySessionId()).get(sid) ?? null;

/** Opens `session` exactly as the dashboard does, waits until Claude Code reports `expectRunning`, closes the window. */
async function openAsDashboard(cwd, session, expectRunning, marker) {
  await openClaudeSession({ target: { id: marker, envConfigDir: null, profile: { email: marker } }, session, cwd, title: marker, terminal: 'powershell' });
  try {
    return await waitFor(async () => (await runningKind(expectRunning)) ?? false, 60_000, `${marker}: ${expectRunning} running`);
  } finally {
    const shell = findWindowShell(await listAllProcesses(), marker);
    if (shell) killTree(shell.ProcessId);
  }
}

test('resume / fork / new open the chosen conversation; claude agents --json names it running', { skip: SKIP, timeout: 10 * 60_000 }, async (t) => {
  // A trusted folder OUTSIDE this repo (see transcript-contract.real.js)
  const parent = path.join(HERE, '..', '..', '..', '.tmp-cad-transcript-fixtures');
  fs.mkdirSync(parent, { recursive: true });
  const root = fs.mkdtempSync(path.join(parent, `${MARK}-`));
  const marker = (step) => `${MARK}-${process.pid}-${step}`;
  const original = globalThis.crypto.randomUUID();
  const copy = globalThis.crypto.randomUUID();
  const fresh = globalThis.crypto.randomUUID();
  const fileOf = (sid) => transcriptsOf(root).find((f) => path.basename(f) === `${sid}.jsonl`) ?? '';
  try {
    await runInteractive({
      cwd: root,
      args: `--session-id ${original} 'Reply with the single word ok and nothing else'`,
      marker: marker('make'),
      done: () => turnEnded(readLines(fileOf(original))),
    });
    const before = fs.readFileSync(fileOf(original), 'utf8');

    assert.equal(await openAsDashboard(root, { kind: 'resume', sessionId: original }, original, marker('resume')), 'interactive');
    t.diagnostic(`resume: ${original} reported interactive`);
    assert.equal(await openAsDashboard(root, { kind: 'fork', sessionId: original, copyId: copy }, copy, marker('fork')), 'interactive');
    t.diagnostic(`fork: the copy ${copy} reported interactive`);
    assert.ok(fs.readFileSync(fileOf(original), 'utf8').startsWith(before), 'the original transcript is only ever appended to');
    assert.equal(await openAsDashboard(root, { kind: 'new', sessionId: fresh }, fresh, marker('new')), 'interactive');
    t.diagnostic(`new: ${fresh} reported interactive`);
  } finally {
    removeTranscriptDirs(projectDirsFor(currentLayout().live().projectsDir, root), MARK);
    removeDir(root);
  }
});
