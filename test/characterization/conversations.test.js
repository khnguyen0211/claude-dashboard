// Characterization of /api/projects/:id/conversations* (plans/05 §6) through the real HTTP handler and
// composition root on a sandbox, over transcripts REAL Claude Code 2.1.304 wrote (test/fixtures/claude-code):
// the list mirrors /resume (titles, -p sessions left out), nested projects, search, ★ / hidden, errors.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Sandbox } from '../support/sandbox.js';

const sandbox = new Sandbox().activate();
const { startTestServer, waitFor } = await import('../support/test-server.js');
const { projectSlug } = await import('../../src/infrastructure/claude-code/claude-project-dirs.ts');
let app;
before(async () => { app = await startTestServer(); });
after(async () => { await app.close(); sandbox.dispose(); });

const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'claude-code', '2.1.304');
const A = { id: 'a', uuid: 'uuid-a', email: 'a@x.com', active: true };
const TOOLS = '41baee5c-80c0-49dd-ab2f-c360d3921348';
const SUB = '6486b651-0ddc-44e9-8a17-23615a4e947c';
const PRINT = '566cf4a5-3339-4c45-acd5-6d1aa6e442d3';

/** The fixtures, as if Claude Code had run them in `project` (and its `sub` folder) of the sandbox home. */
function installFixtures(project) {
  const esc = (p) => JSON.stringify(p).slice(1, -1);
  for (const name of fs.readdirSync(FIXTURES).filter((n) => n.endsWith('.jsonl'))) {
    const dir = name.startsWith('sub-') ? path.join(project, 'sub') : project;
    const slugDir = path.join(sandbox.live.dir, 'projects', projectSlug(dir));
    fs.mkdirSync(slugDir, { recursive: true });
    const text = fs.readFileSync(path.join(FIXTURES, name), 'utf8').split(esc('C:\\fixture\\project')).join(esc(project));
    fs.writeFileSync(path.join(slugDir, `${name.slice(-42)}`), text);
  }
}

async function setup() {
  sandbox.seed([A]);
  const project = path.join(sandbox.home, 'work', `app-${Date.now()}`);
  fs.mkdirSync(path.join(project, 'sub'), { recursive: true });
  installFixtures(project);
  const added = await app.post('/api/projects', { path: project, name: 'App' });
  assert.equal(added.status, 200);
  return { project, id: added.body.id };
}

const list = async (id, query = '') => (await app.get(`/api/projects/${id}/conversations${query}`)).body;
const indexed = (id) => waitFor(async () => { const l = await list(id); return !l.indexing && l.items.length >= 5 && l; }, 'conversations indexed');

test('the list mirrors /resume: titles by Claude Code\'s rule, `claude -p` left out, sub-folders named, newest first', async () => {
  const { id } = await setup();
  const { items } = await indexed(id);
  const ids = items.map((c) => c.sessionId);
  assert.ok(ids.includes(TOOLS) && ids.includes(SUB));
  assert.equal(ids.includes(PRINT), false, 'claude -p session hidden');
  const tools = items.find((c) => c.sessionId === TOOLS);
  assert.deepEqual(
    [tools.title, tools.turns, tools.cwdRel, tools.source, tools.state, tools.running, tools.starred, tools.hidden, tools.lastLaunch],
    ['fixture-renamed', 1, '', 'terminal', 'ready', false, false, false, null],
  );
  assert.deepEqual(tools.allowedActions, ['resume', 'fork', 'turnBranch', 'star', 'hide']); // turnBranch: plans/09
  assert.equal(items.find((c) => c.sessionId === SUB).cwdRel, 'sub');
  const times = items.map((c) => c.lastActivityAt);
  assert.deepEqual(times, [...times].sort().reverse());
});

test('a nested project owns its folder\'s conversations; search without diacritics; ★ and hidden ("ẩn:")', async () => {
  const { project, id } = await setup();
  await indexed(id);
  const nested = await app.post('/api/projects', { path: path.join(project, 'sub'), name: 'Sub' });
  const inSub = (await waitFor(async () => { const l = await list(nested.body.id); return !l.indexing && l.items.length && l; }, 'sub indexed')).items;
  assert.ok(inSub.some((c) => c.sessionId === SUB));
  assert.equal((await list(id)).items.some((c) => c.sessionId === SUB), false, 'the deepest project owns it');

  assert.deepEqual((await list(id, '?q=FIXTURE-renamed')).items.map((c) => c.sessionId).includes(TOOLS), true);
  const starred = await app.post(`/api/projects/${id}/conversations/${TOOLS}/mark`, { starred: true });
  assert.deepEqual([starred.status, starred.body.starred], [200, true]);
  assert.deepEqual((await list(id, '?starred=1')).items.map((c) => c.sessionId), [TOOLS]);
  await app.post(`/api/projects/${id}/conversations/${TOOLS}/mark`, { hidden: true });
  assert.equal((await list(id)).items.some((c) => c.sessionId === TOOLS), false);
  assert.deepEqual((await list(id, `?q=${encodeURIComponent('ẩn:')}`)).items.map((c) => c.sessionId), [TOOLS]);
});

