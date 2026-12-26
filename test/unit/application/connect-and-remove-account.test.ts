// ConnectAccount (draft -> commit / discard) and RemoveAccount (policy, legacy check, step-up order)
// over in-memory ports.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConnectAccount } from '../../../src/application/accounts/connect-account.ts';
import { RemoveAccount } from '../../../src/application/accounts/remove-account.ts';
import type { SetAside, VaultStorage } from '../../../src/application/ports/claude-configs.ts';
import { DomainError } from '../../../src/domain/shared/domain-error.ts';
import { twoAccounts } from '../../support/account-fakes.ts';
import { FakeLock } from '../../support/switch-fakes.ts';

class MemoryVaults implements VaultStorage {
  readonly dirs = new Set<string>(['/home/.claude-a', '/home/.claude-b']);
  exists(dir: string) {
    return this.dirs.has(dir);
  }
  create(dir: string) {
    this.dirs.add(dir);
  }
  delete(dir: string) {
    this.dirs.delete(dir);
  }
  markOnboarded() {}
  /** A folder a program works in cannot be renamed. */
  readonly busy = new Set<string>();
  setAside(dir: string) {
    if (!this.dirs.has(dir)) return null;
    if (this.busy.has(dir)) throw new DomainError('VAULT_IN_USE', { dir });
    this.dirs.delete(dir);
    this.dirs.add(`${dir}.removing`);
    return `${dir}.removing`;
  }
  interrupted() {
    return [...this.dirs].filter((d) => d.endsWith('.removing')).map((aside) => ({ dir: aside.slice(0, -'.removing'.length), aside }));
  }
  putBack({ dir, aside }: SetAside) {
    this.dirs.delete(aside);
    this.dirs.add(dir);
  }
}

function setup() {
  const t = twoAccounts();
  const vaults = new MemoryVaults();
  const trace: string[] = [];
  const logins = {
    cancel: (id: string) => void trace.push(`cancel ${id}`),
    start: () => ({ status: 'waiting' as const }),
    submitCode: () => ({ status: 'waiting' as const }),
    status: () => ({ status: 'idle' as const }),
  };
  const connect = new ConnectAccount({ ...t, vaults, logins });
  let unmerged = false;
  let inUse = false;
  let stepUpFails = false;
  const lock = new FakeLock();
  const remove = new RemoveAccount({
    ...t,
    lock,
    vaults,
    logins,
    cli: {
      logout: async (target) => {
        trace.push(`logout ${target.envConfigDir} (lock: ${lock.held?.purpose ?? 'free'})`);
        throw new Error('network down'); // best effort: must not stop the removal
      },
    },
    legacy: { hasUnmergedData: () => unmerged },
    running: {
      assertIdle: async () => {
        control.assertIdle();
        if (inUse) throw new DomainError('ACCOUNT_IN_USE', { count: 1 });
      },
    },
    stepUp: {
      verify: async (_assertion, purpose) => {
        trace.push(`step-up ${purpose}`);
        if (stepUpFails) throw new DomainError('STEP_UP_REQUIRED');
      },
    },
  });
  const control = {
    assertIdle: () => {},
    inUse: (v: boolean) => (inUse = v),
    unmerged: (v: boolean) => (unmerged = v),
    stepUpFails: (v: boolean) => (stepUpFails = v),
  };
  return { ...t, vaults, trace, lock, connect, remove, control };
}

test('startDraft: next free acc-N whose folder does not exist yet, vault created', () => {
  const t = setup();
  t.vaults.create('/home/.claude-acc-1'); // an old folder: never reused
  const draft = t.connect.startDraft();
  assert.equal(draft.id, 'acc-2');
  assert.equal(t.vaults.exists('/home/.claude-acc-2'), true);
  assert.equal(t.reader.entry('acc-2').state, 'draft');
  assert.equal(t.connect.startDraft().id, 'acc-3');
});

