// The transcript scenarios plan 05 §2.3 (K1–K14) asks about, played against REAL Claude Code (Haiku) in a
// throwaway folder. Each scenario returns the facts it saw; the contract test asserts them and, with
// CAD_WRITE_FIXTURES=1, saves the transcripts as fixtures. Ids are made here (--session-id) so every file
// is known up front; files Claude creates on its own (fork without id, /clear, /branch) are found by diff.
import fs from 'node:fs';
import path from 'node:path';
import { ClaudeCliRunner } from '../../src/infrastructure/claude-code/claude-cli-runner.ts';
import { SKIP_PERMISSIONS_FLAG } from '../../src/infrastructure/claude-code/claude-launch-flags.ts';
import { readLines, runInteractive, transcriptsOf, turnEnded } from './interactive-claude-window.js';

const cli = new ClaudeCliRunner();
const LIVE = { envConfigDir: null };
const ask = (word) => `'Reply with the single word ${word} and nothing else'`;

const fileOf = (cwd, sid) => transcriptsOf(cwd).find((f) => path.basename(f) === `${sid}.jsonl`) ?? null;
const linesOf = (cwd, sid) => readLines(fileOf(cwd, sid) ?? '');
const newFiles = (cwd, before) => transcriptsOf(cwd).filter((f) => !before.includes(f));

export function createScenarios({ root, sub, id, marker }) {
  const ended = (cwd, sid) => () => turnEnded(linesOf(cwd, sid));
  const play = (cwd, args, done, timeoutMs) => runInteractive({ cwd, args, marker: `${marker}-${id()}`, done, timeoutMs });

  return {
    /** K1/K3: a typed prompt with Write + Read + Bash tool calls, in an interactive window. */
    async tools(s) {
      s.tools = id();
      const prompt = `'Use the Write tool to create notes.txt containing hello, read it back with the Read tool, run the shell command echo done, then reply with the single word ok'`;
      await play(root, `--session-id ${s.tools} ${prompt}`, ended(root, s.tools), 180_000);
    },
    /** K10: --resume keeps the same file and id; /rename writes a custom title. */
    async rename(s) {
      const before = transcriptsOf(root);
      await play(root, `--resume ${s.tools} '/rename fixture-renamed'`, () => linesOf(root, s.tools).some((l) => l.type === 'custom-title'), 60_000);
      s.renameNewFiles = newFiles(root, before).length;
    },
    /** A session that only ran a local command: 2.1.304 writes no transcript for it (nothing to resume). */
    async noReply(s) {
      s.noReply = id();
      await play(root, `--session-id ${s.noReply} '/cost'`, () => fileOf(root, s.noReply) !== null, 30_000).catch(() => undefined); // no file: times out
      s.noReplyFile = fileOf(root, s.noReply) !== null;
    },
    /** A session in a subfolder of the project. */
    async subfolder(s) {
      s.sub = id();
      await play(sub, `--session-id ${s.sub} ${ask('sub')}`, ended(sub, s.sub));
    },
    /** K9: `claude -p` (hidden from /resume and --continue). */
    async print(s) {
      s.print = id();
      await cli.run(LIVE, ['-p', '--model', 'haiku', SKIP_PERMISSIONS_FLAG, '--session-id', s.print, 'Reply with the single word print'], { cwd: root, timeoutMs: 120_000 });
    },
    /** K6/K7: fork with an id chosen up front. */
    async fork(s) {
      s.fork = id();
      const before = transcriptsOf(root);
      await play(root, `--resume ${s.tools} --fork-session --session-id ${s.fork} ${ask('forked')}`, () => newFiles(root, before).some((f) => turnEnded(readLines(f))));
      s.forkFiles = newFiles(root, before).map((f) => path.basename(f, '.jsonl'));
    },
    /** K4: /compact in the subfolder session. */
    async compact(s) {
      await play(sub, `--resume ${s.sub} '/compact'`, () => linesOf(sub, s.sub).some((l) => l.subtype === 'compact_boundary'), 180_000);
    },
    /** K12: /clear inside a running process starts another session file. */
    async clear(s) {
      const before = transcriptsOf(root);
      await play(root, `--resume ${s.fork} '/clear'`, () => newFiles(root, before).length > 0, 60_000);
      s.clearFiles = newFiles(root, before).map((f) => path.basename(f, '.jsonl'));
    },
    /** /branch inside a session. */
    async branch(s) {
      const before = transcriptsOf(root);
      await play(root, `--resume ${s.tools} '/branch fixture-branch'`, () => newFiles(root, before).length > 0, 60_000);
      s.branchFiles = newFiles(root, before).map((f) => path.basename(f, '.jsonl'));
    },
    /** K13: /cd moves a session to the new folder's storage. */
    async move(s) {
      s.move = id();
      await play(root, `--session-id ${s.move} ${ask('move')}`, ended(root, s.move));
      await play(root, `--resume ${s.move} '/cd ${sub}'`, () => fileOf(sub, s.move) !== null || fileOf(root, s.move) === null, 60_000);
      s.moveInRoot = fileOf(root, s.move) !== null;
      s.moveInSub = fileOf(sub, s.move) !== null;
    },
    /** K14: a background session; resuming it with a configuring flag while it runs. */
    async background(s) {
      const before = transcriptsOf(root);
      const started = await cli.run(LIVE, ['--bg', SKIP_PERMISSIONS_FLAG, '--model', 'haiku', 'Count slowly from 1 to 30, one number per line'], { cwd: root, timeoutMs: 60_000 });
      const shortId = /backgrounded\W+([0-9a-f]{8})/.exec(started.stdout)?.[1] ?? null; // "backgrounded · ea8319ef"
      if (!shortId) throw new Error(`no background id in: ${started.stdout.slice(0, 200)}`);
      try {
        const agents = JSON.parse((await cli.run(LIVE, ['agents', '--json'], { cwd: root, timeoutMs: 30_000, mayRefreshToken: false })).stdout);
        const mine = agents.find((a) => a.id === shortId);
        s.bg = mine?.sessionId ?? null;
        s.bgKind = mine?.kind ?? null;
        if (s.bg) {
          const resumed = await cli.run(LIVE, ['--resume', s.bg, SKIP_PERMISSIONS_FLAG, '-p', 'hi'], { cwd: root, timeoutMs: 30_000 });
          s.bgResume = { code: resumed.code, out: `${resumed.stdout} ${resumed.stderr}`.replace(/\s+/g, ' ').slice(0, 300) };
        }
      } finally {
        await cli.run(LIVE, ['stop', shortId], { cwd: root, timeoutMs: 30_000, mayRefreshToken: false }); // never leave it running
      }
      s.bgFiles = newFiles(root, before).map((f) => path.basename(f, '.jsonl'));
    },
  };
}

/** Removes the throwaway folder's transcript folders (only ever the ones of `root` / `sub`). */
export function removeTranscriptDirs(dirs, mark) {
  for (const dir of dirs) if (path.basename(dir).includes(mark)) fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}