test('reading turns: the real transcript as the owner saw it (tools by name, no tool output); before pages; 404 / 400', async () => {
  const { id } = await setup();
  await indexed(id);
  const read = await app.get(`/api/projects/${id}/conversations/${TOOLS}`);
  assert.equal(read.status, 200);
  assert.deepEqual(Object.keys(read.body).sort(), ['hasMore', 'total', 'turns']);
  assert.deepEqual([read.body.total, read.body.hasMore], [1, false]);
  assert.deepEqual(
    read.body.turns.map((t) => [t.index, t.tools.map((x) => x.name), t.reply]),
    [[0, ['Write', 'Read', 'Bash'], ['ok']]],
  );
  assert.deepEqual((await app.get(`/api/projects/${id}/conversations/${TOOLS}?before=0`)).body.turns, []);
  assert.equal((await app.get(`/api/projects/${id}/conversations/${TOOLS}?before=-1`)).status, 400);
  for (const sid of [PRINT, '00000000-0000-4000-8000-000000000000', '..%2F..%2Fsecret']) {
    const res = await app.get(`/api/projects/${id}/conversations/${sid}`);
    assert.deepEqual([res.status, res.body.code], [404, 'CONVERSATION_NOT_FOUND'], sid);
  }
});

test('launch the chosen conversation: resume where Claude Code keeps it, a copy under an id made here; -p / unknown 404', async () => {
  const { project, id } = await setup();
  await indexed(id);
  const resumed = await app.post(`/api/projects/${id}/launch`, { mode: 'resume', sessionId: TOOLS });
  assert.deepEqual([resumed.status, resumed.body.mode, resumed.body.sessionId, resumed.body.cwd], [200, 'resume', TOOLS, project]);
  assert.deepEqual(app.opened.at(-1).session, { kind: 'resume', sessionId: TOOLS });
  const copy = await app.post(`/api/projects/${id}/launch`, { mode: 'fork', sessionId: SUB });
  assert.deepEqual([copy.body.mode, copy.body.forkedFrom, copy.body.cwd], ['fork', SUB, path.join(project, 'sub')]);
  assert.deepEqual(app.opened.at(-1).session, { kind: 'fork', sessionId: SUB, copyId: copy.body.sessionId });
  assert.notEqual(copy.body.sessionId, SUB);
  const listed = (await list(id)).items.find((c) => c.sessionId === TOOLS);
  assert.deepEqual(listed.lastLaunch, { at: listed.lastLaunch.at, accountEmail: 'a@x.com' });
  for (const sid of [PRINT, '00000000-0000-4000-8000-000000000000']) {
    const res = await app.post(`/api/projects/${id}/launch`, { mode: 'resume', sessionId: sid });
    assert.deepEqual([res.status, res.body.code], [404, 'CONVERSATION_NOT_FOUND'], sid);
  }
});

// plans/09 matrix T6–T7: the REAL Agent SDK makes the branch in the sandbox home (no token: forkSession only writes files)
test('turn branch: each turn but the last offers a point; launching it resumes a new conversation that is listed with its origin', async () => {
  const FORK = '90d4d834-44dc-42af-b5c7-1767a195e94f'; // 2 turns (real 2.1.304 transcript)
  const { project, id } = await setup();
  await indexed(id);
  const turns = (await app.get(`/api/projects/${id}/conversations/${FORK}`)).body.turns;
  assert.equal(turns.length, 2);
  assert.match(turns[0].branchPoint, /^[0-9a-f-]{36}$/);
  assert.equal(turns[1].branchPoint, null, 'the last turn: a plain copy does that');

  const res = await app.post(`/api/projects/${id}/launch`, { mode: 'turn-branch', sessionId: FORK, branchPoint: turns[0].branchPoint });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.deepEqual([res.body.mode, res.body.branchedFrom, res.body.cwd], ['turn-branch', { sessionId: FORK, turn: 0 }, project]);
  assert.notEqual(res.body.sessionId, FORK);
  assert.deepEqual(app.opened.at(-1).session, { kind: 'resume', sessionId: res.body.sessionId });

  const branch = await waitFor(async () => (await list(id)).items.find((c) => c.sessionId === res.body.sessionId), 'the branch listed');
  assert.deepEqual(branch.branchedFrom, { sessionId: FORK, title: (await list(id)).items.find((c) => c.sessionId === FORK).title, turn: 0 });
  assert.equal(branch.turns, 1);
  assert.equal((await app.get(`/api/projects/${id}/conversations/${res.body.sessionId}`)).body.turns.length, 1);

  // Refused without making anything: a point that is not one, a missing one, a mode it does not know
  const bad = await app.post(`/api/projects/${id}/launch`, { mode: 'turn-branch', sessionId: FORK, branchPoint: turns[1].prompt });
  assert.deepEqual([bad.status, bad.body.code], [409, 'TURN_BRANCH_POINT_NOT_FOUND']);
  assert.equal((await app.post(`/api/projects/${id}/launch`, { mode: 'turn-branch', sessionId: FORK })).status, 400);
  assert.equal((await app.post(`/api/projects/${id}/launch`, { mode: 'branch', sessionId: FORK, branchPoint: turns[0].branchPoint })).status, 400);
});

test('errors: unknown project 404, a conversation of another project / a -p one / a bad id 404, wrong body 400, signed out 401', async () => {
  const { id } = await setup();
  await indexed(id);
  assert.deepEqual([(await app.get('/api/projects/p-00000000/conversations')).status], [404]);
  for (const sid of ['00000000-0000-4000-8000-000000000000', PRINT, '..%2F..%2Fsecret']) {
    const res = await app.post(`/api/projects/${id}/conversations/${sid}/mark`, { starred: true });
    assert.deepEqual([res.status, res.body.code], [404, 'CONVERSATION_NOT_FOUND'], sid);
  }
  assert.equal((await app.post(`/api/projects/${id}/conversations/${TOOLS}/mark`, { starred: 'yes' })).status, 400);
  app.auth.authenticated = false;
  try {
    assert.equal((await app.get(`/api/projects/${id}/conversations`)).status, 401);
  } finally {
    app.auth.authenticated = true;
  }
});
