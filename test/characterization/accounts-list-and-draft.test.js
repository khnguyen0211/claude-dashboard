// Characterization (Phase 1, plan 02 §6.3): current behaviour of GET /api/accounts and of the
// draft lifecycle of the "connect account" popup, through the real HTTP handler on a sandbox.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Sandbox, readJson } from '../support/sandbox.js';

const sandbox = new Sandbox().activate();
const { startTestServer, waitFor } = await import('../support/test-server.js');
let app;

before(async () => { app = await startTestServer(); });
after(async () => { await app.close(); sandbox.dispose(); });

const A = { id: 'a', uuid: 'uuid-a', email: 'a@x.com', active: true };
const B = { id: 'b', uuid: 'uuid-b', email: 'b@x.com' };

test('list: active first, drafts and never-connected accounts hidden, no token in the response', async () => {
  sandbox.seed([B, A, { id: 'acc-9', draft: true }, { id: 'n', snapshot: false }]);
  const { status, body } = await app.get('/api/accounts');
  assert.equal(status, 200);
  assert.deepEqual(body.map((a) => [a.id, a.state, a.connected]), [['a', 'active', true], ['b', 'ready', true]]);
  assert.equal(JSON.stringify(body).includes('rt-') || JSON.stringify(body).includes('at-uuid'), false);
  const b = body[1];
  assert.equal(b.email, 'b@x.com');
  assert.equal(b.subscriptionType, 'pro');
  assert.equal(b.lastActivation, null);
  assert.equal(b.vaultDir, sandbox.vault('b').dir);
  assert.equal(body[0].configDir, sandbox.live.dir); // active account resolves to ~/.claude
});

test('list: refreshes the stored profile snapshot from the live profile', async () => {
  sandbox.seed([A]);
  const state = readJson(sandbox.live.stateFile);
  state.oauthAccount.displayName = 'Renamed';
  sandbox.writeFile(sandbox.live.stateFile, state);
  await app.get('/api/accounts');
  assert.equal(sandbox.savedAccounts()[0].profile.displayName, 'Renamed');
});

test('list: a logged-out account stays (snapshot), a vault holding another account is a mismatch', async () => {
  sandbox.seed([A, { ...B, loggedIn: false }, { id: 'c', uuid: 'uuid-c', email: 'c@x.com', loginAs: 'uuid-z', loginEmail: 'z@x.com' }]);
  const { body } = await app.get('/api/accounts');
  const byId = Object.fromEntries(body.map((a) => [a.id, a]));
  assert.deepEqual([byId.b.connected, byId.b.state, byId.b.email], [false, 'disconnected', 'b@x.com']);
  assert.deepEqual([byId.c.connected, byId.c.state, byId.c.email], [false, 'mismatch', 'c@x.com']);
});

test('unknown account -> 404, unknown endpoint -> 404', async () => {
  sandbox.seed([A]);
  assert.deepEqual(await app.get('/api/accounts/zzz/status').then((r) => [r.status, r.body.error]), [404, 'Account không tồn tại']);
  assert.deepEqual(await app.get('/api/accounts/a/nope').then((r) => [r.status, r.body.error]), [404, 'Không có API này']);
});

test('draft lifecycle: create -> commit refused before login -> login -> commit -> listed', async () => {
  sandbox.seed([A]);
  const created = await app.post('/api/accounts');
  assert.equal(created.status, 200);
  assert.equal(created.body.id, 'acc-1');
  assert.equal(fs.existsSync(sandbox.vault('acc-1').dir), true);
  assert.equal((await app.get('/api/accounts')).body.some((a) => a.id === 'acc-1'), false); // drafts hidden

  const early = await app.post('/api/accounts/acc-1/commit');
  assert.deepEqual([early.status, early.body.code], [409, 'DRAFT_NOT_CONNECTED']);
  assert.match(early.body.error, /Chưa kết nối Claude/);

  process.env.FAKE_CLAUDE_LOGIN_AS = 'uuid-n|n@x.com';
  assert.equal((await app.post('/api/accounts/acc-1/login', {})).body.status, 'waiting');
  await waitFor(async () => (await app.get('/api/accounts/acc-1/login')).body.status === 'success', 'login success');
  const status = (await app.get('/api/accounts/acc-1/status')).body;
  assert.deepEqual([status.connected, status.email], [true, 'n@x.com']);
  assert.equal(readJson(sandbox.vault('acc-1').stateFile).hasCompletedOnboarding, true);

  const committed = await app.post('/api/accounts/acc-1/commit');
  assert.equal(committed.status, 200);
  assert.equal(committed.body.email, 'n@x.com');
  assert.equal(sandbox.savedAccounts().find((d) => d.id === 'acc-1').draft, false);
  assert.equal((await app.get('/api/accounts')).body.some((a) => a.id === 'acc-1'), true);
  assert.match((await app.post('/api/accounts/acc-1/commit')).body.error, /đã được lưu/);
  const login = sandbox.claudeCalls().find((c) => c.args[0] === 'auth');
  assert.deepEqual([login.args, login.configDir], [['auth', 'login'], sandbox.vault('acc-1').dir]);
});

