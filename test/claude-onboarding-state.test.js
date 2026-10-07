import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ensureOnboardingComplete } from '../lib/accounts/claude-onboarding-state.js';

function setup({ loggedIn = true, state = {} } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'onboarding-'));
  const configDir = path.join(root, '.claude-acc-1');
  fs.mkdirSync(configDir);
  if (loggedIn) fs.writeFileSync(path.join(configDir, '.credentials.json'), '{}');
  fs.writeFileSync(path.join(configDir, '.claude.json'), JSON.stringify(state));
  const defaultStateFile = path.join(root, 'default.claude.json');
  fs.writeFileSync(defaultStateFile, JSON.stringify({ hasCompletedOnboarding: true, lastOnboardingVersion: '9.9.9' }));
  const read = () => JSON.parse(fs.readFileSync(path.join(configDir, '.claude.json'), 'utf8'));
  return { root, account: { isActive: false, vaultDir: configDir }, defaultStateFile, read };
}

test('marks onboarding complete for a logged-in secondary account, keeping other state', () => {
  const t = setup({ state: { oauthAccount: { emailAddress: 'x@y.z' } } });
  try {
    assert.equal(ensureOnboardingComplete(t.account, t), true);
    assert.deepEqual(t.read(), { oauthAccount: { emailAddress: 'x@y.z' }, hasCompletedOnboarding: true, lastOnboardingVersion: '9.9.9' });
    assert.equal(ensureOnboardingComplete(t.account, t), false); // idempotent
  } finally {
    fs.rmSync(t.root, { recursive: true, force: true });
  }
});

test('leaves the active account and not-logged-in vaults untouched', () => {
  const t = setup({ loggedIn: false });
  try {
    assert.equal(ensureOnboardingComplete(t.account, t), false);
    assert.equal(ensureOnboardingComplete({ ...t.account, isActive: true }, t), false);
    assert.deepEqual(t.read(), {});
  } finally {
    fs.rmSync(t.root, { recursive: true, force: true });
  }
});
