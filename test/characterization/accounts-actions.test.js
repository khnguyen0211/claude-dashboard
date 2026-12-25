// Characterization (Phase 1, plan 02 §6.3): account actions through the real HTTP handler —
// delete (step-up), /usage limits (cache), token usage, switch (preview, 409, token move),
// activate, terminal, logout. Sandbox home + fake `claude`; processes and windows are fakes.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox, readJson, creds } from '../support/sandbox.js';

const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager, claudeProcess } = await import('../support/test-server.js');
const sessionManager = fakeSessionManager();
let app;

before(async () => { app = await startTestServer({ sessionManager }); });
after(async () => { await app.close(); sandbox.dispose(); });

const A = { id: 'a', uuid: 'uuid-a', email: 'a@x.com', active: true };
const B = { id: 'b', uuid: 'uuid-b', email: 'b@x.com' };
const SKIP = '--dangerously-skip-permissions';

test('delete: refused for the active account, needs a step-up bound to delete:<id>, removes the vault', async () => {
  sandbox.seed([A, B]);
  assert.match((await app.post('/api/accounts/a/delete', { assertion: { ok: true } })).body.error, /Không thể xóa account đang dùng/);
  const noAssertion = await app.post('/api/accounts/b/delete', { deleteDir: true });
  assert.deepEqual([noAssertion.status, noAssertion.body.code], [403, 'STEP_UP_REQUIRED']); // 401 would lock the page
  assert.equal(fs.existsSync(sandbox.vault('b').credentialsFile), true, 'nothing done without step-up');

  const ok = await app.post('/api/accounts/b/delete', { deleteDir: true, assertion: { ok: true } });
  assert.deepEqual(ok.body, { ok: true, deletedDir: true });
  assert.equal(app.auth.stepUps.at(-1), 'delete:b');
  assert.equal(fs.existsSync(sandbox.vault('b').dir), false);
  assert.deepEqual(sandbox.savedAccounts().map((d) => d.id), ['a']);
  assert.deepEqual(sandbox.claudeCalls().map((c) => c.args), [['auth', 'logout']]); // best-effort logout first
});

test('delete without deleteDir keeps the vault on disk', async () => {
  sandbox.seed([A, B]);
  assert.deepEqual((await app.post('/api/accounts/b/delete', { assertion: { ok: true } })).body, { ok: true, deletedDir: false });
  assert.equal(fs.existsSync(sandbox.vault('b').credentialsFile), true);
});

test('limit history: the stored /usage readings of that account; refused when its limits cannot be read (plan 11 row 4)', async () => {
  sandbox.seed([A, { ...B, id: 'hist' }, { id: 'out', uuid: 'uuid-out', email: 'out@x.com', loggedIn: false }]);
  assert.deepEqual((await app.get('/api/accounts/hist/limits/history')).body, [], 'nothing read yet');
  process.env.FAKE_CLAUDE_USAGE = 'Current session: 12% used · resets 1:29pm (UTC)';
  await app.get('/api/accounts/hist/limits');
  const history = await app.get('/api/accounts/hist/limits/history');
  assert.equal(history.status, 200);
  assert.deepEqual(history.body.map((r) => r.limits.map((l) => [l.kind, l.percent])), [[['session', 12]]]);
  assert.deepEqual((await app.get('/api/accounts/a/limits/history')).body, [], 'never another account\'s');
  assert.equal((await app.get('/api/accounts/out/limits/history')).body.code, 'ACCOUNT_NOT_CONNECTED');
  assert.equal((await app.get('/api/accounts/nope/limits/history')).body.code, 'ACCOUNT_NOT_FOUND');
});

