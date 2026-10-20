// Characterization of /api/projects/* (plan 04 Phase 1) through the real HTTP handler and composition root on a
// sandbox: add / list / update / remove, the add form's checks, running sessions, opening Claude Code.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox } from '../support/sandbox.js';

const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager, claudeProcess } = await import('../support/test-server.js');
const { projectSlug } = await import('../../src/infrastructure/claude-code/claude-project-dirs.ts');
let app;
const sessions = fakeSessionManager();
before(async () => { app = await startTestServer({ sessionManager: sessions }); });
after(async () => { await app.close(); sandbox.dispose(); });

const A = { id: 'a', uuid: 'uuid-a', email: 'a@x.com', active: true };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A project folder in the sandbox home, optionally a git repo on `branch`. */
function folder(rel, branch) {
  const dir = path.join(sandbox.home, 'work', ...rel.split('/'));
  fs.mkdirSync(dir, { recursive: true });
  if (branch) {
    fs.mkdirSync(path.join(dir, '.git'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.git', 'HEAD'), `ref: refs/heads/${branch}\n`);
  }
  return dir;
}

/** A conversation of `dir` in the live config, written at `at` (with or without a reply). */
function conversation(dir, id, at, { reply = true } = {}) {
  const slugDir = path.join(sandbox.live.dir, 'projects', projectSlug(dir));
  fs.mkdirSync(slugDir, { recursive: true });
  const file = path.join(slugDir, `${id}.jsonl`);
  fs.writeFileSync(file, `{"type":"user"}\n${reply ? '{"type":"assistant"}\n' : ''}`);
  fs.utimesSync(file, new Date(at), new Date(at));
}

test('add, list, update, remove; one shortcut per folder; nothing on disk is touched', async () => {
  sandbox.seed([A]);
  const crm = folder('crm', 'main');
  const added = await app.post('/api/projects', { path: crm, name: 'CRM', pinned: true });
  assert.equal(added.status, 200);
  assert.deepEqual(
    [added.body.name, added.body.path, added.body.state, added.body.branch, added.body.pinned, added.body.allowedActions],
    ['CRM', crm, 'ready', 'main', true, ['launch', 'viewConversations', 'edit', 'remove']],
  );
  assert.match(added.body.id, /^p-[0-9a-f]{8}$/);
  const dup = await app.post('/api/projects', { path: crm.toUpperCase() });
  assert.deepEqual([dup.status, dup.body.code], [409, 'PROJECT_ALREADY_ADDED']);
  assert.match(dup.body.error, /"CRM"/);
  assert.equal((await app.post('/api/projects', { path: sandbox.home })).body.code, 'PROJECT_DIR_IS_HOME');
  assert.equal((await app.post('/api/projects', { path: 'relative' })).body.code, 'PROJECT_PATH_NOT_ABSOLUTE');
  assert.equal((await app.post('/api/projects', { path: crm, name: '' })).status, 409, 'checked before the name');

  const renamed = await app.post(`/api/projects/${added.body.id}/update`, { name: 'CRM · api', color: '#2f9e6e', pinned: false });
  assert.deepEqual([renamed.body.name, renamed.body.color, renamed.body.pinned], ['CRM · api', '#2f9e6e', false]);
  assert.equal((await app.post(`/api/projects/${added.body.id}/update`, { name: ' ' })).body.code, 'PROJECT_NAME_INVALID');
  assert.equal((await app.post(`/api/projects/${added.body.id}/update`, { pinned: 'yes' })).body.code, 'INVALID_REQUEST');

  assert.deepEqual((await app.post(`/api/projects/${added.body.id}/remove`)).body, { ok: true });
  assert.deepEqual((await app.get('/api/projects')).body, []);
  assert.equal(fs.existsSync(path.join(crm, '.git', 'HEAD')), true, 'the folder is untouched');
  assert.equal((await app.post('/api/projects/p-00000000/remove')).status, 404);
});

test('the add form: suggestions from Claude Code\'s state, path inspection with git root and duplicates', async () => {
  sandbox.seed([A]);
  const web = folder('shop/apps/web');
  folder('shop', 'dev');
  const landing = folder('landing');
  const state = JSON.parse(fs.readFileSync(sandbox.live.stateFile, 'utf8'));
  state.projects = { [landing]: {}, [web]: {}, [path.join(sandbox.home, 'gone')]: {}, [sandbox.home]: {} };
  sandbox.writeFile(sandbox.live.stateFile, state);
  conversation(web, 'aaaaaaaa-0000-4000-8000-000000000001', '2026-10-19T08:00:00Z');

  assert.deepEqual((await app.get('/api/projects/suggestions')).body, [
    { path: web, lastUsedAt: '2026-10-19T08:00:00.000Z' },
    { path: landing, lastUsedAt: null },
  ]);
  const inspected = (await app.post('/api/projects/inspect', { path: web })).body;
  assert.deepEqual(inspected, { path: web, suggestedName: 'web', gitRoot: path.join(sandbox.home, 'work', 'shop'), alreadyAdded: null });
  await app.post('/api/projects', { path: landing });
  assert.equal((await app.post('/api/projects/inspect', { path: landing })).body.alreadyAdded.name, 'landing');
  assert.equal((await app.get('/api/projects/suggestions')).body.length, 1, 'added folders leave the suggestions');
  assert.equal((await app.post('/api/projects/inspect', { path: path.join(sandbox.home, 'gone') })).body.code, 'PROJECT_DIR_NOT_FOUND');
});

test('launch: new / continue in the project folder with the machine\'s account; recorded; refused when it cannot', async () => {
  sandbox.seed([A]);
  const crm = folder('crm');
  const { id } = (await app.post('/api/projects', { path: crm, name: 'Dự án CRM' })).body;

  const fresh = (await app.post(`/api/projects/${id}/launch`, { mode: 'new' })).body;
  assert.deepEqual([fresh.mode, fresh.cwd, fresh.terminal, fresh.accountEmail], ['new', crm, 'powershell', 'a@x.com']);
  assert.match(fresh.sessionId, UUID);
  const opened = app.opened.at(-1);
  assert.deepEqual([opened.session, opened.cwd, opened.title, opened.target.envConfigDir], [{ kind: 'new', sessionId: fresh.sessionId }, crm, 'Dự án CRM', null]);

  conversation(crm, 'bbbbbbbb-0000-4000-8000-000000000001', '2026-10-19T09:00:00Z');
  conversation(crm, 'bbbbbbbb-0000-4000-8000-000000000002', '2026-10-19T10:00:00Z', { reply: false }); // a /usage run
  const cont = (await app.post(`/api/projects/${id}/launch`, { mode: 'continue' })).body;
  assert.deepEqual([cont.mode, cont.sessionId], ['continue', 'bbbbbbbb-0000-4000-8000-000000000001']);

  await app.post('/api/settings', { terminal: 'windows-terminal' });
  assert.equal((await app.post(`/api/projects/${id}/launch`, {})).body.terminal, 'windows-terminal', 'default mode: continue');
  let listed = (await app.get('/api/projects')).body[0];
  assert.deepEqual([listed.lastLaunch.mode, listed.lastLaunch.accountEmail], ['continue', 'a@x.com']);
  assert.equal(listed.lastUsedAt, listed.lastLaunch.at, 'the launch is the newest use');
  conversation(crm, 'bbbbbbbb-0000-4000-8000-000000000003', '2099-01-01T00:00:00Z'); // Claude Code used outside the dashboard later
  listed = (await app.get('/api/projects')).body[0];
  assert.equal(listed.lastUsedAt, '2099-01-01T00:00:00.000Z', 'Claude Code activity counts too');
  assert.equal((await app.post(`/api/projects/${id}/launch`, { mode: 'resume' })).body.code, 'INVALID_REQUEST');

  const lockFile = path.join(sandbox.dataDir, 'account-switch.lock');
  sandbox.writeFile(lockFile, { pid: process.pid, purpose: 'switch', acquiredAt: new Date().toISOString(), token: 't' });
  assert.equal((await app.post(`/api/projects/${id}/launch`, { mode: 'new' })).body.code, 'SWITCH_IN_PROGRESS');
  fs.rmSync(lockFile);
  fs.rmSync(sandbox.live.credentialsFile);
  sandbox.writeFile(sandbox.live.stateFile, {});
  assert.equal((await app.post(`/api/projects/${id}/launch`, { mode: 'new' })).body.code, 'NO_ACTIVE_ACCOUNT');
  fs.rmSync(crm, { recursive: true });
  const missing = await app.post(`/api/projects/${id}/launch`, { mode: 'new' });
  assert.deepEqual([missing.status, missing.body.code], [400, 'WORK_DIR_NOT_FOUND']);
  assert.equal((await app.get('/api/projects')).body[0].state, 'missing');
});

test('running: Claude Code processes per project, nested projects counted for the deepest', async () => {
  sandbox.seed([A]);
  const shop = folder('shop');
  const web = folder('shop/apps/web');
  const a = (await app.post('/api/projects', { path: shop })).body.id;
  const b = (await app.post('/api/projects', { path: web })).body.id;
  sessions.processes = [claudeProcess(4100), claudeProcess(4101), claudeProcess(4102)];
  sessions.agents = [
    { pid: 4100, cwd: shop, kind: 'interactive' },
    { pid: 4101, cwd: path.join(web, 'src'), kind: 'interactive' },
    { pid: 4102, cwd: path.join(sandbox.home, 'elsewhere'), kind: 'interactive' },
  ];
  try {
    assert.deepEqual((await app.get('/api/projects/running')).body, { [a]: 1, [b]: 1 });
  } finally {
    sessions.processes = [];
    sessions.agents = [];
  }
});

test('pick-folder: the computer\'s folder dialog answers a path or null (cancel); starts in an existing folder only', async () => {
  const dir = folder('picked');
  app.folderPicker.next = dir;
  assert.deepEqual((await app.post('/api/projects/pick-folder', { start: dir })).body, { path: dir });
  app.folderPicker.next = null;
  assert.deepEqual((await app.post('/api/projects/pick-folder', { start: path.join(dir, 'gone') })).body, { path: null });
  assert.deepEqual((await app.post('/api/projects/pick-folder')).body, { path: null });
  assert.deepEqual(app.folderPicker.starts.slice(-3), [dir, null, null]);
});
