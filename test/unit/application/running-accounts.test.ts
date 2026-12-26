// Which accounts are in use (plans/16 §4, row 9): conversations counted per account, and an account whose own terminals
// run cannot be logged out (removing one: connect-and-remove-account.test.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AccountSessionActions } from '../../../src/application/accounts/account-session-actions.ts';
import { RunningAccounts } from '../../../src/application/accounts/running-accounts.ts';
import type { ClaudeSession } from '../../../src/application/ports/claude-session-manager.ts';
import { twoAccounts } from '../../support/account-fakes.ts';
import { session } from '../../support/switch-fakes.ts';

const B = { id: 'b', email: 'b@example.com' };
const open = (pid: number, over: Partial<ClaudeSession> = {}): ClaudeSession => ({ ...session(pid), sessionId: `s-${pid}`, ...over });

test("conversations per account: without one of its own it is the machine's; processes without a conversation do not count", async () => {
  const sessions = [open(1), open(2), open(3, { account: B }), session(4)];
  const running = new RunningAccounts({
    sessions: { list: async () => ({ sessions, unread: [] }) },
    shown: { list: async () => ({ sessions, unread: [] }) },
    owner: () => ({ id: 'a', email: 'a@example.com' }),
  });
  assert.deepEqual(await running.counts(), { a: 2, b: 1 });
  await running.assertIdle('a'); // the machine's account: its own rules (AccountPolicy), as before
  await assert.rejects(running.assertIdle('b'), { code: 'ACCOUNT_IN_USE', params: { count: 1 } });
});

test('T4: sessions that could not be read are not "none", unless no process is without a name', async () => {
  const about = (sessions: ClaudeSession[], unread: (string | null)[]) =>
    new RunningAccounts({
      sessions: { list: async () => ({ sessions, unread }) },
      shown: { list: async () => ({ sessions, unread }) },
      owner: () => ({ id: 'a', email: null }),
    });
  await assert.rejects(about([session(4)], ['b']).assertIdle('b'), { code: 'SESSIONS_UNKNOWN' });
  await assert.rejects(about([open(3, { account: B })], ['b']).assertIdle('b'), { code: 'ACCOUNT_IN_USE' }, 'known is more than unknown');
  await about([session(4)], ['c', null]).assertIdle('b'); // the sessions of b were read
  await about([open(1)], ['b']).assertIdle('b'); // the only process is the machine account's
  await about([{ ...session(5), kind: 'chrome-bridge' }], ['b']).assertIdle('b');
  assert.equal(
    await about([open(1), session(4), open(3, { account: B }), { ...session(5), kind: 'chrome-bridge' }], []).onMachineAccount(),
    2,
  );
});

test('log out an account whose terminal is running: refused, its token is not touched', async () => {
  const t = twoAccounts();
  const loggedOut: (string | null)[] = [];
  let sessions: ClaudeSession[] = [open(3, { account: B })];
  const unused = () => {
    throw new Error('not part of this test');
  };
  const actions = new AccountSessionActions({
    reader: t.reader,
    events: t.events,
    cli: { logout: async (target) => (loggedOut.push(target.envConfigDir), 'bye') },
    logins: { start: unused, submitCode: unused, status: unused, cancel: unused },
    terminal: { openLogin: unused },
    lock: { holder: () => null },
    running: new RunningAccounts({
      sessions: { list: async () => ({ sessions, unread: [] }) },
      shown: { list: async () => ({ sessions, unread: [] }) },
      owner: () => ({ id: 'a', email: null }),
    }),
  });
  await assert.rejects(actions.logout('b'), { code: 'ACCOUNT_IN_USE' });
  assert.deepEqual(loggedOut, []);
  sessions = [];
  assert.equal(await actions.logout('b'), 'bye');
  assert.equal(loggedOut.length, 1);
});

test('R1: a switch that ends while the sessions are being counted: the account asked for is signed out, never the new one', async () => {
  const t = twoAccounts(); // a is the machine's account
  const loggedOut: (string | null)[] = [];
  const unused = () => {
    throw new Error('not part of this test');
  };
  let switched = false;
  const list = async () => {
    if (!switched) t.configs.logIn('/home/.claude', 'u-b').logIn('/home/.claude-a', 'u-a').logOut('/home/.claude-b');
    switched = true;
    return { sessions: [], unread: [] };
  };
  const actions = new AccountSessionActions({
    reader: t.reader,
    events: t.events,
    cli: { logout: async (target) => (loggedOut.push(target.envConfigDir), 'bye') },
    logins: { start: unused, submitCode: unused, status: unused, cancel: unused },
    terminal: { openLogin: unused },
    lock: { holder: () => null },
    running: new RunningAccounts({ sessions: { list }, shown: { list }, owner: () => ({ id: 'a', email: null }) }),
  });
  await actions.logout('a');
  assert.deepEqual(loggedOut, ['/home/.claude-a']);
});
