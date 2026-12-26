// Characterization (Phase 1, plan 02 §6.3): the `claude-switch` CLI (scripts/claude-switch.mjs) as
// a child process on a sandbox home. Running processes come from CAD_PROCESS_FIXTURE, so nothing
// real is ever listed or closed; `claude` is the fake one.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox, APP_ROOT, readJson, creds } from '../support/sandbox.js';

const sandbox = new Sandbox();
const fixture = path.join(sandbox.root, 'processes.json');
after(() => sandbox.dispose());

const A = { id: 'a', uuid: 'uuid-a', email: 'pnk.a@x.com', active: true };
const B = { id: 'b', uuid: 'uuid-b', email: 'pnk.b@x.com' };
const claudeProcess = { ProcessId: 4242, ParentProcessId: 1, Name: 'claude.exe', ExecutablePath: 'C:\\u\\.local\\bin\\claude.exe', CommandLine: 'claude', CreatedMs: 1 };

function cli(args, { processes = [] } = {}) {
  fs.writeFileSync(fixture, JSON.stringify({ processes }));
  fs.rmSync(`${fixture}.terminated.json`, { force: true });
  const r = spawnSync(process.execPath, [path.join(APP_ROOT, 'scripts', 'claude-switch.mjs'), ...args], {
    env: { ...sandbox.env(), CAD_PROCESS_FIXTURE: fixture }, encoding: 'utf8', input: '',
  });
  const terminated = fs.existsSync(`${fixture}.terminated.json`) ? readJson(`${fixture}.terminated.json`) : [];
  return { code: r.status, out: r.stdout.replace(/\r\n/g, '\n'), err: r.stderr, terminated };
}

test('list: "*" marks the active account, states of the others', () => {
  sandbox.seed([A, B, { id: 'c', uuid: 'uuid-c', email: 'c@x.com', loggedIn: false }]);
  const { code, out } = cli(['list']);
  assert.equal(code, 0);
  assert.deepEqual(out.trimEnd().split('\n').map((l) => l.trimEnd()), [
    `* ${'pnk.a@x.com'.padEnd(34)} ACTIVE`,
    `  ${'pnk.b@x.com'.padEnd(34)} ready`,
    `  ${'c@x.com'.padEnd(34)} logged out (reconnect on dashboard)`,
  ]);
});

test('list without an active account says so; emails prints one per line', () => {
  sandbox.seed([{ ...A, active: false }, B]);
  assert.match(cli(['list']).out, /^\(no active account/);
  assert.equal(cli(['emails']).out, 'pnk.a@x.com\npnk.b@x.com\n');
});

test('switch by a unique part of the email, no running sessions', () => {
  sandbox.seed([A, B]);
  const { code, out, terminated } = cli(['switch', 'K.B']);
  assert.equal(code, 0);
  assert.match(out, /Switched the whole machine to pnk\.b@x\.com/);
  assert.deepEqual(terminated, []);
  assert.deepEqual(readJson(sandbox.live.credentialsFile), creds('uuid-b'));
  assert.match(cli(['switch', 'b']).out, /Already using pnk\.b@x\.com/, 'by id; already active');
});

test('switch with running sessions: no TTY and no --yes -> nothing changes (exit 3)', () => {
  sandbox.seed([A, B]);
  const { code, out, terminated } = cli(['switch', 'pnk.b@x.com'], { processes: [claudeProcess] });
  assert.equal(code, 3);
  assert.match(out, /This closes 1 Claude Code process\(es\):\n {2}- pid 4242 {2}process/);
  assert.match(out, /Not a terminal: re-run with --yes/);
  assert.deepEqual(terminated, []);
  assert.deepEqual(readJson(sandbox.live.credentialsFile), creds('uuid-a'));
});

test('switch --yes closes the listed sessions, then moves the tokens', () => {
  sandbox.seed([A, B]);
  const { code, out, terminated } = cli(['switch', 'pnk.b', '--yes'], { processes: [claudeProcess] });
  assert.equal(code, 0, out);
  assert.match(out, /Closing 1 Claude Code process\(es\)\.\.\./);
  assert.deepEqual(terminated, [{ pid: 4242, tree: true }]);
  assert.deepEqual(readJson(sandbox.live.credentialsFile), creds('uuid-b'));
});

test('T1: a claude in an unknown place: --yes leaves it open and names it; the others are closed', () => {
  sandbox.seed([A, B]);
  const stranger = { ...claudeProcess, ProcessId: 5151, ExecutablePath: 'D:\\tools\\claude.exe' };
  const { code, out, terminated } = cli(['switch', 'pnk.b', '--yes'], { processes: [claudeProcess, stranger] });
  assert.equal(code, 0, out);
  assert.match(out, /Not recognised as Claude Code[^\n]*\n {2}- pid 5151 {2}D:\\tools\\claude\.exe/);
  assert.deepEqual(terminated, [{ pid: 4242, tree: true }]);
  assert.deepEqual(readJson(sandbox.live.credentialsFile), creds('uuid-b'));
});

test('ambiguous or unknown account -> exit 1, ASCII message listing the accounts', () => {
  sandbox.seed([A, B]);
  const ambiguous = cli(['switch', 'pnk']);
  assert.equal(ambiguous.code, 1);
  assert.equal(ambiguous.err.trim(), '"pnk" matches several accounts: pnk.a@x.com, pnk.b@x.com');
  assert.equal(cli(['switch', 'zzz']).err.trim(), 'There is no account "zzz". Known: pnk.a@x.com, pnk.b@x.com');
});

test('usage on a bad command; "pick" (guessing the latest conversation) is gone: Claude Code\'s /resume picker chooses (decision 53)', () => {
  sandbox.seed([A]);
  for (const args of [['nope'], ['pick', sandbox.root]]) {
    const bad = cli(args);
    assert.deepEqual([bad.code, bad.out.trim()], [2, 'Usage: claude-switch.mjs list | emails | switch <email> [--yes] | doctor'], args[0]);
  }
});

test('CAD_PROCESS_FIXTURE is refused without a sandboxed CAD_HOME (a real switch never skips closing sessions)', () => {
  const r = spawnSync(process.execPath, [path.join(APP_ROOT, 'scripts', 'claude-switch.mjs'), 'switch', 'x'], {
    env: { ...sandbox.env(), CAD_HOME: '', CAD_PROCESS_FIXTURE: fixture }, encoding: 'utf8', input: '',
  });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /CAD_PROCESS_FIXTURE requires a sandboxed CAD_HOME/);
});

test('doctor: version + switch status + unclassified state keys; exit 1 when the switch is locked', () => {
  sandbox.seed([A, B], { liveExtra: { passesLastSeenRemaining: 3, numStartups: 1 } });
  const ok = cli(['doctor']);
  assert.equal(ok.code, 0, ok.err);
  assert.match(ok.out, /^Claude Code: 2\.1\.295 \(switch verified up to \d+\.\d+\.\d+\)\nSwitch: allowed\n/);
  assert.match(ok.out, /not classified[^\n]*\n {4}- passesLastSeenRemaining\n/);
  sandbox.writeFile(sandbox.vault('b').credentialsFile, { oauthV2: {} });
  const locked = cli(['doctor']);
  assert.equal(locked.code, 1);
  assert.match(locked.out, /Switch: LOCKED\n {2}!! The token file .* no longer has the format/);
});
