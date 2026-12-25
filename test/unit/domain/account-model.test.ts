import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Account, sameProfile, type ProfileSnapshot } from '../../../src/domain/account/account.ts';
import { deriveAccountState, type AccountState } from '../../../src/domain/account/account-state.ts';
import { allowedActions, assertAllowed, isAllowed, type AccountAction } from '../../../src/domain/account/account-policy.ts';
import { formatError } from '../../../src/i18n/format-error.ts';

const profile = (uuid: string): ProfileSnapshot => ({
  accountUuid: uuid,
  email: `${uuid}@x.com`,
  displayName: null,
  organizationName: null,
  subscriptionType: 'pro',
  rateLimitTier: null,
});
const saved = (uuid: string | null) => new Account({ id: 'b', vaultDir: 'C:\\h\\.claude-b', profile: uuid ? profile(uuid) : null });
const LOGGED_OUT = { loggedIn: false, profileUuid: null };
const vaultOf = (uuid: string) => ({ loggedIn: true, profileUuid: uuid });

test('account: validated id, immutable updates, label falls back to the id', () => {
  assert.throws(() => new Account({ id: '../x', vaultDir: 'd' }), /invalid account id/);
  const draft = new Account({ id: 'acc-1', vaultDir: 'd', draft: true });
  assert.equal(draft.label, 'acc-1');
  const withProfile = draft.withProfile(profile('u1'));
  assert.equal(draft.profile, null, 'original unchanged');
  const committed = withProfile.committed('2026-10-18T10:00:00.000Z');
  assert.deepEqual([committed.draft, committed.accountUuid, committed.label], [false, 'u1', 'u1@x.com']);
  assert.equal(draft.createdAt, null, 'a draft is not saved yet');
  assert.equal(committed.createdAt, '2026-10-18T10:00:00.000Z');
  assert.equal(committed.withProfile(profile('u1')).createdAt, '2026-10-18T10:00:00.000Z', 'kept on profile refresh');
  assert.equal(sameProfile(profile('u1'), profile('u1')), true);
  assert.equal(sameProfile(profile('u1'), { ...profile('u1'), displayName: 'New' }), false);
  assert.equal(sameProfile(null, null), true);
});

test('state is derived: draft, active (its uuid is live), ready, disconnected, mismatch', () => {
  const cases: Array<[Account, string | null, { loggedIn: boolean; profileUuid: string | null }, AccountState]> = [
    [new Account({ id: 'd', vaultDir: 'v', draft: true }), null, vaultOf('x'), 'draft'],
    [saved('u-b'), 'u-b', LOGGED_OUT, 'active'],
    [saved('u-b'), 'u-a', vaultOf('u-b'), 'ready'],
    [saved('u-b'), 'u-a', LOGGED_OUT, 'disconnected'],
    [saved('u-b'), null, { loggedIn: true, profileUuid: null }, 'disconnected'],
    [saved('u-b'), 'u-a', vaultOf('u-z'), 'mismatch'],
    [saved(null), null, vaultOf('u-q'), 'ready'],
  ];
  for (const [account, live, facts, expected] of cases) assert.equal(deriveAccountState(account, live, facts), expected, expected);
});

test('policy mirrors the dashboard: what each state may do', () => {
  assert.deepEqual(allowedActions('active'), ['readLimits', 'readTokenUsage', 'openTerminal', 'continueSession', 'openProject', 'logout']);
  assert.deepEqual(allowedActions('ready'), ['switch', 'startUsageWindow', 'readLimits', 'openProject', 'logout', 'remove']);
  assert.deepEqual(allowedActions('disconnected'), ['login', 'remove']);
  assert.deepEqual(allowedActions('mismatch'), ['login', 'remove']);
  assert.deepEqual(allowedActions('draft'), ['login', 'commit', 'discard']);
  assert.equal(isAllowed('active', 'remove'), false, 'the token of the machine is never removed');
});

test('refusals are the specific domain errors the UI already explains', () => {
  const refusal = (state: AccountState, action: AccountAction) => {
    try {
      assertAllowed(state, action);
      return null;
    } catch (err) {
      return (err as { code: string }).code;
    }
  };
  assert.equal(refusal('active', 'remove'), 'ACTIVE_ACCOUNT_CANNOT_BE_REMOVED');
  assert.equal(refusal('active', 'login'), 'ACTIVE_ACCOUNT_LOGIN');
  assert.equal(refusal('ready', 'commit'), 'ACCOUNT_ALREADY_SAVED');
  assert.equal(refusal('draft', 'remove'), 'ACTION_NOT_ALLOWED');
  assert.equal(refusal('ready', 'readTokenUsage'), 'USAGE_ONLY_FOR_ACTIVE');
  assert.equal(refusal('ready', 'openTerminal'), 'TERMINAL_ONLY_FOR_ACTIVE');
  assert.equal(refusal('disconnected', 'startUsageWindow'), 'ACCOUNT_NOT_CONNECTED');
  assert.equal(refusal('ready', 'switch'), null);
  // A project opens with the machine's account, or another connected one side by side (plans/16)
  assert.deepEqual([refusal('active', 'openProject'), refusal('ready', 'openProject')], [null, null]);
  for (const state of ['draft', 'disconnected', 'mismatch'] as const) assert.equal(refusal(state, 'openProject'), 'ACCOUNT_NOT_CONNECTED');
  try {
    assertAllowed('draft', 'remove');
  } catch (err) {
    assert.equal(formatError(err, 'vi'), 'Không thể xoá khi account còn là nháp.');
  }
});
