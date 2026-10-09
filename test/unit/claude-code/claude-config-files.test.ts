import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ClaudeConfigLayout } from '../../../src/infrastructure/claude-code/claude-config-layout.ts';
import { readCredentialsSummary, tokenFingerprint } from '../../../src/infrastructure/claude-code/credentials-file.ts';
import { readProfile, readState } from '../../../src/infrastructure/claude-code/state-file.ts';
import { AccountScopedKeyPolicy } from '../../../src/infrastructure/claude-code/account-scoped-key-policy.ts';
import { LiveClaudeConfig } from '../../../src/infrastructure/claude-code/live-claude-config.ts';

function tempHome() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-config-'));
  const write = (file: string, data: unknown) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data));
  };
  return { home, layout: new ClaudeConfigLayout(home), write, cleanup: () => fs.rmSync(home, { recursive: true, force: true }) };
}

test('layout: live config vs vault (CLAUDE_CONFIG_DIR), ~ expansion, only ~/.claude-* is deletable', () => {
  const home = path.join('C:', 'Users', 'u');
  const layout = new ClaudeConfigLayout(home);
  assert.deepEqual(layout.live(), {
    dir: path.join(home, '.claude'),
    envConfigDir: null,
    stateFile: path.join(home, '.claude.json'),
    credentialsFile: path.join(home, '.claude', '.credentials.json'),
    projectsDir: path.join(home, '.claude', 'projects'),
  });
  const vault = layout.vault(path.join(home, '.claude-b'));
  assert.equal(vault.envConfigDir, path.join(home, '.claude-b'));
  assert.equal(vault.stateFile, path.join(home, '.claude-b', '.claude.json'), 'vault keeps its state inside the dir');
  assert.equal(layout.defaultVaultDir('acc-1'), path.join(home, '.claude-acc-1'));
  assert.equal(layout.expandHome('~/.claude-x'), path.join(home, '.claude-x'));
  assert.equal(layout.isDeletableVaultDir(path.join(home, '.claude-acc-1')), true);
  for (const dir of [path.join(home, '.claude'), path.join(home, 'x', '.claude-a'), path.join('D:', '.claude-a')]) {
    assert.equal(layout.isDeletableVaultDir(dir), false, dir);
  }
});

test('credentials: facts only, a stable fingerprint, never the token', () => {
  const t = tempHome();
  try {
    const live = t.layout.live();
    assert.deepEqual(readCredentialsSummary(live), { loggedIn: false, subscriptionType: null, rateLimitTier: null });
    assert.equal(tokenFingerprint(live), null);
    t.write(live.credentialsFile, {
      claudeAiOauth: { accessToken: 'at-secret', refreshToken: 'rt-secret', subscriptionType: 'max', rateLimitTier: 'tier' },
    });
    const summary = readCredentialsSummary(live);
    assert.deepEqual(summary, { loggedIn: true, subscriptionType: 'max', rateLimitTier: 'tier' });
    const fp = tokenFingerprint(live) ?? '';
    assert.match(fp, /^[0-9a-f]{16}$/);
    assert.equal(tokenFingerprint(live), fp, 'stable');
    assert.equal(JSON.stringify(summary).includes('secret') || fp.includes('secret'), false);
  } finally {
    t.cleanup();
  }
});

test('state file: profile from oauthAccount (displayName or fullName), {} when unreadable', () => {
  const t = tempHome();
  try {
    const vault = t.layout.vault(path.join(t.home, '.claude-b'));
    assert.equal(readProfile(vault), null);
    t.write(vault.stateFile, { oauthAccount: { accountUuid: 'u-b', emailAddress: 'b@x.com', fullName: 'B Full' } });
    assert.deepEqual(readProfile(vault), { accountUuid: 'u-b', email: 'b@x.com', displayName: 'B Full', organizationName: null });
    t.write(vault.stateFile, '{broken');
    assert.deepEqual(readState(vault), {});
    assert.equal(readProfile(vault), null);
  } finally {
    t.cleanup();
  }
});

test('key policy: carries exactly the account keys, reports unclassified candidates for the owner', () => {
  const policy = AccountScopedKeyPolicy.load();
  assert.ok(policy.keys.includes('oauthAccount'));
  assert.match(policy.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
  const to = policy.carry(
    { oauthAccount: { accountUuid: 'B' }, modelAccessCache: 'B', projects: 'from' },
    { oauthAccount: 'A', groveConfigCache: 'A', projects: 'to' },
  );
  assert.deepEqual(
    to,
    { oauthAccount: { accountUuid: 'B' }, modelAccessCache: 'B', projects: 'to' },
    'A-only key removed, shared key kept',
  );
  // Key names seen in a real ~/.claude.json (Claude Code 2.1.295, 10/10/2026)
  const state = Object.fromEntries(
    ['oauthAccount', 'projects', 'mcpServers', 'cachedGrowthBookFeatures', 'passesLastSeenRemaining', 'numStartups', 'tipsHistory'].map(
      (k) => [k, 1],
    ),
  );
  assert.deepEqual(policy.unclassifiedCandidates(state), ['cachedGrowthBookFeatures', 'passesLastSeenRemaining']);
});

test('live config: identity only when a token AND a profile are there', () => {
  const t = tempHome();
  try {
    const live = new LiveClaudeConfig(t.layout);
    assert.equal(live.identity(), null);
    t.write(live.location().stateFile, { oauthAccount: { accountUuid: 'u-a', emailAddress: 'a@x.com' } });
    assert.equal(live.identity(), null, 'profile without token = logged out');
    t.write(live.location().credentialsFile, { claudeAiOauth: { refreshToken: 'rt' } });
    assert.deepEqual(live.identity(), { accountUuid: 'u-a', email: 'a@x.com' });
  } finally {
    t.cleanup();
  }
});
