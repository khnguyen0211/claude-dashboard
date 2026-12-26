// Opt-in (`npm run test:real-claude`): a turn branch (plans/09-conversation-branch.md §2.5, K1–K7) with REAL Claude Code
// (Haiku, a few cents, console windows open and close). One conversation is played in a throwaway folder:
//   turn 0 "remember APPLE" · turn 1 "remember BANANA" · turn 2 a Bash tool the window is killed in (an interrupted tool)
//   · turn 3 "ok" · /compact · turn 4 "ok"
// then the dashboard's own TurnBrancher (Agent SDK forkSession in a worker) branches it at chosen turns, the point picked by
// the dashboard's own transcript reader (TranscriptTurnReader.branchPoints), and real Claude Code resumes each branch:
//   K1  branch after turn 0 -> Claude knows APPLE, not BANANA
//   K1b the first prompt typed in a branch hangs under the branch point (not under the title line the SDK appends)
//   K2  branch after the interrupted tool turn -> resumes and answers
//   K3  branch after the turn just before /compact -> resumes and answers
//   K5  every line of a branch keeps the interactive entrypoint (listed like Claude Code's /resume lists it)
//   K6  branching while the original runs in another window: the original is only appended to
//   E2E the dashboard's own launcher (openClaudeSession, resume <branch>) opens the branch: `claude agents --json` names it
// Only this test's windows and the throwaway folder's transcripts are removed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SharedSessionList } from '../../src/infrastructure/claude-code/shared-session-list.ts';
import { ClaudeCliRunner } from '../../src/infrastructure/claude-code/claude-cli-runner.ts';
import { currentLayout } from '../../src/infrastructure/claude-code/claude-config-layout.ts';
import { projectDirsFor, projectSlug } from '../../src/infrastructure/claude-code/claude-project-dirs.ts';
import { defaultClaudeSessionManager } from '../../src/infrastructure/claude-code/claude-session-manager.ts';
import { openClaudeSession } from '../../src/infrastructure/claude-code/claude-session-opener.ts';
import { TranscriptLineParser } from '../../src/infrastructure/claude-code/conversations/transcript-line-parser.ts';
import { TranscriptTurnReader } from '../../src/infrastructure/claude-code/conversations/transcript-turn-reader.ts';
import { SdkTurnBrancher } from '../../src/infrastructure/claude-code/turn-branching/sdk-turn-brancher.ts';
import { listAllProcesses } from '../../src/infrastructure/os/process-list.ts';
import { sanitizeTranscript } from './fixture-sanitizer.js';
import { readLines, runInteractive, transcriptsOf, turnEnded } from './interactive-claude-window.js';
import { SKIP_UNLESS_WINDOWS as SKIP, findWindowShell, killTree, removeDir, waitFor, renewTokenFirst } from './real-claude-helpers.js';
import { removeTranscriptDirs } from './transcript-scenarios.js';

if (process.platform === 'win32') await renewTokenFirst(); // these tests kill the Claude Code they open

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MARK = 'cad-turn-branch-real';
const LIVE = { id: 'live', envConfigDir: null, profile: null };

const textOf = (line) => {
  const c = line?.message?.content;
  return typeof c === 'string' ? c : Array.isArray(c) ? c.map((b) => b.text ?? '').join(' ') : '';
};
const lastReply = (lines) => textOf(lines.findLast((l) => l.type === 'assistant' && textOf(l).trim()));

