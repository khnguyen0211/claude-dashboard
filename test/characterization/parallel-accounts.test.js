// Characterization of a project opened with an account of its own (plans/16 §4, row 10) through the real HTTP handler and
// composition root on a sandbox: the terminal's config, the prepared folder, running accounts, refusals.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox, readJson } from '../support/sandbox.js';

const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager, claudeProcess } = await import('../support/test-server.js');
let app;
const sessions = fakeSessionManager();
before(async () => { app = await startTestServer({ sessionManager: sessions }); });
after(async () => { await app.close(); sandbox.dispose(); });

const A = { id: 'a', uuid: 'uuid-a', email: 'a@x.com', active: true };
const B = { id: 'acc-1', uuid: 'uuid-b', email: 'b@x.com' };
const OUT = { id: 'out', uuid: 'uuid-c', email: 'c@x.com', loggedIn: false };

async function setup() {
  sandbox.seed([A, B, OUT]);
  Object.assign(sessions, { processes: [], agents: [] });
  const dir = path.join(sandbox.home, 'work', 'shop');
  fs.mkdirSync(dir, { recursive: true });
  sandbox.writeFile(path.join(sandbox.live.dir, 'CLAUDE.md'), 'My rules');
  sandbox.writeFile(path.join(sandbox.vault(B.id).dir, '.merged-into-live.json'), {});
  const { id } = (await app.post('/api/projects', { path: dir, name: 'Shop' })).body;
  return { launch: (body) => app.post(`/api/projects/${id}/launch`, body), dir };
}

test('launch with accountId: that account\'s folder, prepared; both accounts keep their own token; recorded with the account', async () => {
  const { launch } = await setup();
  const live = fs.readFileSync(sandbox.live.credentialsFile, 'utf8');
  const token = fs.readFileSync(sandbox.vault(B.id).credentialsFile, 'utf8');
  const opened = await launch({ mode: 'new', accountId: B.id });
  assert.deepEqual([opened.status, opened.body.accountEmail], [200, 'b@x.com']);
  assert.equal(app.opened.at(-1).target.envConfigDir, sandbox.vault(B.id).dir);
  assert.equal(fs.lstatSync(path.join(sandbox.vault(B.id).dir, 'projects')).isSymbolicLink(), true);
  assert.equal(fs.readFileSync(sandbox.vault(B.id).credentialsFile, 'utf8'), token);
  assert.equal(fs.readFileSync(sandbox.live.credentialsFile, 'utf8'), live);
  assert.equal((await app.get('/api/projects')).body[0].lastLaunch.accountEmail, 'b@x.com');
  assert.deepEqual((await app.get('/api/accounts')).body.map((a) => [a.id, a.state]), [['a', 'active'], ['acc-1', 'ready'], ['out', 'disconnected']], 'nobody was switched');

  assert.equal((await launch({ mode: 'new' })).body.accountEmail, 'a@x.com');
  assert.equal(app.opened.at(-1).target.envConfigDir, null);
});

test('refused: logged-out account 409, unknown 404, a wrong type 400; accounts say who may open a project', async () => {
  const { launch } = await setup();
  const code = async (accountId) => { const r = await launch({ mode: 'new', accountId }); return [r.status, r.body.code]; };
  assert.deepEqual(await code('out'), [409, 'ACCOUNT_NOT_CONNECTED']);
  assert.deepEqual(await code('nobody'), [404, 'ACCOUNT_NOT_FOUND']);
  assert.deepEqual(await code(5), [400, 'INVALID_REQUEST']);
  const can = (await app.get('/api/accounts')).body.filter((a) => a.allowedActions.includes('openProject')).map((a) => a.id);
  assert.deepEqual(can, ['a', 'acc-1']);
});

test('running: conversations per account; logging out or removing an account in use is refused; a switch closes it too', async () => {
  await setup();
  sessions.processes = [claudeProcess(4100), claudeProcess(4101)];
  sessions.agents = [{ pid: 4100, sessionId: 's-1' }, { pid: 4101, sessionId: 's-2', account: { id: B.id, email: B.email } }];
  assert.deepEqual((await app.get('/api/accounts/running')).body, { a: 1, 'acc-1': 1 });
  assert.equal((await app.post(`/api/accounts/${B.id}/logout`)).body.code, 'ACCOUNT_IN_USE');
  assert.equal((await app.post(`/api/accounts/${B.id}/delete`, { deleteDir: true, assertion: { ok: true } })).body.code, 'ACCOUNT_IN_USE');

  const preview = (await app.get(`/api/accounts/${B.id}/switch-preview`)).body.sessions;
  assert.deepEqual(preview.map((s) => [s.pid, s.account?.email ?? null]), [[4100, null], [4101, 'b@x.com']]);
});

test('after it was used side by side, the account can become the machine\'s: its token moves once, conversations stay in one place', async () => {
  const { launch } = await setup();
  await launch({ mode: 'new', accountId: B.id });
  const done = await app.post(`/api/accounts/${B.id}/switch`, { confirmedPids: [] });
  assert.deepEqual([done.status, done.body.changed], [200, true]);
  assert.equal(readJson(sandbox.live.credentialsFile).claudeAiOauth.accessToken, 'at-uuid-b');
  assert.equal(fs.existsSync(sandbox.vault(B.id).credentialsFile), false);
  assert.equal(readJson(sandbox.vault('a').credentialsFile).claudeAiOauth.accessToken, 'at-uuid-a');
  assert.equal((await launch({ mode: 'new', accountId: 'a' })).body.accountEmail, 'a@x.com', 'the former one opens side by side now');
});

test('B10: an account from before the vaults with nothing to merge: opens side by side every time, not only the first', async () => {
  const { launch } = await setup();
  fs.rmSync(path.join(sandbox.vault(B.id).dir, '.merged-into-live.json'));
  for (let i = 1; i <= 3; i++) assert.equal((await launch({ mode: 'new', accountId: B.id })).status, 200, `time ${i}`);
  // One that does hold conversations of its own still waits for the switch that merges them
  const old = await setup();
  fs.rmSync(path.join(sandbox.vault(B.id).dir, '.merged-into-live.json'));
  sandbox.writeFile(path.join(sandbox.vault(B.id).dir, 'projects', 'c--old', 'x.jsonl'), {});
  assert.equal((await old.launch({ mode: 'new', accountId: B.id })).body.code, 'LEGACY_DATA_NOT_MERGED');
  assert.equal(fs.existsSync(path.join(sandbox.vault(B.id).dir, '.merged-into-live.json')), false);
});
