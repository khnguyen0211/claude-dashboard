// ConnectAccount (draft -> commit / discard) and RemoveAccount (policy, legacy check, step-up order)
// over in-memory ports.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConnectAccount } from '../../../src/application/accounts/connect-account.ts';
import { RemoveAccount } from '../../../src/application/accounts/remove-account.ts';
import type { VaultStorage } from '../../../src/application/ports/claude-configs.ts';
import { DomainError } from '../../../src/domain/shared/domain-error.ts';
import { twoAccounts } from '../../support/account-fakes.ts';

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
  const remove = new RemoveAccount({
    ...t,
    vaults,
    logins,
    cli: {
      logout: async (target) => {
        trace.push(`logout ${target.envConfigDir}`);
        throw new Error('network down'); // best effort: must not stop the removal
      },
    },
    legacy: { hasUnmergedData: () => unmerged },
    running: {
      assertIdle: async () => {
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
    inUse: (v: boolean) => (inUse = v),
    unmerged: (v: boolean) => (unmerged = v),
    stepUpFails: (v: boolean) => (stepUpFails = v),
  };
  return { ...t, vaults, trace, connect, remove, control };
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
  assert.deepEqual(t.trace, ['step-up delete:b', 'cancel b', 'logout /home/.claude-b']);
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