test('turn branch: real Claude Code resumes a branch made at a chosen turn (K1–K6)', { skip: SKIP, timeout: 40 * 60_000 }, async (t) => {
  const parent = path.join(HERE, '..', '..', '..', '.tmp-cad-transcript-fixtures'); // trusted, outside the repo
  fs.mkdirSync(parent, { recursive: true });
  const root = fs.mkdtempSync(path.join(parent, `${MARK}-`));
  const marker = (step) => `${MARK}-${process.pid}-${step}`;
  const sid = globalThis.crypto.randomUUID();
  const fileOf = (id) => transcriptsOf(root).find((f) => path.basename(f) === `${id}.jsonl`) ?? '';
  const lines = (id) => readLines(fileOf(id));
  const prompts = (id) => lines(id).filter((l) => l.type === 'user' && l.origin?.kind === 'human').length;
  const play = (args, done, step, timeoutMs) => runInteractive({ cwd: root, args, marker: marker(step), done, timeoutMs });
  const reader = new TranscriptTurnReader(TranscriptLineParser.load());
  const brancher = new SdkTurnBrancher();
  const version = (await new ClaudeCliRunner().run({ envConfigDir: null }, ['--version'], { timeoutMs: 30_000, mayRefreshToken: false })).stdout.trim().split(/\s/)[0];
  t.diagnostic(`Claude Code ${version}, branch engine ${JSON.stringify(brancher.available())}`);

  /** Branch `sid` after turn `turn` the way the dashboard does: the point from the reader, the branch from the brancher. */
  const branchAt = async (turn) => {
    const page = await reader.page(fileOf(sid), null, 50);
    const point = page.branchPoints[turn - page.first];
    assert.ok(point, `turn ${turn} has a branch point`);
    const made = await brancher.branch(LIVE, { sessionId: sid, point });
    t.diagnostic(`branch after turn ${turn}: ${made.sessionId} in ${made.ms} ms (${made.engine} ${made.engineVersion})`);
    return { ...made, point };
  };
  /** Resume `branch` interactively with `prompt`, as the dashboard's terminal does; returns the branch's lines. */
  const resume = async (branch, prompt, step) => {
    const before = lines(branch).length;
    await play(`--resume ${branch} '${prompt}'`, () => lines(branch).length > before && turnEnded(lines(branch)), step, 180_000);
    return lines(branch);
  };

  try {
    // The conversation
    await play(`--session-id ${sid} 'Remember the code word APPLE. Reply with the single word ok'`, () => turnEnded(lines(sid)), 't0');
    await play(`--resume ${sid} 'Remember the code word BANANA. Reply with the single word ok'`, () => prompts(sid) >= 2 && turnEnded(lines(sid)), 't1');
    // An interrupted tool: the window is killed as soon as Claude asked to run the command
    await play(`--resume ${sid} 'Use the Bash tool to run the command sleep 120 and then reply done'`, () =>
      lines(sid).some((l) => l.type === 'assistant' && JSON.stringify(l.message?.content ?? '').includes('sleep 120')), 't2', 180_000);
    await play(`--resume ${sid} 'Reply with the single word ok'`, () => prompts(sid) >= 4 && turnEnded(lines(sid)), 't3');
    await play(`--resume ${sid} '/compact'`, () => lines(sid).some((l) => l.subtype === 'compact_boundary'), 'compact', 240_000);
    await play(`--resume ${sid} 'Reply with the single word ok'`, () => prompts(sid) >= 5 && turnEnded(lines(sid)), 't4');
    const original = fs.readFileSync(fileOf(sid), 'utf8');
    const page = await reader.page(fileOf(sid), null, 50);
    t.diagnostic(`original: ${page.total} turns, points ${JSON.stringify(page.branchPoints.map((p) => p?.slice(0, 8) ?? null))}`);

    // K1 + K1b + K5
    const k1 = await branchAt(0);
    const k1Lines = lines(k1.sessionId);
    const lastMessage = k1Lines.findLast((l) => l.type === 'user' || l.type === 'assistant');
    t.diagnostic(`K5 entrypoints: ${JSON.stringify([...new Set(k1Lines.map((l) => l.entrypoint).filter(Boolean))])}`);
    assert.deepEqual([...new Set(k1Lines.map((l) => l.entrypoint).filter(Boolean))], ['cli'], 'K5: listed like an interactive session');
    const afterK1 = await resume(k1.sessionId, 'Which code words did I ask you to remember? Reply with only the words, comma separated', 'k1');
    const answer = lastReply(afterK1);
    t.diagnostic(`K1 answer: ${answer}`);
    assert.match(answer, /APPLE/i, 'K1: the branch knows turn 0');
    assert.doesNotMatch(answer, /BANANA/i, 'K1: the branch does not know turn 1');
    const typed = afterK1.find((l) => l.type === 'user' && l.origin?.kind === 'human' && textOf(l).startsWith('Which code words'));
    assert.equal(typed?.parentUuid, lastMessage.uuid, 'K1b: the new prompt hangs under the branch point');
    const k1Turns = await reader.page(fileOf(k1.sessionId), null, 50);
    assert.equal(k1Turns.total, 2, 'the dashboard reads the branch: turn 0 + the new prompt');

    // K2: after the interrupted tool turn
    const k2 = await branchAt(2);
    assert.match(lastReply(await resume(k2.sessionId, 'Reply with the single word ok', 'k2')), /ok/i, 'K2: resumes after an interrupted tool');
    // K3: after the turn right before /compact
    const k3 = await branchAt(3);
    assert.match(lastReply(await resume(k3.sessionId, 'Reply with the single word ok', 'k3')), /ok/i, 'K3: resumes across a compaction');

    // K6: the original runs in another window while it is branched
    const sessions = defaultClaudeSessionManager(process.env, new ClaudeCliRunner());
    await openClaudeSession({ target: LIVE, session: { kind: 'resume', sessionId: sid }, cwd: root, title: marker('running'), terminal: 'powershell' });
    try {
      await waitFor(async () => (await new SharedSessionList(sessions).bySessionId()).get(sid) ?? false, 60_000, 'original running');
      const k6 = await branchAt(1);
      assert.equal((await reader.page(fileOf(k6.sessionId), null, 50)).total, 2, 'K6: the branch holds turns 0..1');
    } finally {
      const shell = findWindowShell(await listAllProcesses(), marker('running'));
      if (shell) killTree(shell.ProcessId);
    }
    assert.ok(fs.readFileSync(fileOf(sid), 'utf8').startsWith(original), 'the original transcript is only ever appended to');

    // E2E, the terminal step: the dashboard's own launcher opens a branch exactly as LaunchProject does (resume <branch>)
    await openClaudeSession({ target: LIVE, session: { kind: 'resume', sessionId: k1.sessionId }, cwd: root, title: marker('open-branch'), terminal: 'powershell' });
    try {
      const kind = await waitFor(async () => (await new SharedSessionList(sessions).bySessionId()).get(k1.sessionId) ?? false, 60_000, 'branch running');
      assert.equal(kind, 'interactive', 'claude agents --json names the branch running in the window the dashboard opened');
      t.diagnostic(`E2E: the dashboard's launcher opened ${k1.sessionId}: ${kind}`);
    } finally {
      const shell = findWindowShell(await listAllProcesses(), marker('open-branch'));
      if (shell) killTree(shell.ProcessId);
    }

    if (process.env.CAD_WRITE_FIXTURES === '1') {
      const out = path.join(HERE, '..', 'fixtures', 'claude-code', version);
      fs.mkdirSync(out, { recursive: true });
      const replacements = [
        [root, 'C:\\fixture\\project'],
        [projectSlug(root), 'C--fixture-project'],
        [os.homedir(), 'C:\\Users\\owner'],
        [os.userInfo().username, 'owner'],
      ];
      for (const [name, id] of [['source', sid], ['branch', k1.sessionId]])
        fs.writeFileSync(path.join(out, `turn-branch-${name}-${id}.jsonl`), sanitizeTranscript(fs.readFileSync(fileOf(id), 'utf8'), replacements));
      t.diagnostic(`fixtures written to ${out}`);
    }
  } finally {
    removeTranscriptDirs(projectDirsFor(currentLayout().live().projectsDir, root), MARK);
    removeDir(root);
  }
});