test('limits: parsed from /usage, cached, ?fresh=1 re-reads, errors are returned as data', async () => {
  sandbox.seed([A, { ...B, id: 'lim' }]);
  process.env.FAKE_CLAUDE_USAGE = 'Current session: 6% used · resets 1:29pm (UTC)\nCurrent week (all models): 94% used · resets Oct 7, 8:59am (UTC)';
  const first = (await app.get('/api/accounts/lim/limits')).body;
  assert.deepEqual(first.limits.map((l) => [l.kind, l.percent]), [['session', 6], ['week', 94]]);
  assert.equal(first.raw, process.env.FAKE_CLAUDE_USAGE);
  await app.get('/api/accounts/lim/limits');
  assert.equal(sandbox.claudeCalls().length, 1, 'second read served from cache');
  await app.get('/api/accounts/lim/limits?fresh=1');
  const calls = sandbox.claudeCalls();
  assert.equal(calls.length, 2);
  assert.equal(calls[0].configDir, sandbox.vault('lim').dir); // non-active: its vault
  assert.equal(calls[0].args.includes(SKIP) && calls[0].args.includes('/usage'), true);

  process.env.FAKE_CLAUDE_FAIL = '1';
  try {
    const failed = await app.get('/api/accounts/lim/limits?fresh=1');
    assert.equal(failed.status, 200);
    assert.deepEqual([failed.body.error, failed.body.limits], ['Invalid API key · Please run /login', []]);
  } finally {
    delete process.env.FAKE_CLAUDE_FAIL;
  }
});

// Plan 04 T0.8: every successful /usage reading is remembered in app.db; errors are not figures
test('limits/latest: the last real /usage figures of each account, errors never stored', async () => {
  sandbox.seed([A, { ...B, id: 'lim' }]);
  assert.deepEqual((await app.get('/api/accounts/limits/latest')).body, {});
  process.env.FAKE_CLAUDE_USAGE = 'Current session: 6% used · resets 1:29pm (UTC)';
  const read = (await app.get('/api/accounts/lim/limits?fresh=1')).body;
  process.env.FAKE_CLAUDE_FAIL = '1';
  try {
    await app.get('/api/accounts/lim/limits?fresh=1');
  } finally {
    delete process.env.FAKE_CLAUDE_FAIL;
    delete process.env.FAKE_CLAUDE_USAGE;
  }
  const latest = (await app.get('/api/accounts/limits/latest')).body;
  assert.deepEqual(Object.keys(latest), ['lim']);
  assert.equal(latest.lim.fetchedAt, read.fetchedAt, 'the successful reading, not the failed one after it');
  assert.deepEqual(latest.lim.limits, read.limits);
});

test('settings: defaults, a valid change is saved, an invalid one is refused and saves nothing', async () => {
  const appearance = { mode: 'system', language: 'vi', scenery: 'auto' }; // plans 08, 12: the look is a setting too (the sandbox saves 'vi')
  assert.deepEqual((await app.get('/api/settings')).body, { terminal: 'powershell', ...appearance });
  assert.deepEqual((await app.post('/api/settings', { terminal: 'windows-terminal' })).body, { terminal: 'windows-terminal', ...appearance });
  const bad = await app.post('/api/settings', { terminal: 'powershell', colour: 'red' });
  assert.deepEqual([bad.status, bad.body.code], [400, 'SETTING_INVALID']);
  assert.deepEqual((await app.get('/api/settings')).body, { terminal: 'windows-terminal', ...appearance }, 'nothing applied');
  assert.equal((await app.post('/api/settings', { terminal: 'cmd' })).body.code, 'SETTING_INVALID');
});

