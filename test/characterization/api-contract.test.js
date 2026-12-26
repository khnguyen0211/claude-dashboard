// The API as the pages see it (plan 18 §4): every route, for an account / a project in every state, signed in and not: status,
// error code and the shape of the answer. Compared with a committed snapshot, so a refactor cannot change one silently.
// What it says is what the app DOES, not what is right: a bug fix changes it on purpose.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox } from '../support/sandbox.js';
import { apiRoutes } from '../support/api-routes.js';
import { matchSnapshot, shapeOf } from '../support/snapshot.js';
import { sessionId, writeTranscript } from '../ui/support/transcript-writer.js';

const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager, claudeProcess } = await import('../support/test-server.js');
const sessionManager = fakeSessionManager();
let app;
before(async () => { app = await startTestServer({ sessionManager }); });
after(async () => { await app.close(); sandbox.dispose(); });

const ACCOUNTS = [
  { id: 'active', uuid: 'ua', email: 'a@example.com', active: true },
  { id: 'ready', uuid: 'ub', email: 'b@example.com' },
  { id: 'out', uuid: 'uc', email: 'c@example.com', loggedIn: false },
  { id: 'wrong', uuid: 'ud', email: 'd@example.com', loginAs: 'uz', loginEmail: 'z@example.com' },
  { id: 'draft', draft: true, snapshot: false },
];
const SID = sessionId(1);
const HOUR = 3600_000;

/** Accounts in every state, a project with one conversation, one whose folder is gone. */
async function world() {
  sandbox.seed(ACCOUNTS);
  Object.assign(sessionManager, { processes: [claudeProcess(4100)], agents: [{ pid: 4100, kind: 'interactive', sessionId: sessionId(9), cwd: 'C:\\elsewhere' }] });
  const ids = {};
  for (const name of ['here', 'gone']) {
    const dir = path.join(sandbox.home, 'work', name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'CLAUDE.md'), '# rules\n');
    ids[name] = (await app.post('/api/projects', { path: dir, name })).body.id;
  }
  writeTranscript(sandbox.live.dir, path.join(sandbox.home, 'work', 'here'), SID, [
    { at: new Date(Date.now() - 2 * HOUR), prompt: 'one' },
    { at: new Date(Date.now() - HOUR), prompt: 'two', tools: ['Read'] },
  ], { title: 'A conversation', branch: 'main' });
  for (let i = 0; i < 80; i++) {
    const list = (await app.get(`/api/projects/${ids.here}/conversations`)).body;
    if (!list.indexing && list.items.length) break;
    await new Promise((r) => setTimeout(r, 25));
  }
  fs.rmSync(path.join(sandbox.home, 'work', 'gone'), { recursive: true, force: true });
  const turns = (await app.get(`/api/projects/${ids.here}/conversations/${SID}`)).body.turns;
  return { ...ids, point: turns[0].branchPoint };
}

