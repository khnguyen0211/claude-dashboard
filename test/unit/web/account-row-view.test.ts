// The dashboard's account row decisions come from the API's state + allowedActions only (plan 02 §3.3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allowedActions } from '../../../src/domain/account/account-policy.ts';
import type { AccountState } from '../../../src/domain/account/account-state.ts';
import type { AccountView } from '../../../src/application/accounts/account-reader.ts';
import { activationLabel, countdownLabel, formatTokens, planLabel, resetLabel } from '../../../web/shared/account-format.ts';
import { activeSummary, badgeOf, profileRows, stateText, subtitle } from '../../../web/dashboard/account-row-view.ts';
import { ActionRegistry, type AccountCommandId } from '../../../web/dashboard/action-registry.ts';
import { sessionRows } from '../../../web/dashboard/session-list-view.ts';

function view(state: AccountState, over: Partial<AccountView> = {}): AccountView {
  return {
    id: 'acc-1',
    state,
    allowedActions: allowedActions(state),
    isActive: state === 'active',
    configDir: 'C:\\h\\.claude-acc-1',
    vaultDir: 'C:\\h\\.claude-acc-1',
    configDirExists: true,
    loggedIn: state === 'active' || state === 'ready',
    connected: state === 'active' || state === 'ready',
    identityMismatch: state === 'mismatch',
    everConnected: true,
    accountUuid: 'u-1',
    email: 'a@b.c',
    displayName: 'Pham Nguyen',
    organizationName: "a@b.c's Organization",
    subscriptionType: 'pro',
    rateLimitTier: null,
    lastActivation: null,
    ...over,
  };
}

/** The real dashboard commands' policy actions, without their API calls. */
function registry(): ActionRegistry {
  const noop = async () => {};
  return new ActionRegistry()
    .register('switch', { requires: 'switch', run: noop })
    .register('activate', { requires: 'startUsageWindow', run: noop })
    .register('delete', { requires: 'remove', run: noop })
    .register('logout', { requires: 'logout', run: noop })
    .register('run', { requires: 'openTerminal', run: noop })
    .register('continue', { requires: 'continueSession', run: noop })
    .register('login-web', { requires: 'login', run: noop })
    .register('login-terminal', { requires: 'login', run: noop });
}

const buttons = (a: AccountView): AccountCommandId[] =>
  (['switch', 'activate', 'delete', 'logout', 'run', 'continue', 'login-web', 'login-terminal'] as const).filter((id) =>
    registry().isAvailable(id, a),
  );

test('buttons follow allowedActions: same set the old page derived from connected/isActive', () => {
  assert.deepEqual(buttons(view('active')), ['logout', 'run', 'continue']);
  assert.deepEqual(buttons(view('ready')), ['switch', 'activate', 'delete', 'logout']);
  assert.deepEqual(buttons(view('disconnected')), ['delete', 'login-web', 'login-terminal']);
  assert.deepEqual(buttons(view('mismatch')), ['delete', 'login-web', 'login-terminal']);
});

test('a vault holding another Claude account shows "Sai account", never as ready', () => {
  assert.equal(badgeOf(view('mismatch')).text, 'Sai account');
  assert.equal(badgeOf(view('active')).text, '● ĐANG DÙNG');
  assert.equal(badgeOf(view('disconnected')).text, 'Mất kết nối');
  assert.deepEqual([stateText(view('ready')), stateText(view('mismatch'))], ['Đang kết nối', 'Sai account']);
});

test('an unknown command is an error, not a silent terminal; a command registers once', async () => {
  assert.throws(() => registry().run('nope' as AccountCommandId, view('ready')), /unknown account command/);
  assert.throws(() => registry().register('switch', { requires: 'switch', run: async () => {} }), /twice/);
});

test('profile rows and the summary line', () => {
  assert.deepEqual(
    profileRows(view('active')).map(([k]) => k),
    ['Tên', 'Email', 'Gói', 'Tổ chức', 'Token'],
  );
  assert.equal(subtitle(view('ready')), 'a@b.c', 'personal org ("<email>\'s Organization") left out');
  assert.equal(subtitle(view('ready', { organizationName: 'Hiptech' })), 'a@b.c · Hiptech');
  assert.equal(activeSummary([view('ready'), view('active', { id: 'x' })]).active?.id, 'x');
});

test('formats: plan, activation time, reset time, tokens', () => {
  assert.equal(planLabel({ subscriptionType: 'pro' }), 'PRO');
  assert.equal(planLabel({ subscriptionType: 'max', rateLimitTier: 'default_claude_max_20x' }), 'MAX 20x');
  assert.equal(planLabel({ subscriptionType: null }), '');
  assert.equal(activationLabel(null), '');
  assert.match(activationLabel({ at: new Date().toISOString() }), /^\d{2}:\d{2} hôm nay$/);
  assert.match(activationLabel({ at: '2026-01-05T02:03:00Z' }), /^\d{2}:\d{2} · \d{2}\/01$/);
  const now = new Date('2026-10-06T02:00:00');
  assert.equal(resetLabel('2026-10-07T08:59:00', now), '08:59 mai');
  assert.deepEqual([formatTokens(950), formatTokens(1234), formatTokens(3_400_000), formatTokens(1.5e9)], ['950', '1.2K', '3.4M', '1.50B']);
});

test('switch popup: readable kind, session name, folder; the session the dashboard runs in is flagged', () => {
  const s = {
    pid: 1,
    kind: 'interactive',
    name: 'proj-1',
    sessionId: null,
    cwd: 'C:\\work',
    status: null,
    isAncestor: false,
    commandLine: 'claude',
  };
  assert.deepEqual(
    sessionRows([
      s,
      { ...s, pid: 2, kind: 'chrome-bridge', name: null, cwd: null, commandLine: 'claude --chrome-native-host', isAncestor: true },
    ]),
    [
      { title: 'Session · proj-1', where: 'C:\\work', isAncestor: false },
      { title: 'Cầu nối Claude in Chrome', where: 'claude --chrome-native-host', isAncestor: true },
    ],
  );
});

test('countdown to a reset Claude reported: clock under a day, days beyond, nothing once reached', () => {
  const now = new Date('2026-10-10T10:00:00Z');
  assert.equal(countdownLabel('2026-10-10T13:11:59Z', now), '03:11:59');
  assert.equal(countdownLabel('2026-10-14T07:59:59Z', now), '3 ngày 21:59:59');
  assert.equal(countdownLabel('2026-10-10T09:59:00Z', now), '');
  assert.equal(countdownLabel(null, now), '');
});