test('usage: only for the active account, summed from ~/.claude/projects transcripts', async () => {
  sandbox.seed([A, B]);
  const line = (id, input) => JSON.stringify({ type: 'assistant', timestamp: new Date().toISOString(), sessionId: 's1', requestId: 'r', message: { id, model: 'claude-x', usage: { input_tokens: input, output_tokens: 2, cache_creation_input_tokens: 3, cache_read_input_tokens: 4 } } });
  sandbox.writeFile(path.join(sandbox.live.dir, 'projects', 'C--p', 's1.jsonl'), [line('m1', 10), line('m1', 10), line('m2', 5)].join('\n'));
  assert.match((await app.get('/api/accounts/b/usage')).body.error, /chỉ có ở account đang dùng/);
  const { windows, byModel7d } = (await app.get('/api/accounts/a/usage')).body;
  assert.deepEqual([windows.today.input, windows.today.apiResponses, windows.today.excludingCacheRead, windows.today.sessions], [15, 2, 25, 1]);
  assert.equal(byModel7d[0].model, 'claude-x');
});

test('switch: preview lists running sessions; unconfirmed -> 409; confirmed -> tokens moved, sessions closed', async () => {
  sandbox.seed([A, B]);
  sessionManager.processes = [claudeProcess(101)];
  const preview = (await app.get('/api/accounts/b/switch-preview')).body;
  assert.deepEqual([preview.targetId, preview.alreadyActive, preview.sessions.map((s) => s.pid)], ['b', false, [101]]);
  assert.match((await app.post('/api/accounts/b/switch', {})).body.error, /Thiếu danh sách session/);

  const conflict = await app.post('/api/accounts/b/switch', { confirmedPids: [] });
  assert.equal(conflict.status, 409);
  assert.deepEqual(conflict.body.sessions.map((s) => s.pid), [101]);
  assert.deepEqual(readJson(sandbox.live.credentialsFile), creds('uuid-a'), 'nothing moved on 409');

  const done = await app.post('/api/accounts/b/switch', { confirmedPids: [101] });
  assert.deepEqual(done.body, { changed: true, from: 'a', to: 'b', stopped: 1 });
  assert.deepEqual(sessionManager.terminated, [{ pid: 101, tree: true }]);
  assert.deepEqual(readJson(sandbox.live.credentialsFile), creds('uuid-b'));
  assert.deepEqual(readJson(sandbox.vault('a').credentialsFile), creds('uuid-a'));
  assert.equal(fs.existsSync(sandbox.vault('b').credentialsFile), false);
  // One-time legacy merge ran on every vault that existed before the switch (a's did not)
  assert.equal(fs.existsSync(path.join(sandbox.vault('b').dir, '.merged-into-live.json')), true, 'legacy merge marker');
  assert.equal(fs.existsSync(path.join(sandbox.vault('a').dir, '.merged-into-live.json')), false);
  assert.deepEqual((await app.get('/api/accounts')).body.map((a) => [a.id, a.state]), [['b', 'active'], ['a', 'ready']]);
  assert.equal(fs.existsSync(path.join(sandbox.dataDir, 'account-switch.lock')), false, 'lock released');
  sessionManager.processes = [];
  sessionManager.terminated.length = 0;
});

test('switch to the active account once legacy vaults are merged is a no-op', async () => {
  sandbox.seed([A, B]);
  sandbox.writeFile(path.join(sandbox.vault('b').dir, '.merged-into-live.json'), {});
  assert.deepEqual((await app.get('/api/accounts/a/switch-preview')).body, { targetId: 'a', alreadyActive: true, sessions: [] });
  assert.deepEqual((await app.post('/api/accounts/a/switch', { confirmedPids: [] })).body, { changed: false, from: 'a', to: 'a', stopped: 0 });
});

test('activate: sends Hi with the cheap flags, records the activation; refused when not connected', async () => {
  sandbox.seed([A, B, { id: 'c', uuid: 'uuid-c', email: 'c@x.com', loggedIn: false }]);
  const entry = (await app.post('/api/accounts/b/activate')).body;
  assert.deepEqual([entry.model, entry.reply], ['claude-haiku-test', 'Hello!']);
  const { args } = sandbox.claudeCalls()[0];
  for (const flag of ['-p', 'Hi', '--model', 'haiku', '--no-session-persistence', SKIP]) assert.ok(args.includes(flag), flag);
  assert.equal((await app.get('/api/accounts')).body.find((a) => a.id === 'b').lastActivation.reply, 'Hello!');
  assert.match((await app.post('/api/accounts/c/activate')).body.error, /chưa kết nối Claude/);
});

