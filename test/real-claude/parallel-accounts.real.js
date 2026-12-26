// Opt-in (`npm run test:real-claude`), plans/16 §4 row 18: two REAL accounts at the same time on this machine, each in its own
// config folder prepared by the dashboard (Haiku, a cent or two; it starts the second account's usage window).
//   K1 a prompt on each account at the same moment: both answer, different accounts
//   K2 a conversation continued with the other account: Claude Code stops and says so; allowed on purpose, it remembers
//   K3 the second account works with the owner's instructions and skills, and asks nothing at the start (trust, onboarding)
//   K4 the dashboard's own launcher opens it; the session list names the conversation AND the account
//   K5 cache guard: warm on the machine's account, blocked before it costs anything on the other one
// Second account: CAD_REAL_SECOND_ACCOUNT=<id>, else the first connected ~/.claude-<id>. Its folder is prepared exactly like a
// launch does (nothing deleted, its token never read). Only this test's windows and conversations are closed / removed.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { FsAccountWorkspaces } from '../../src/infrastructure/claude-code/account-workspace/fs-account-workspaces.ts';
import { AclClaudeConfigs } from '../../src/infrastructure/claude-code/acl-claude-configs.ts';
import { projectDirsFor } from '../../src/infrastructure/claude-code/claude-project-dirs.ts';
import { ClaudeCliRunner } from '../../src/infrastructure/claude-code/claude-cli-runner.ts';
import { OsClaudeSessionManager } from '../../src/infrastructure/claude-code/claude-session-manager.ts';
import { openClaudeSession } from '../../src/infrastructure/claude-code/claude-session-opener.ts';
import { listAllProcesses } from '../../src/infrastructure/os/process-list.ts';
import { readLines, runInteractive, transcriptsOf, turnEnded } from './interactive-claude-window.js';
import { SKIP_UNLESS_WINDOWS, findWindowShell, killTree, removeDir, waitFor, renewTokenFirst } from './real-claude-helpers.js';
import { removeTranscriptDirs } from './transcript-scenarios.js';

if (process.platform === 'win32') await renewTokenFirst(); // these tests kill the Claude Code they open

const configs = new AclClaudeConfigs();
const live = configs.live();
const cli = new ClaudeCliRunner();
const GUARD = path.resolve(import.meta.dirname, '..', '..', 'scripts', 'cache-guard').replace(/\\/g, '/');

/** Another connected account's folder, or null. */
function secondAccount() {
  const asked = process.env.CAD_REAL_SECOND_ACCOUNT;
  const home = path.dirname(live.dir);
  const names = asked ? [`.claude-${asked}`] : fs.readdirSync(home).filter((n) => n.startsWith('.claude-'));
  const me = configs.liveIdentity()?.accountUuid;
  const found = names.map((n) => configs.vault(path.join(home, n))).find((v) => {
    const { loggedIn, profile } = configs.report(v);
    return loggedIn && profile && profile.accountUuid !== me;
  });
  return found ?? null;
}
const other = SKIP_UNLESS_WINDOWS ? null : secondAccount();
const SKIP = SKIP_UNLESS_WINDOWS || (!other && 'needs a second connected account (CAD_REAL_SECOND_ACCOUNT=<id>)');

const A = { envConfigDir: null };
const B = { envConfigDir: other?.envConfigDir ?? null };
const uuid = () => globalThis.crypto.randomUUID();
const parent = path.resolve(import.meta.dirname, '..', '..', '..', '.tmp-cad-transcript-fixtures'); // trusted, outside the repo
const marker = (step) => `cad-parallel-${process.pid}-${step}`;
let root;

/** `claude -p` on an account: its JSON result plus when it ran. */
async function ask(target, prompt, args = []) {
  const from = Date.now();
  const { stdout, stderr } = await cli.run(target, ['-p', prompt, '--model', 'haiku', '--output-format', 'json', '--dangerously-skip-permissions', ...args], { timeoutMs: 60_000, cwd: root });
  assert.ok(stdout.trim(), stderr);
  return { ...JSON.parse(stdout.trim().split('\n').pop()), from, to: Date.now() };
}
const authOf = async (target) => JSON.parse((await cli.run(target, ['auth', 'status'], { timeoutMs: 20_000 })).stdout);
const transcript = (sid) => transcriptsOf(root).find((f) => path.basename(f) === `${sid}.jsonl`) ?? '';

before(async () => {
  if (SKIP) return;
  await renewTokenFirst(B); // its terminal is killed too
  fs.mkdirSync(parent, { recursive: true });
  root = fs.mkdtempSync(path.join(parent, 'cad-parallel-real-'));
  const token = fs.statSync(other.credentialsFile).mtimeMs;
  new FsAccountWorkspaces({ live: () => live }).prepare(other, 'real-test');
  assert.equal(fs.statSync(other.credentialsFile).mtimeMs, token, 'preparing never writes the token file');
});
after(() => {
  if (SKIP) return;
  removeTranscriptDirs(projectDirsFor(live.projectsDir, root), 'cad-parallel-real');
  removeDir(root);
});

