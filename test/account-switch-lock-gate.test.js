// While an account switch holds the lock, nothing may start a `claude` process that can refresh a
// token (B1). Runs against a temp data dir: CAD_DATA_DIR is set before the modules load.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-data-'));
process.env.CAD_DATA_DIR = dataDir;
const { accountSwitchLock, SwitchInProgressError } = await import('../lib/accounts/account-switch-lock.js');
const { runClaudePrint } = await import('../lib/accounts/claude-print-runner.js');
const { startLogin, logout } = await import('../lib/accounts/claude-login-session-manager.js');

after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

// Never reaches a real `claude`: the gate rejects before any spawn
const account = { id: 'acc-x', isActive: false, envConfigDir: path.join(dataDir, 'no-such-vault'), vaultDir: path.join(dataDir, 'no-such-vault') };

test('the lock file lives in the dashboard data dir', () => {
  const handle = accountSwitchLock.acquire('test');
  try {
    assert.equal(fs.existsSync(path.join(dataDir, 'account-switch.lock')), true);
  } finally {
    handle.release();
  }
});

test('claude -p (usage limits, "Bắt đầu phiên"), login and logout are refused during a switch', async () => {
  const handle = accountSwitchLock.acquire('test switch');
  try {
    await assert.rejects(runClaudePrint(account, ['-p', 'Hi'], 1000), (err) => err instanceof SwitchInProgressError);
    assert.throws(() => startLogin(account), SwitchInProgressError);
    await assert.rejects(logout(account), SwitchInProgressError);
  } finally {
    handle.release();
  }
});

test('login is refused for the active account (its token lives in ~/.claude)', () => {
  assert.throws(() => startLogin({ ...account, isActive: true }), /Account đang dùng/);
});
