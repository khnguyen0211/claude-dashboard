// SwitchAccount orchestration (plan 02 §3.6) over in-memory ports: order of the steps, lock,
// confirmed sessions, legacy merge after the stop, journal and events. The real file moves are
// covered by token-move.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SwitchAccount } from '../../../src/application/accounts/switch/switch-account.ts';
import type { ClaudeSession } from '../../../src/application/ports/claude-session-manager.ts';
import { DomainError } from '../../../src/domain/shared/domain-error.ts';
import { account, LIVE_DIR, twoAccounts } from '../../support/account-fakes.ts';
import { FakeLock, FakeSessions, FakeTokenVault, MemoryJournal, session } from '../../support/switch-fakes.ts';

function setup({ running = [session(11), session(12)], compatible = true } = {}) {
  const t = twoAccounts();
  const trace: string[] = [];
  const vault = new FakeTokenVault(t.configs);
  const journal = new MemoryJournal();
  const lock = new FakeLock();
  const sessions = new FakeSessions(running, trace);
  const useCase = new SwitchAccount({
    reader: t.reader,
    configs: t.configs,
    vault,
    journal,
    lock,
    sessions,
    legacy: {
      mergePending: (vaults) => {
        trace.push(`merge ${vaults.map((v) => v.accountId).join(',')} (running: ${sessions.running.length})`);
        return [];
      },
    },
    assertTokensMovable: () => {
      if (!compatible) throw new DomainError('SWITCH_BLOCKED_INCOMPATIBLE', { check: 'credentials-in-keychain', subject: 'x' });
    },
    events: t.events,
    newId: () => 'op-1',
    now: () => new Date('2026-10-10T00:00:00Z'),
  });
  const pids = (list: readonly ClaudeSession[]) => list.map((s) => s.pid);
  return { ...t, trace, vault, journal, lock, sessions, useCase, pids };
}

test('switch a -> b: stops the confirmed sessions, merges after the stop, moves tokens, one event', async () => {
  const t = setup();
  const preview = await t.useCase.preview('b');
  assert.deepEqual([preview.alreadyActive, t.pids(preview.sessions)], [false, [11, 12]]);

  const result = await t.useCase.execute('b', { confirmedPids: t.pids(preview.sessions) });
  assert.deepEqual(result, { changed: true, from: 'a', to: 'b', stopped: 2 });
  assert.deepEqual(t.trace, ['stop 11,12', 'merge a,b (running: 0)']);
  assert.deepEqual([t.configs.who(LIVE_DIR), t.configs.who('/home/.claude-a'), t.configs.who('/home/.claude-b')], ['u-b', 'u-a', null]);
  assert.deepEqual(t.events.events, [{ type: 'AccountSwitched', from: 'a', to: 'b', stoppedSessions: 2 }]);
  assert.deepEqual([t.journal.pending(), t.journal.completed, t.lock.held], [[], ['op-1'], null]);
  assert.equal(t.reader.entry('b').state, 'active');
  assert.equal(t.reader.entry('a').state, 'ready');
});

test('the active account: immediate no-op (no lock, no session closed, no event)', async () => {
  const t = setup();
  assert.deepEqual(await t.useCase.preview('a'), { targetId: 'a', alreadyActive: true, sessions: [] });
  assert.deepEqual(await t.useCase.execute('a', { confirmedPids: [] }), { changed: false, from: 'a', to: 'a', stopped: 0 });
  assert.deepEqual([t.trace, t.events.events, t.sessions.running.length], [[], [], 2]);
});

test('a session that appeared after the preview aborts before anything is stopped or moved', async () => {
  const t = setup();
  await assert.rejects(t.useCase.execute('b', { confirmedPids: [11] }), (err: DomainError) => {
    assert.equal(err.code, 'SESSIONS_CHANGED');
    assert.deepEqual(t.pids(err.details?.sessions as ClaudeSession[]), [11, 12], 'the new list is returned for a new confirmation');
    return true;
  });
  assert.deepEqual([t.trace, t.configs.who(LIVE_DIR), t.lock.held], [[], 'u-a', null]);
});

test('a confirmed session that ended since the preview does not abort the switch', async () => {
  const t = setup();
  assert.equal((await t.useCase.execute('b', { confirmedPids: [11, 12, 77] })).stopped, 2);
});

test('T2: Claude Code that starts while the others are being closed: no token moves, the owner is asked again', async () => {
  const t = setup();
  t.sessions.appears = [session(13)];
  await assert.rejects(t.useCase.execute('b', { confirmedPids: [11, 12] }), (err: DomainError) => {
    assert.deepEqual([err.code, t.pids(err.details?.sessions as ClaudeSession[])], ['SESSIONS_CHANGED', [13]]);
    return true;
  });
  assert.deepEqual([t.trace, t.configs.who(LIVE_DIR), t.journal.pending(), t.lock.held], [['stop 11,12'], 'u-a', [], null]);

  const bridge = setup();
  bridge.sessions.appears = [{ ...session(14), kind: 'chrome-bridge' }]; // Chrome starts it again by itself
  assert.equal((await bridge.useCase.execute('b', { confirmedPids: [11, 12] })).changed, true);
});