test('draft of an account already in the dashboard cannot be committed; discard removes it and its dir', async () => {
  sandbox.seed([A, B]);
  const { id } = (await app.post('/api/accounts')).body;
  process.env.FAKE_CLAUDE_LOGIN_AS = 'uuid-b|b@x.com';
  await app.post(`/api/accounts/${id}/login`, {});
  await waitFor(async () => (await app.get(`/api/accounts/${id}/login`)).body.status === 'success', 'login success');
  const dup = await app.post(`/api/accounts/${id}/commit`);
  assert.deepEqual([dup.status, dup.body.code], [409, 'DUPLICATE_ACCOUNT']);
  assert.match(dup.body.error, /b@x\.com đã có trong dashboard/);

  assert.deepEqual((await app.post(`/api/accounts/${id}/discard`)).body, { ok: true });
  assert.equal(fs.existsSync(sandbox.vault(id).dir), false);
  assert.equal(sandbox.savedAccounts().some((d) => d.id === id), false);
  assert.match((await app.post('/api/accounts/b/discard')).body.error, /Chỉ hủy được account nháp/);
});

test('reconnect as another Claude account fails and restores the vault', async () => {
  sandbox.seed([A, { ...B, loggedIn: false }]);
  const before = fs.readFileSync(sandbox.vault('b').stateFile);
  process.env.FAKE_CLAUDE_LOGIN_AS = 'uuid-z|z@x.com';
  await app.post('/api/accounts/b/login', {});
  const done = await waitFor(async () => {
    const s = (await app.get('/api/accounts/b/login')).body;
    return s.status !== 'waiting' && s;
  }, 'login end');
  assert.equal(done.status, 'failed');
  assert.match(done.error, /z@x\.com, không phải b@x\.com/);
  assert.deepEqual(fs.readFileSync(sandbox.vault('b').stateFile), before);
  assert.equal(fs.existsSync(sandbox.vault('b').credentialsFile), false);
});

// Phase 4 (AccountPolicy): a ready account has nothing to log in (was allowed)
test('login is refused for the active account, a ready one and a malformed email', async () => {
  sandbox.seed([A, B, { id: 'c', uuid: 'uuid-c', email: 'c@x.com', loggedIn: false }]);
  assert.match((await app.post('/api/accounts/a/login', {})).body.error, /đã đăng nhập trong ~\/\.claude/);
  assert.equal((await app.post('/api/accounts/b/login', {})).body.code, 'ACTION_NOT_ALLOWED');
  assert.match((await app.post('/api/accounts/c/login', { email: 'x" & calc' })).body.error, /Email không hợp lệ/);
  assert.deepEqual((await app.post('/api/accounts/c/login/cancel')).body, { status: 'idle' });
});

// Phase 2 (D3): a broken accounts.json used to throw a raw SyntaxError; now a clear error, file untouched.
// Plan 04 (app.db): accounts.json is only read by the one-time import at startup, so a broken one stops the
// startup (instead of failing each request) and is never overwritten or renamed.
test('a broken legacy accounts.json stops the startup (APP_DATA_FILE_INVALID) and is never overwritten', async () => {
  sandbox.reset(); // empty app.db: the import would run
  sandbox.writeFile(sandbox.accountsFile, '[{"id": "a",');
  await assert.rejects(startTestServer(), { code: 'APP_DATA_FILE_INVALID', params: { file: sandbox.accountsFile } });
  assert.equal(fs.readFileSync(sandbox.accountsFile, 'utf8'), '[{"id": "a",');
  assert.deepEqual(sandbox.savedAccounts(), [], 'nothing imported');
  fs.rmSync(sandbox.accountsFile);
});
