import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { VaultIdentityGuard } from '../lib/accounts/vault-identity-guard.js';
import { readAccountStatus } from '../lib/accounts/account-status-reader.js';

const X = { accountUuid: 'uuid-X', email: 'x@a.com' };

function setup({ withToken = false } = {}) {
  const vaultDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vault-'));
  const files = { creds: path.join(vaultDir, '.credentials.json'), state: path.join(vaultDir, '.claude.json') };
  fs.writeFileSync(files.state, JSON.stringify({ oauthAccount: { accountUuid: 'uuid-X', emailAddress: 'x@a.com' }, hasCompletedOnboarding: true }));
  if (withToken) fs.writeFileSync(files.creds, JSON.stringify({ claudeAiOauth: { refreshToken: 'rt-X-old' } }));
  const account = { id: 'acc-1', draft: false, isActive: false, vaultDir, configDir: vaultDir, profile: X, credentialsFile: files.creds, stateFiles: [files.state] };
  /** What `claude auth login` leaves behind when the user picked account `who`. */
  const simulateLogin = (who) => {
    fs.writeFileSync(files.creds, JSON.stringify({ claudeAiOauth: { refreshToken: `rt-${who}` } }));
    fs.writeFileSync(files.state, JSON.stringify({ oauthAccount: { accountUuid: `uuid-${who}`, emailAddress: `${who.toLowerCase()}@a.com` } }));
  };
  const raw = () => [files.creds, files.state].map((f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null));
  return { vaultDir, account, simulateLogin, raw };
}

test('re-login as the same Claude account is accepted', () => {
  const t = setup();
  try {
    const guard = VaultIdentityGuard.forAccount(t.account);
    t.simulateLogin('X');
    assert.deepEqual(guard.verifyOrRestore(), { ok: true });
  } finally {
    fs.rmSync(t.vaultDir, { recursive: true, force: true });
  }
});

test('re-login as ANOTHER Claude account restores the vault exactly and explains why', () => {
  for (const withToken of [false, true]) {
    const t = setup({ withToken });
    try {
      const before = t.raw();
      const guard = VaultIdentityGuard.forAccount(t.account);
      t.simulateLogin('Y');
      const result = guard.verifyOrRestore();
      assert.equal(result.ok, false);
      assert.match(result.reason, /y@a\.com.*x@a\.com/);
      assert.deepEqual(t.raw(), before);
    } finally {
      fs.rmSync(t.vaultDir, { recursive: true, force: true });
    }
  }
});

test('drafts have no identity to protect', () => {
  assert.equal(VaultIdentityGuard.forAccount({ draft: true, vaultDir: os.tmpdir() }), null);
  assert.equal(VaultIdentityGuard.forAccount({ draft: false, profile: null, vaultDir: os.tmpdir() }), null);
});

test('status reports a vault logged in as another account as identityMismatch, keeping the snapshot', () => {
  const t = setup();
  try {
    t.simulateLogin('Y');
    const s = readAccountStatus(t.account);
    assert.deepEqual([s.loggedIn, s.connected, s.identityMismatch], [true, false, true]);
    assert.deepEqual([s.accountUuid, s.email], ['uuid-X', 'x@a.com']); // never the other account's identity
  } finally {
    fs.rmSync(t.vaultDir, { recursive: true, force: true });
  }
});
