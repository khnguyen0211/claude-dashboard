// Characterization (Phase 1, plan 02 §6.3): request guard, session gating, canonical host
// redirect, error mapping, /api/projects (shared memory) and read-only /api/handbook.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox, readJson } from '../support/sandbox.js';

const sandbox = new Sandbox().activate();
const { startTestServer } = await import('../support/test-server.js');
let app;

before(async () => { app = await startTestServer(); });
after(async () => { await app.close(); sandbox.dispose(); });

const A = { id: 'a', uuid: 'uuid-a', email: 'a@x.com', active: true };

test('guard: foreign Host or Origin -> 403; POST must be JSON', async () => {
  sandbox.seed([A]);
  assert.equal((await app.get('/api/accounts', { host: 'evil.com' })).status, 403);
  assert.equal((await app.get('/api/accounts', { headers: { Origin: 'http://evil.com' } })).status, 403);
  assert.equal((await app.request('POST', '/api/accounts/a/activate', undefined, { headers: { 'Content-Type': 'text/plain' } })).status, 403);
  assert.equal((await app.get('/api/accounts', { host: `127.0.0.1:${app.port}` })).status, 200, '127.0.0.1 allowed for APIs');
});

test('session gating: protected APIs 401, /manage redirects home, public pages served', async () => {
  sandbox.seed([A]);
  app.auth.authenticated = false;
  try {
    for (const p of ['/api/accounts', '/api/projects', '/api/handbook']) assert.equal((await app.get(p)).status, 401, p);
    const manage = await app.get('/manage/');
    assert.deepEqual([manage.status, manage.headers.location], [302, '/']);
    const auth = await app.get('/api/auth/status');
    assert.deepEqual([auth.status, auth.body.authenticated], [200, false]);
    const home = await app.get('/');
    assert.equal(home.status, 200);
    assert.match(home.headers['content-type'], /text\/html/);
  } finally {
    app.auth.authenticated = true;
  }
  const page = await app.get('/manage');
  assert.deepEqual([page.status, page.headers.location], [302, '/manage/']);
  assert.equal((await app.get('/manage/')).status, 200);
});

test('pages from 127.0.0.1 redirect to the canonical localhost origin; non-GET pages 405', async () => {
  const r = await app.get('/manage/', { host: `127.0.0.1:${app.port}` });
  assert.deepEqual([r.status, r.headers.location], [302, `http://localhost:${app.port}/manage/`]);
  assert.equal((await app.post('/somewhere')).status, 405);
  assert.equal((await app.get('/../server.js')).status, 404, 'no path traversal');
});

// Changed on purpose in Phase 2 (B8): was HTTP 400 + raw message for every error
test('errors: expected failures -> mapped status + Vietnamese message + code; malformed body -> 400', async () => {
  sandbox.seed([A]);
  const r = await app.post('/api/accounts/a/commit');
  assert.deepEqual([r.status, r.body], [409, { error: 'Account đã được lưu', code: 'ACCOUNT_ALREADY_SAVED' }]);
  const bad = await app.request('POST', '/api/accounts/a/switch', undefined, { headers: { 'Content-Type': 'application/json' } });
  assert.deepEqual([bad.status, bad.body.code], [400, 'CONFIRMED_SESSIONS_MISSING']);
  const notJson = await app.request('POST', '/api/accounts/a/switch', undefined, { rawBody: '{not json', headers: { 'Content-Type': 'application/json' } });
  assert.deepEqual([notJson.status, notJson.body.code], [400, 'INVALID_JSON']);
});

test('projects: status, enable/disable with a step-up per project, listed once enabled', async () => {
  sandbox.seed([A]);
  const project = path.join(sandbox.root, 'proj');
  fs.mkdirSync(project, { recursive: true });
  const status = (await app.post('/api/projects/status', { path: project })).body;
  assert.deepEqual([status.root, status.enabled, status.isGitRepo, status.accounts.map((a) => a.id)], [project, false, false, ['a']]);

  assert.equal((await app.post('/api/projects/enable', { path: project })).status, 403, 'needs a step-up');
  const enabled = (await app.post('/api/projects/enable', { path: project, assertion: { ok: true } })).body;
  assert.equal(enabled.enabled, true);
  assert.equal(app.auth.stepUps.at(-1), `memory-enable:${status.id}`);
  assert.equal(readJson(path.join(project, '.claude', 'settings.local.json')).autoMemoryDirectory, `${project.replace(/\\/g, '/')}/.claude/memory`);
  assert.deepEqual((await app.get('/api/projects')).body.enabled.map((p) => p.root), [project]);

  const disabled = (await app.post('/api/projects/disable', { path: project, assertion: { ok: true } })).body;
  assert.equal(disabled.enabled, false);
  assert.equal(fs.existsSync(path.join(project, '.claude', 'settings.local.json')), false, 'removed when it held only our key');
  assert.match((await app.post('/api/projects/status', { path: sandbox.home })).body.error, /home/);
});

test('handbook: page list and setup map are readable', async () => {
  sandbox.seed([A]);
  const pages = (await app.get('/api/handbook')).body;
  assert.ok(pages.length > 0 && pages.every((p) => p.id && p.title));
  const page = (await app.get(`/api/handbook/pages/${pages[0].id}`)).body;
  assert.equal(typeof page.version, 'string');
  const map = (await app.get('/api/handbook/setup-map')).body;
  assert.deepEqual(Object.keys(map).sort(), ['accounts', 'global', 'globalOnlyProjects', 'projects', 'scannedAt']);
  assert.deepEqual(map.accounts.map((a) => a.id), ['a']);
  assert.equal(map.global.claudeDir, sandbox.live.dir);
  assert.equal((await app.get('/api/handbook/nope')).status, 404);
});
