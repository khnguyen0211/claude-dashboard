// The dangerous actions when the world goes wrong (plans 18 T4–T7, 19): through the real HTTP handler and composition root on a
// sandbox. "Not known" is never taken for "none", and an action that cannot be finished changes nothing.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox, readJson } from '../support/sandbox.js';
import { quietly, whileAgents, whileFolderInUse } from '../support/faults.js';

const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager, claudeProcess } = await import('../support/test-server.js');
const sessions = fakeSessionManager();
let app;
/** The same app over the REAL session list (Windows processes + the fake `claude agents --json`). Only read, never stopped. */
let real;
before(async () => {
  app = await startTestServer({ sessionManager: sessions });
  real = await startTestServer({ sessionManager: null });
});
after(async () => { await app.close(); await real.close(); sandbox.dispose(); });

const A = { id: 'a', uuid: 'ua', email: 'a@example.com', active: true };
const B = { id: 'b', uuid: 'ub', email: 'b@example.com' };
const DELETE = { deleteDir: true, assertion: { ok: true } };
const setup = (over = {}) => {
  sandbox.seed([A, B]);
  Object.assign(sessions, { processes: [], agents: [], unread: [], ...over });
};
const codeOf = (res) => [res.status, res.body.code];

test('T4: the sessions of b cannot be read while Claude Code runs: signing out and removing are refused, its token stays', async () => {
  setup({ processes: [claudeProcess(4100)], unread: ['b'] });
  for (const [action, body] of [['logout', {}], ['delete', DELETE]])
    assert.deepEqual(codeOf(await app.post(`/api/accounts/b/${action}`, body)), [409, 'SESSIONS_UNKNOWN'], action);
  assert.equal(fs.existsSync(sandbox.vault('b').credentialsFile), true);

  setup({ processes: [claudeProcess(4100)], agents: [{ pid: 4100, sessionId: 's' }], unread: ['b'] });
  assert.equal((await app.post('/api/accounts/b/logout')).status, 200, 'every process that runs is known to be the machine account\'s');
  setup({ unread: ['b', null] });
  assert.equal((await app.post('/api/accounts/b/logout')).status, 200, 'no Claude Code process at all: nothing can be running');
});

test('T4: the real session list says what it could not read (a failing, an unreadable `claude agents`)', { skip: process.platform !== 'win32' }, async () => {
  const { OsClaudeSessionManager } = await import('../../src/infrastructure/claude-code/claude-session-manager.ts');
  setup();
  fs.mkdirSync(path.join(sandbox.vault('b').dir, 'sessions'), { recursive: true });
  fs.writeFileSync(path.join(sandbox.vault('b').dir, 'sessions', '1.json'), '{}');
  const manager = new OsClaudeSessionManager({ others: () => [{ id: 'b', email: B.email, configDir: sandbox.vault('b').dir }] });
  assert.deepEqual((await manager.list()).unread, []);
  const answers = await Promise.all(['fail', 'garbage'].map((mode) => mode)).then(async (modes) => {
    const seen = [];
    for (const mode of modes) seen.push((await whileAgents(mode, () => manager.list())).unread);
    return seen;
  });
  assert.deepEqual(answers, [[null, 'b'], [null, 'b']]);
});

test('LOGOUT: the machine\'s account with sessions running asks first, with how many; a new one meanwhile asks again', async () => {
  setup({ processes: [claudeProcess(4100), claudeProcess(4101)], agents: [{ pid: 4100, sessionId: 's' }] });
  const asked = await app.post('/api/accounts/a/logout');
  assert.deepEqual([...codeOf(asked), asked.body.count], [409, 'ACTIVE_SESSIONS_RUNNING', 2]);
  assert.equal(fs.existsSync(sandbox.live.credentialsFile), true);
  sessions.processes = [claudeProcess(4100), claudeProcess(4101), claudeProcess(4102)];
  assert.equal((await app.post('/api/accounts/a/logout', { confirmedSessions: 2 })).body.count, 3);
  assert.equal((await app.post('/api/accounts/a/logout', { confirmedSessions: 3 })).status, 200);
  assert.equal(fs.existsSync(sandbox.live.credentialsFile), false);

  setup({ processes: [{ ...claudeProcess(4100), CommandLine: 'claude --chrome-native-host' }] });
  assert.equal((await app.post('/api/accounts/a/logout')).status, 200, 'the Chrome bridge is no session');
});

test('T6: the folder of b is in use: nothing is removed, and it says so; free again, it goes', { skip: process.platform !== 'win32' }, async () => {
  setup();
  const vault = sandbox.vault('b');
  const refused = await quietly(() => whileFolderInUse(vault.dir, () => app.post('/api/accounts/b/delete', DELETE)));
  assert.deepEqual(codeOf(refused), [409, 'VAULT_IN_USE']);
  assert.deepEqual([sandbox.savedAccounts().map((a) => a.id), readJson(vault.credentialsFile).claudeAiOauth.refreshToken], [['a', 'b'], 'rt-ub']);
  assert.deepEqual((await app.post('/api/accounts/b/delete', DELETE)).body, { ok: true, deletedDir: true });
  assert.deepEqual([sandbox.savedAccounts().map((a) => a.id), fs.readdirSync(sandbox.home).filter((n) => n.startsWith('.claude-b'))], [['a'], []]);
});

test('T6: a removal cut off half-way is finished or taken back at the next start', async () => {
  setup();
  const removing = (id) => `${sandbox.vault(id).dir}.removing-999999999`;
  fs.renameSync(sandbox.vault('b').dir, removing('b')); // stopped before the account left the list
  fs.mkdirSync(removing('gone')); // stopped after
  const next = await startTestServer({ sessionManager: sessions });
  await next.close();
  assert.equal(readJson(sandbox.vault('b').credentialsFile).claudeAiOauth.refreshToken, 'rt-ub', 'taken back');
  assert.deepEqual(fs.readdirSync(sandbox.home).filter((n) => n.includes('.removing')), [], 'finished');
});