const PROJECT_BODIES = (w, dir) => ({
  'POST /api/projects/:id/launch': [
    { mode: 'new' }, { mode: 'new', accountId: 'ready' }, { mode: 'resume', sessionId: SID }, { mode: 'fork', sessionId: SID },
    { mode: 'turn-branch', sessionId: SID, branchPoint: sessionId(77) }, { mode: 'resume', sessionId: sessionId(55) }, { mode: 'nope' },
  ],
  'POST /api/projects/:id/update': [{ name: 'Renamed' }, { color: 'red' }, { path: dir }],
  'POST /api/projects/:id/open': [{ app: 'vscode' }, { app: 'nope' }, { app: 'explorer', path: 'missing.txt' }],
});
const BODIES = (dir) => ({
  'POST /api/settings': [{ mode: 'dark' }, { nope: 1 }],
  'POST /api/projects': [{ path: dir }, { path: 'relative' }, {}],
  'POST /api/projects/inspect': [{ path: dir }, { path: 'C:\\' }],
  'POST /api/projects/pick-folder': [{}],
  'POST /api/folders/open': [{ path: dir, mode: 'new' }, { path: dir, mode: 'choose', accountId: 'ready' }, { path: sandbox.home, mode: 'new' }, { path: dir, mode: 'x' }],
  'POST /api/accounts/:id/switch': [{ confirmedPids: [4100] }, { confirmedPids: [] }, {}],
  'POST /api/accounts/:id/delete': [{ deleteDir: true }, { deleteDir: true, assertion: { ok: true } }],
  'POST /api/accounts/:id/login/code': [{ code: 'abc' }],
  'POST /api/auth/step-up/options': [{ action: 'delete', accountId: 'ready' }, { action: 'nope', accountId: 'x' }],
  'POST /api/memory-shares/status': [{ path: dir }],
  'POST /api/memory-shares/enable': [{ path: dir }],
  'POST /api/memory-shares/disable': [{ path: dir }],
  'POST /api/projects/:id/conversations/:sid/mark': [{ starred: true }, { hidden: 'x' }],
});
const QUERIES = { 'GET /api/projects/:id/file': ['?path=CLAUDE.md', '?path=.env'], 'GET /api/projects/:id/tree': ['', '?dir=nope'] };
/** They start the real Windows Hello library or a login of their own: covered by passkey-service.test.ts and accounts-*.test.js. */
const LIVE_LOGIN = new Set(['POST /api/accounts/:id/login']);

/** Changes what the next call sees: the world is made again after it. */
const CHANGES = (route) => route.startsWith('POST') && !/inspect|step-up|status|pick-folder|cancel|\/code|folders\/open|\/launch|\/open$/.test(route);

test('every route × every state: status, error code and shape are those of the snapshot', { timeout: 120_000 }, async () => {
  const seen = {};
  const quiet = [console.error, console.warn, console.log];
  [console.error, console.warn, console.log] = [() => {}, () => {}, () => {}];
  try {
    let w = await world();
    const dir = path.join(sandbox.home, 'work', 'new-one');
    fs.mkdirSync(dir, { recursive: true });
    for (const route of apiRoutes().filter((r) => !LIVE_LOGIN.has(r))) {
      const [method, url] = route.split(' ');
      const onProject = url.startsWith('/api/projects/:id');
      const targets = !url.includes(':id') ? [''] : onProject ? ['here', 'gone', 'p-00000000'] : [...ACCOUNTS.map((a) => a.id), 'nobody'];
      const bodies = { ...BODIES(dir), ...PROJECT_BODIES(w, dir) }[route] ?? (QUERIES[route] ? QUERIES[route] : [undefined]);
      for (const target of targets) {
        for (const [i] of bodies.entries()) {
          const variant = ({ ...BODIES(dir), ...PROJECT_BODIES(w, dir) }[route] ?? QUERIES[route] ?? [undefined])[i];
          const query = typeof variant === 'string' ? variant : '';
          const full = url.replace(':id', onProject ? (w[target] ?? target) : target).replace(':sid', SID) + query;
          app.auth.authenticated = true;
          const res = method === 'GET' ? await app.get(full) : await app.post(full, variant ?? {});
          const label = [route, target && `[${target}]`, query || (variant ? JSON.stringify(variant).replaceAll(JSON.stringify(dir).slice(1, -1), '<dir>').replaceAll(JSON.stringify(sandbox.home).slice(1, -1), '<home>') : '')].filter(Boolean).join(' ');
          seen[label] = res.body?.code ? `${res.status} ${res.body.code}` : { status: res.status, body: shapeOf(res.body) };
          // A refused switch may have closed the sessions before it was refused
          if (CHANGES(route) && (res.status === 200 || url.endsWith('/switch'))) w = await world();
        }
      }
      app.auth.authenticated = false;
      const locked = await app.request(method, url.replace(':id', 'x').replace(':sid', SID), method === 'POST' ? {} : undefined);
      app.auth.authenticated = true;
      seen[`${route} (locked)`] = locked.status === 401 ? '401' : `${locked.status} ${locked.body?.code ?? 'open'}`;
    }
  } finally {
    [console.error, console.warn, console.log] = quiet;
  }
  assert.ok(Object.keys(seen).length > 150, 'every route was asked');
  matchSnapshot('api-contract', seen);
});