// Phase 4 (AccountPolicy): a login window only for an account that needs one (was: any non-active account)
test('terminal: run/continue only for the active account; login only for a disconnected one', async () => {
  sandbox.seed([A, B, { id: 'c', uuid: 'uuid-c', email: 'c@x.com', loggedIn: false }]);
  assert.match((await app.post('/api/accounts/b/terminal', { mode: 'run' })).body.error, /Chỉ mở Claude bằng account đang dùng/);
  assert.equal((await app.post('/api/accounts/a/terminal', { mode: 'continue', cwd: 'C:\\p' })).status, 200);
  assert.equal((await app.post('/api/accounts/c/terminal', { mode: 'login' })).status, 200);
  assert.equal((await app.post('/api/accounts/b/terminal', { mode: 'login' })).body.code, 'ACTION_NOT_ALLOWED');
  assert.equal((await app.post('/api/accounts/a/terminal', { mode: 'bogus' })).body.code, 'UNKNOWN_TERMINAL_MODE');
  assert.deepEqual(app.terminals, [{ id: 'a', mode: 'continue', cwd: 'C:\\p' }, { id: 'c', mode: 'login', cwd: undefined }]);
});

// Plan 04 T1.7 (rule 1): a terminal starts a token-using claude, so it waits for a running switch
test('terminal: refused while a switch holds the machine lock', async () => {
  sandbox.seed([A, B]);
  const lockFile = path.join(sandbox.dataDir, 'account-switch.lock');
  sandbox.writeFile(lockFile, { pid: process.pid, purpose: 'switch to b', acquiredAt: new Date().toISOString(), token: 't' });
  try {
    const r = await app.post('/api/accounts/a/terminal', { mode: 'run' });
    assert.deepEqual([r.status, r.body.code], [423, 'SWITCH_IN_PROGRESS']);
    assert.equal(app.terminals.some((t) => t.mode === 'run'), false, 'nothing opened');
  } finally {
    fs.rmSync(lockFile, { force: true });
  }
});

test('logout: runs `claude auth logout` in the vault; the account is then disconnected', async () => {
  sandbox.seed([A, B]);
  assert.deepEqual((await app.post('/api/accounts/b/logout')).body, { message: 'Successfully logged out' });
  assert.equal(sandbox.claudeCalls()[0].configDir, sandbox.vault('b').dir);
  assert.equal((await app.get('/api/accounts')).body.find((a) => a.id === 'b').connected, false);
});

// Phase 3 (N1): a credentials file Claude Code no longer writes the known way locks the switch
test('switch is locked (409 SWITCH_BLOCKED_INCOMPATIBLE) when a token file changed format; nothing moves', async () => {
  sandbox.seed([A, B]);
  sandbox.writeFile(sandbox.vault('b').credentialsFile, { oauthV2: { token: 'x' } });
  const preview = await app.get('/api/accounts/b/switch-preview');
  assert.deepEqual([preview.status, preview.body.code], [409, 'SWITCH_BLOCKED_INCOMPATIBLE']);
  assert.match(preview.body.error, /Switch đang bị khoá để tránh mất token/);
  const sw = await app.post('/api/accounts/b/switch', { confirmedPids: [] });
  assert.equal(sw.body.code, 'SWITCH_BLOCKED_INCOMPATIBLE');
  assert.deepEqual(readJson(sandbox.live.credentialsFile), creds('uuid-a'));
  const report = (await app.get('/api/system/compatibility')).body;
  assert.equal(report.switchAllowed, false);
  assert.deepEqual(report.issues.map((i) => [i.check, i.blocking]), [['credentials-format-changed', true]]);
  assert.match(report.issues[0].message, /claudeAiOauth/);
});