// The scenarios do not depend on each other: side by side, like the feature itself
describe('two accounts at once', { concurrency: true }, () => {
test('K1–K2: both accounts answer at the same moment; each conversation can be continued with the other account', { skip: SKIP, timeout: 150_000 }, async () => {
  const [me, them] = await Promise.all([authOf(A), authOf(B)]);
  assert.ok(me.loggedIn && them.loggedIn);
  assert.notEqual(me.email, them.email);
  const [sa, sb] = [uuid(), uuid()];
  const [a, b] = await Promise.all([
    ask(A, 'Remember the word APPLE. Reply with ok only.', ['--session-id', sa]),
    ask(B, 'Remember the word BANANA. Reply with ok only.', ['--session-id', sb]),
  ]);
  assert.deepEqual([a.is_error, b.is_error], [false, false], `${a.result} / ${b.result}`);
  assert.ok(a.from < b.to && b.from < a.to, 'they overlapped');
  assert.ok(transcript(sa) && transcript(sb), 'both conversations are in ~/.claude/projects');
  const question = 'Which word did I ask you to remember? Reply with that word only.';
  const stopped = await ask(B, question, ['--resume', sa]);
  assert.match(String(stopped.errors), /started with another account/); // in a terminal: its dialog, "Copy to … and continue"
  const [aOnB, bOnA] = await Promise.all([
    ask(B, question, ['--resume', sa, '--allow-account-switch']),
    ask(A, question, ['--resume', sb, '--allow-account-switch']),
  ]);
  assert.match(aOnB.result, /APPLE/i);
  assert.match(bOnA.result, /BANANA/i);
});

test('K3–K4: a terminal on the second account: the owner\'s setup, nothing asked, named in the session list', { skip: SKIP, timeout: 150_000 }, async () => {
  const [made, opened] = [uuid(), uuid()];
  const account = { id: 'second', email: 'second@example.com' };
  const sessions = new OsClaudeSessionManager({ others: () => [{ ...account, configDir: other.dir }] });
  const mark = marker('open');
  const target = { id: 'second', envConfigDir: other.dir, profile: { email: account.email } };
  await Promise.all([
    runInteractive({
      cwd: root,
      args: `--session-id ${made} 'Reply with the single word ok and nothing else'`,
      marker: marker('interactive'),
      envConfigDir: other.dir,
      done: () => turnEnded(readLines(transcript(made))), // a trust or login question would leave it without a turn
      timeoutMs: 90_000,
    }),
    (async () => {
      await openClaudeSession({ target, session: { kind: 'new', sessionId: opened }, cwd: root, title: mark, terminal: 'powershell' });
      try {
        const found = await waitFor(async () => (await sessions.list()).find((s) => s.sessionId === opened), 60_000, 'the opened session in the list');
        assert.deepEqual(found.account, account);
      } finally {
        const shell = findWindowShell(await listAllProcesses(), mark);
        if (shell) killTree(shell.ProcessId);
      }
    })(),
  ]);
  const text = fs.readFileSync(transcript(made), 'utf8');
  const rule = fs.readFileSync(path.join(live.dir, 'CLAUDE.md'), 'utf8').split('\n').find((l) => /^[A-Za-z][\w ,.-]{30,}$/.test(l.trim()));
  assert.ok(rule && text.includes(rule.trim()), 'the instructions of ~/.claude/CLAUDE.md are loaded');
  const skills = fs.readdirSync(path.join(live.dir, 'skills')).filter((name) => text.includes(name));
  assert.ok(skills.length > 3, `the skills of ~/.claude are listed: ${skills.length}`);
});

test('K5: cache guard, warm on one account: through there, blocked on the other before anything is sent', { skip: SKIP, timeout: 150_000 }, async () => {
  const sid = uuid();
  const settings = path.join(root, 'guard.json');
  const stateDir = path.join(root, 'guard-state');
  const state = path.join(stateDir, `${sid}.json`);
  const command = (file) => `node "${GUARD}/${file}"`;
  fs.writeFileSync(settings, JSON.stringify({
    env: { CACHE_GUARD_STATE_DIR: stateDir, CACHE_GUARD_MIN_TOKENS: '1' },
    statusLine: { type: 'command', command: command('cache-guard-statusline.mjs') },
    hooks: { UserPromptSubmit: [{ hooks: [{ type: 'command', command: command('cache-guard-prompt-hook.mjs') }] }] },
  }));
  await runInteractive({
    cwd: root,
    args: `--session-id ${sid} --settings '${settings.replace(/\\/g, '/')}' 'Reply with the single word ok and nothing else'`,
    marker: marker('guard'),
    done: () => turnEnded(readLines(transcript(sid))) && fs.existsSync(state) && JSON.parse(fs.readFileSync(state, 'utf8')).snapshot?.account,
    timeoutMs: 90_000,
  });
  const args = ['--resume', sid, '--settings', settings, '--allow-account-switch'];
  const blocked = await ask(B, 'Reply with ok only.', args);
  assert.match(blocked.result, /another account/);
  assert.deepEqual([blocked.num_turns, blocked.total_cost_usd], [0, 0], 'nothing was sent');
  const through = await ask(A, 'Reply with ok only, please.', args);
  assert.equal(through.is_error, false);
  assert.ok(through.num_turns >= 1, through.result);
});
});