test('commit: only a logged-in draft of a Claude account not in the dashboard yet', () => {
  const t = setup();
  const { id } = t.connect.startDraft();
  assert.throws(() => t.connect.commit(id), { code: 'DRAFT_NOT_CONNECTED' });
  t.configs.logIn(`/home/.claude-${id}`, 'u-b');
  assert.throws(() => t.connect.commit(id), { code: 'DUPLICATE_ACCOUNT', params: { email: 'u-b@x.com' } });
  t.configs.logIn(`/home/.claude-${id}`, 'u-c');
  const view = t.connect.commit(id);
  assert.deepEqual([view.state, view.email, t.accounts.findById(id)?.profile?.accountUuid], ['ready', 'u-c@x.com', 'u-c']);
  assert.deepEqual(t.events.events, [{ type: 'AccountConnected', accountId: id }]);
  assert.throws(() => t.connect.commit(id), { code: 'ACCOUNT_ALREADY_SAVED' });
});

test('discard: stops the login, forgets the draft, deletes only its vault; never a saved account', () => {
  const t = setup();
  const one = t.connect.startDraft().id;
  const two = t.connect.startDraft().id;
  t.connect.discard(one);
  assert.deepEqual([t.accounts.findById(one), t.vaults.exists(`/home/.claude-${one}`), t.trace], [null, false, [`cancel ${one}`]]);
  assert.throws(() => t.connect.discard('b'), { code: 'NOT_A_DRAFT' });
  t.connect.discardAll();
  assert.deepEqual(
    t.accounts.findAll().map((a) => a.id),
    ['a', 'b'],
  );
  assert.equal(t.vaults.exists(`/home/.claude-${two}`), false);
  assert.equal(t.vaults.exists('/home/.claude-b'), true);
});

test('remove: never the active account; asks Windows Hello for "delete:<id>" before changing anything', async () => {
  const t = setup();
  await assert.rejects(t.remove.execute('a', { deleteDir: false, assertion: {} }), { code: 'ACTIVE_ACCOUNT_CANNOT_BE_REMOVED' });
  t.control.stepUpFails(true);
  await assert.rejects(t.remove.execute('b', { deleteDir: true, assertion: {} }), { code: 'STEP_UP_REQUIRED' });
  assert.deepEqual(t.trace, ['step-up delete:b']);
  assert.deepEqual([t.accounts.findById('b')?.id, t.vaults.exists('/home/.claude-b'), t.events.events], ['b', true, []]);
});

test('remove without deleteDir keeps the vault; with it, logs out (best effort) and deletes it', async () => {
  const t = setup();
  t.activations.record('b', { at: 'x', model: 'm', reply: 'r' });
  assert.deepEqual(await t.remove.execute('b', { deleteDir: true, assertion: {} }), { ok: true, deletedDir: true });
  assert.deepEqual(t.trace, ['step-up delete:b', 'cancel b', 'logout /home/.claude-b.removing (lock: free)']);
  assert.deepEqual([t.accounts.findById('b'), t.activations.get('b'), t.vaults.exists('/home/.claude-b')], [null, null, false]);
  assert.deepEqual(t.events.events, [{ type: 'AccountRemoved', accountId: 'b', deletedVault: true }]);

  const keep = setup();
  keep.configs.logOut('/home/.claude-b'); // disconnected accounts may be removed too
  await keep.remove.execute('b', { deleteDir: false, assertion: {} });
  assert.deepEqual([keep.trace, keep.vaults.exists('/home/.claude-b')], [['step-up delete:b', 'cancel b'], true]);
});

test('deleting a vault with unmerged pre-vault data is refused before Windows Hello is asked', async () => {
  const t = setup();
  t.control.unmerged(true);
  await assert.rejects(t.remove.execute('b', { deleteDir: true, assertion: {} }), {
    code: 'LEGACY_DATA_NOT_MERGED',
    params: { vaultDir: '/home/.claude-b' },
  });
  assert.deepEqual(t.trace, []);
  await t.remove.execute('b', { deleteDir: false, assertion: {} }); // keeping the folder loses nothing
  assert.equal(t.vaults.exists('/home/.claude-b'), true);
});

