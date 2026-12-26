// What the dangerous actions do, IN ORDER (plan 18 §4): at every point where the app looks at the processes, closes them, runs
// `claude` or opens a terminal — is the machine lock held, and in which folder is each token? Compared with a committed
// snapshot: a refactor that moves a check or a write shows up here even when the final result is the same.
import { test, before, after } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox, readJson } from '../support/sandbox.js';
import { matchSnapshot } from '../support/snapshot.js';

const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager, claudeProcess } = await import('../support/test-server.js');
const sessionManager = fakeSessionManager();
const trace = [];
const opened = [];
let app;

const A = { id: 'a', uuid: 'ua', email: 'a@example.com', active: true };
const B = { id: 'b', uuid: 'ub', email: 'b@example.com' };

const tokenIn = (file) => (fs.existsSync(file) ? readJson(file).claudeAiOauth?.refreshToken.replace('rt-', '') : '-');
const now = () => {
  const lock = fs.existsSync(path.join(sandbox.dataDir, 'account-switch.lock')) ? 'locked' : 'free';
  const vaults = ['a', 'b'].map((id) => `${id}:${tokenIn(sandbox.vault(id).credentialsFile)}`).join(' ');
  return `[${lock}] live:${tokenIn(sandbox.live.credentialsFile)} ${vaults}`;
};
const note = (what) => trace.push(`${what} ${now()}`);

before(async () => {
  const [list, stop] = [sessionManager.list, sessionManager.stop];
  sessionManager.list = async () => (note('list processes'), list());
  sessionManager.stop = async (s) => (note(`close ${s.map((x) => x.pid)}`), stop(s), void (sessionManager.processes = []));
  opened.push = (request) => (note(`open ${request.session.kind} as ${request.target.id}`), Array.prototype.push.call(opened, request));
  app = await startTestServer({ sessionManager, opened });
});
after(async () => { await app.close(); sandbox.dispose(); });

/** Runs `work` on two accounts and returns what happened: the points above, `claude` runs, events, the end state. */
async function recorded(work, processes = []) {
  sandbox.seed([A, B]);
  fs.writeFileSync(path.join(sandbox.vault('b').dir, '.merged-into-live.json'), '{}');
  Object.assign(sessionManager, { processes, agents: [] });
  trace.length = 0;
  const answers = [];
  for (const res of [await work()].flat()) answers.push(res.body?.code ?? res.status);
  const events = sandbox.db().all('SELECT type FROM audit_events ORDER BY id').map((r) => r.type);
  return { answers, trace: [...trace], claude: sandbox.claudeCalls().map((c) => `${c.args.slice(0, 2).join(' ')} (${c.configDir ? 'vault' : 'live'})`), events, end: now() };
}

test('switch, launch, sign out, remove: the order of what they do is that of the snapshot', async () => {
  const dir = path.join(sandbox.root, 'shop');
  fs.mkdirSync(dir, { recursive: true });
  const body = { deleteDir: true, assertion: { ok: true } };
  matchSnapshot('effect-order', {
    'preview, then switch to b': await recorded(async () => {
      const preview = await app.get('/api/accounts/b/switch-preview');
      return [preview, await app.post('/api/accounts/b/switch', { confirmedPids: preview.body.sessions.map((s) => s.pid) })];
    }, [claudeProcess(4100)]),
    'switch to b, not confirmed': await recorded(() => app.post('/api/accounts/b/switch', { confirmedPids: [] }), [claudeProcess(4100)]),
    'open a folder with the machine\'s account': await recorded(() => app.post('/api/folders/open', { path: dir, mode: 'new' })),
    'open a folder with b, side by side': await recorded(() => app.post('/api/folders/open', { path: dir, mode: 'new', accountId: 'b' })),
    'open a project': await recorded(async () => {
      const { id } = (await app.post('/api/projects', { path: dir })).body;
      return app.post(`/api/projects/${id}/launch`, { mode: 'new', accountId: 'b' });
    }),
    'sign out b': await recorded(() => app.post('/api/accounts/b/logout')),
    'sign out a, the active one': await recorded(() => app.post('/api/accounts/a/logout')),
    'remove b with its folder': await recorded(() => app.post('/api/accounts/b/delete', body)),
    'remove b, keep its folder': await recorded(() => app.post('/api/accounts/b/delete', { ...body, deleteDir: false })),
  });
});