test('T1: a program that is not recognised is closed or kept as the owner said; unanswered or a real session is never kept', async () => {
  const stranger = { ...session(20), recognised: false };
  const run = async (choice: { confirmedPids: number[]; keptPids?: number[] }) => {
    const t = setup({ running: [session(11), stranger] });
    const outcome = await t.useCase.execute('b', choice).then(
      (r) => r.stopped,
      (e: DomainError) => e.code,
    );
    return [outcome, t.trace.filter((l) => l.startsWith('stop'))];
  };
  assert.deepEqual(await run({ confirmedPids: [11] }), ['SESSIONS_CHANGED', []]);
  assert.deepEqual(await run({ confirmedPids: [11], keptPids: [20] }), [1, ['stop 11']]);
  assert.deepEqual(await run({ confirmedPids: [11, 20] }), [2, ['stop 11,20']]);
  assert.deepEqual(await run({ confirmedPids: [20], keptPids: [11] }), ['SESSIONS_CHANGED', []]);
});

test('nothing runs: nothing to close', async () => {
  const quiet = setup({ running: [] });
  assert.equal((await quiet.useCase.execute('b', { confirmedPids: [] })).stopped, 0);
  assert.deepEqual(quiet.trace, ['merge a,b (running: 0)']);
});

test('refused up front: switch already running, Claude Code incompatible, unknown or draft target', async () => {
  const busy = setup();
  busy.lock.held = { pid: 99, purpose: 'switch to x' };
  await assert.rejects(busy.useCase.execute('b', { confirmedPids: [11, 12] }), { code: 'SWITCH_ALREADY_RUNNING' });
  assert.deepEqual(busy.trace, [], 'no session closed while another switch runs');

  const old = setup({ compatible: false });
  await assert.rejects(old.useCase.preview('b'), { code: 'SWITCH_BLOCKED_INCOMPATIBLE' });
  await assert.rejects(old.useCase.execute('b', { confirmedPids: [11, 12] }), { code: 'SWITCH_BLOCKED_INCOMPATIBLE' });
  assert.equal(old.lock.held, null);

  const t = setup();
  t.accounts.save(account('acc-1', null, { draft: true }));
  await assert.rejects(t.useCase.execute('acc-1', { confirmedPids: [] }), { code: 'ACCOUNT_NOT_FOUND' });
  await assert.rejects(t.useCase.execute('zzz', { confirmedPids: [] }), { code: 'ACCOUNT_NOT_FOUND' });
});

test('a logged-out target: the specific token error, sessions already closed, lock released', async () => {
  const t = setup();
  t.configs.logOut('/home/.claude-b');
  await assert.rejects(t.useCase.execute('b', { confirmedPids: [11, 12] }), { code: 'TARGET_NOT_LOGGED_IN' });
  assert.deepEqual([t.configs.who(LIVE_DIR), t.journal.pending(), t.events.events, t.lock.held], ['u-a', [], [], null]);
});

test('a failing write rolls back every token, completes the journal and publishes nothing', async () => {
  for (const failOn of ['park', 'bring', 'remove'] as const) {
    const t = setup();
    t.vault.failOn = failOn;
    await assert.rejects(t.useCase.execute('b', { confirmedPids: [11, 12] }), (err: DomainError) => {
      assert.equal(err.code, 'SWITCH_FAILED_RESTORED');
      assert.equal((err.cause as { code: string }).code, 'EPERM');
      return true;
    });
    assert.deepEqual(
      [t.configs.who(LIVE_DIR), t.configs.who('/home/.claude-a'), t.configs.who('/home/.claude-b')],
      ['u-a', null, 'u-b'],
      `restored after failing on ${failOn}`,
    );
    assert.deepEqual([t.journal.pending(), t.journal.completed, t.events.events, t.lock.held], [[], ['op-1'], [], null]);
  }
});

test('the journal is written before the first change, with fingerprints only', async () => {
  const t = setup();
  let seen: unknown = null;
  const bring = t.vault.bringToLive.bind(t.vault);
  t.vault.bringToLive = (v) => {
    seen = t.journal.pending()[0];
    bring(v);
  };
  await t.useCase.execute('b', { confirmedPids: [11, 12] });
  assert.deepEqual(seen, {
    type: 'switch',
    id: 'op-1',
    startedAt: '2026-10-10T00:00:00.000Z',
    from: { accountId: 'a', vaultDir: '/home/.claude-a', fingerprint: 'fp-u-a' },
    to: { accountId: 'b', vaultDir: '/home/.claude-b', fingerprint: 'fp-u-b' },
    steps: ['snapshot', 'park'],
  });
});
