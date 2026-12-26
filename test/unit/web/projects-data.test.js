// What the Projects page loads (web/projects/projects-data.ts) when a part of it fails: what is not known is never said to be
// "no account", and what was known stays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ProjectsData } from '../../../web/projects/projects-data.ts';
import { createProjectsStore } from '../../../web/projects/projects-store.ts';

const ACTIVE = { id: 'a', email: 'a@x.com', state: 'active' };
const LIMITS = { a: { limits: [{ kind: 'session', percent: 48 }, { kind: 'week', percent: 91 }] } };
const down = async () => { throw new Error('offline'); };

function setup() {
  const store = createProjectsStore();
  const api = { accounts: async () => [ACTIVE], lastKnownLimits: async () => LIMITS };
  return { store, api, load: () => new ProjectsData(api, store).loadAccount(), chip: () => store.state.account };
}

test('B8: the accounts cannot be read: the chip keeps what it said; never read = still loading, not "no account"', async () => {
  const t = setup();
  t.api.accounts = down;
  await t.load();
  assert.equal(t.chip(), undefined);
  t.api.accounts = async () => [ACTIVE];
  await t.load();
  assert.deepEqual(t.chip(), { email: 'a@x.com', session: 48, week: 91 });
  t.api.accounts = down;
  await t.load();
  assert.deepEqual(t.chip(), { email: 'a@x.com', session: 48, week: 91 });
});

test('B8: only the figures cannot be read: the account is still named, with the figures it had', async () => {
  const t = setup();
  t.api.lastKnownLimits = down;
  await t.load();
  assert.deepEqual(t.chip(), { email: 'a@x.com', session: null, week: null });
  t.api.lastKnownLimits = async () => LIMITS;
  await t.load();
  t.api.lastKnownLimits = down;
  await t.load();
  assert.equal(t.chip().week, 91);
  t.api.accounts = async () => [{ id: 'b', email: 'b@x.com', state: 'active' }];
  await t.load();
  assert.deepEqual(t.chip(), { email: 'b@x.com', session: null, week: null }, "never another account's figures");
});

test('~/.claude signed in to nobody: that is known', async () => {
  const t = setup();
  t.api.accounts = async () => [{ ...ACTIVE, state: 'ready' }];
  await t.load();
  assert.equal(t.chip(), null);
});
