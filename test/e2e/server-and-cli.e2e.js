// A day with the dashboard and the CLI open at the same time, both as real processes on one sandboxed machine: what one does the
// other sees at once, two switches at the same moment never mix, and a server that was killed comes back to a whole machine.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { checkWhole, machine } from '../support/real-processes.js';

const A = { id: 'a', uuid: 'uuid-a', email: 'pnk.a@x.com', active: true };
const B = { id: 'b', uuid: 'uuid-b', email: 'pnk.b@x.com' };
const C = { id: 'c', uuid: 'uuid-c', email: 'pnk.c@x.com' };
const ALL = [A.uuid, B.uuid, C.uuid];
let m, server;

before(async () => {
  m = machine([A, B, C], { running: [] });
  server = await m.server();
});
after(async () => {
  await server?.kill();
  m?.dispose();
});
const active = async () => (await server.get('/api/accounts')).body.find((a) => a.state === 'active')?.id;

test('the CLI switches, the dashboard shows it at once; the dashboard switches, the CLI says so', async () => {
  assert.equal(await active(), 'a');
  assert.equal((await m.cli(['switch', 'pnk.b', '--yes'])).code, 0);
  assert.equal(await active(), 'b');
  assert.deepEqual((await server.post('/api/accounts/c/switch', { confirmedPids: [] })).body, { changed: true, from: 'b', to: 'c', stopped: 0 });
  assert.match((await m.cli(['list'])).out, /pnk\.c@x\.com[^\n]*(active|in use)/i);
  assert.equal(checkWhole(m.sandbox, ALL, 'after both'), C.uuid);
});

test('switches from both sides at the same moment: one after the other or refused, the tokens never mix', { timeout: 120_000 }, async () => {
  const codes = new Set();
  for (let round = 0; round < 4; round++) {
    const [first, second] = round % 2 ? ['a', 'b'] : ['b', 'a'];
    const [cli, ...web] = await Promise.all([
      m.cli(['switch', `pnk.${first}`, '--yes']),
      ...[second, 'c', first].map((id) => server.post(`/api/accounts/${id}/switch`, { confirmedPids: [] })),
    ]);
    for (const r of web) codes.add(r.status === 200 ? 200 : `${r.status} ${r.body.code}`);
    assert.ok([0, 1].includes(cli.code), cli.out);
    if (cli.code === 1) assert.match(cli.out, /switch/i, 'refused with a reason');
    checkWhole(m.sandbox, ALL, `round ${round}`);
  }
  assert.ok(codes.has(200));
  assert.deepEqual([...codes].filter((c) => ![200, '423 SWITCH_ALREADY_RUNNING'].includes(c)), []);
});

test('the server is killed and started again: the account in use and the projects are as they were, no token in the console', async () => {
  const dir = path.join(m.sandbox.home, 'work', 'shop');
  fs.mkdirSync(dir, { recursive: true });
  const { id } = (await server.post('/api/projects', { path: dir, name: 'Shop' })).body;
  const [was, projects] = [await active(), (await server.get('/api/projects')).body.length];
  await server.kill();
  server = await m.server();
  assert.deepEqual([await active(), (await server.get('/api/projects')).body.length], [was, projects]);
  assert.equal((await server.get(`/api/projects/${id}/conversations`)).status, 200);
  assert.doesNotMatch(server.output(), /rt-uuid|at-uuid/, 'no token in the console');
  checkWhole(m.sandbox, ALL, 'after the restart');
});

test('the lock left by a killed process with a pid that is used again: the next switch goes through', async () => {
  const lock = path.join(m.sandbox.dataDir, 'account-switch.lock');
  fs.writeFileSync(lock, JSON.stringify({ pid: process.pid, purpose: 'switch to b', acquiredAt: '2020-01-01T00:00:00.000Z', bootAt: 1, token: 'dead' }));
  const target = (await active()) === 'a' ? 'b' : 'a';
  assert.equal((await server.post(`/api/accounts/${target}/switch`, { confirmedPids: [] })).status, 200);
  assert.equal(fs.existsSync(lock), false);
});
