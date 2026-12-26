// Rule 1 by machine (plan 19 A2): every route that changes something says what it touches, and one that touches tokens or opens
// Claude Code is refused while an account switch holds the machine lock. A new route without an entry here is red.
//   token     writes / deletes a token or a token folder, or runs a `claude` that may refresh one
//   terminal  opens a window with Claude Code
//   plain     neither: why
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox } from '../support/sandbox.js';
import { apiRoutes } from '../support/api-routes.js';
import { quietly, whileLocked } from '../support/faults.js';

const sandbox = new Sandbox().activate();
const { startTestServer } = await import('../support/test-server.js');
let app;
before(async () => { app = await startTestServer(); });
after(async () => { await app.close(); sandbox.dispose(); });

const PLAIN = {
  'POST /api/accounts': 'makes the empty folder of a new draft: a switch never looks at drafts',
  'POST /api/accounts/:id/commit': 'only app.db',
  'POST /api/accounts/:id/discard': 'only the folder of its own draft',
  'POST /api/accounts/:id/login/code': 'passes a code to a login that was allowed to start',
  'POST /api/accounts/:id/login/cancel': 'stops that login',
  'POST /api/auth/login/options': 'passkey', 'POST /api/auth/login/verify': 'passkey', 'POST /api/auth/logout': 'the page\'s own session',
  'POST /api/auth/register/options': 'passkey', 'POST /api/auth/register/verify': 'passkey', 'POST /api/auth/step-up/options': 'passkey',
  'POST /api/projects': 'only app.db', 'POST /api/projects/:id/update': 'only app.db', 'POST /api/projects/:id/remove': 'only app.db',
  'POST /api/projects/:id/conversations/:sid/mark': 'only app.db',
  'POST /api/projects/:id/open': 'opens VS Code or Explorer, not Claude Code',
  'POST /api/projects/inspect': 'looks at a folder', 'POST /api/projects/pick-folder': 'the folder dialog',
  'POST /api/settings': 'only app.db',
  'POST /api/memory-shares/status': 'looks at a folder',
  'POST /api/memory-shares/enable': 'the settings of a project', 'POST /api/memory-shares/disable': 'the settings of a project',
};
/** The account each one is asked for ("b" waits in its vault, "out" has no token) and a body it would accept. */
const GUARDED = {
  'POST /api/accounts/:id/switch': ['token', 'b', { confirmedPids: [] }],
  'POST /api/accounts/:id/delete': ['token', 'b', { deleteDir: true, assertion: { ok: true } }],
  'POST /api/accounts/:id/logout': ['token', 'b', {}],
  'POST /api/accounts/:id/activate': ['token', 'b', {}],
  'POST /api/accounts/:id/login': ['token', 'out', {}],
  'POST /api/accounts/:id/login/terminal': ['terminal', 'out', {}],
  'POST /api/projects/:id/launch': ['terminal', null, { mode: 'new' }],
  'POST /api/folders/open': ['terminal', null, null],
};

test('every route that changes something says what it touches', () => {
  const writes = apiRoutes().filter((r) => r.startsWith('POST'));
  const known = new Set([...Object.keys(PLAIN), ...Object.keys(GUARDED)]);
  assert.deepEqual(writes.filter((r) => !known.has(r)), [], 'add the new route to PLAIN (with the reason) or GUARDED');
  assert.deepEqual([...known].filter((r) => !writes.includes(r)), [], 'gone from the app: take it out here');
});

test('while a switch holds the lock: every token / terminal route is refused, and nothing was touched or opened', async () => {
  const work = path.join(sandbox.root, 'shop');
  fs.mkdirSync(work, { recursive: true });
  const wrong = [];
  for (const [route, [kind, account, body]] of Object.entries(GUARDED)) {
    sandbox.seed([
      { id: 'a', uuid: 'ua', email: 'a@example.com', active: true },
      { id: 'b', uuid: 'ub', email: 'b@example.com' },
      { id: 'out', uuid: 'uc', email: 'c@example.com', loggedIn: false },
    ]);
    const { id } = (await app.post('/api/projects', { path: work })).body;
    const url = route.replace('POST ', '').replace(':id', account ?? id);
    const [windows, tokens] = [() => app.opened.length + app.terminals.length, () => ['a', 'b'].map((x) => fs.existsSync(sandbox.vault(x).credentialsFile)).concat(fs.existsSync(sandbox.live.credentialsFile))];
    const before = [windows(), tokens(), sandbox.savedAccounts().length];
    const res = await quietly(() => whileLocked(sandbox.dataDir, () => app.post(url, body ?? { path: work, mode: 'new' })));
    const after = [windows(), tokens(), sandbox.savedAccounts().length];
    if (res.status !== 423 || JSON.stringify(before) !== JSON.stringify(after)) wrong.push(`${kind} ${route}: ${res.status} ${res.body?.code ?? ''}`);
  }
  assert.deepEqual(wrong, []);
});

test('the figures of an account are not read while a switch runs: the answer says so', async () => {
  sandbox.seed([{ id: 'a', uuid: 'ua', email: 'a@example.com', active: true }]);
  const res = await whileLocked(sandbox.dataDir, () => app.get('/api/accounts/a/limits?fresh=1'));
  assert.deepEqual([res.status, res.body.code, sandbox.claudeCalls().length], [200, 'SWITCH_IN_PROGRESS', 0]);
});