test('remove: an account with a terminal of its own running is refused before Windows Hello, nothing changes (plans/16)', async () => {
  const t = setup();
  t.control.inUse(true);
  await assert.rejects(t.remove.execute('b', { deleteDir: true, assertion: { ok: true } }), { code: 'ACCOUNT_IN_USE' });
  assert.deepEqual(t.trace, []);
  assert.ok(t.accounts.findById('b'));
});

test('T5: while a switch holds the lock nothing is removed; the state is read again after Windows Hello', async () => {
  const t = setup();
  t.lock.held = { pid: 9, purpose: 'switch to b' };
  await assert.rejects(t.remove.execute('b', { deleteDir: true, assertion: {} }), { code: 'SWITCH_ALREADY_RUNNING' });
  assert.deepEqual([t.accounts.findById('b')?.id, t.vaults.exists('/home/.claude-b')], ['b', true]);

  const became = setup();
  const acquire = became.lock.acquire.bind(became.lock);
  became.lock.acquire = (purpose) => {
    became.configs.logIn('/home/.claude', 'u-b'); // a switch to b ended while the owner typed the PIN
    return acquire(purpose);
  };
  await assert.rejects(became.remove.execute('b', { deleteDir: true, assertion: {} }), { code: 'ACTIVE_ACCOUNT_CANNOT_BE_REMOVED' });
  assert.deepEqual([became.accounts.findById('b')?.id, became.vaults.exists('/home/.claude-b'), became.lock.held], ['b', true, null]);
});

test('T6: a folder in use: the account stays, nothing is signed out, no event; a cut-off removal is undone or finished', async () => {
  const t = setup();
  t.vaults.busy.add('/home/.claude-b');
  await assert.rejects(t.remove.execute('b', { deleteDir: true, assertion: {} }), { code: 'VAULT_IN_USE' });
  assert.deepEqual([t.accounts.findById('b')?.id, t.vaults.exists('/home/.claude-b'), t.events.events, t.lock.held], ['b', true, [], null]);
  assert.deepEqual(t.trace, ['step-up delete:b', 'cancel b']);

  const cut = setup();
  cut.vaults.setAside('/home/.claude-b');
  cut.vaults.create('/home/.claude-gone.removing');
  cut.lock.held = { pid: 9, purpose: 'remove b' };
  cut.remove.recoverInterrupted();
  assert.equal(cut.vaults.exists('/home/.claude-b'), false, 'alive in another process: left alone');
  cut.lock.held = null;
  cut.remove.recoverInterrupted();
  assert.deepEqual([cut.vaults.exists('/home/.claude-b'), cut.vaults.interrupted()], [true, []]);
  assert.equal(cut.vaults.exists('/home/.claude-gone'), false, 'the vault of an account that is gone does not come back');
});

test('R2: the account cannot be taken off the list (app.db busy, disk full): its folder is put back, nothing is signed out', async () => {
  const t = setup();
  t.accounts.remove = () => {
    throw new Error('database is locked');
  };
  await assert.rejects(t.remove.execute('b', { deleteDir: true, assertion: {} }), /database is locked/);
  assert.deepEqual([t.vaults.exists('/home/.claude-b'), t.vaults.interrupted(), t.lock.held], [true, [], null]);
  assert.deepEqual(t.trace, ['step-up delete:b', 'cancel b']);
});

test('R3: a terminal opened with the account while Windows Hello was on screen: refused, checked again under the lock', async () => {
  const t = setup();
  const asked: string[] = [];
  t.control.assertIdle = () => {
    asked.push(t.lock.held ? 'locked' : 'free');
    if (asked.length === 2) throw new DomainError('ACCOUNT_IN_USE', { count: 1 });
  };
  await assert.rejects(t.remove.execute('b', { deleteDir: true, assertion: {} }), { code: 'ACCOUNT_IN_USE' });
  assert.deepEqual(
    [asked, t.accounts.findById('b')?.id, t.vaults.exists('/home/.claude-b'), t.lock.held],
    [['free', 'locked'], 'b', true, null],
  );
});
