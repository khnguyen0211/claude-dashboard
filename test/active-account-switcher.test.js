import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { switchActiveAccount } from '../lib/accounts/active-account-switcher.js';
import { ClaudeConfigLayout } from '../src/infrastructure/claude-code/claude-config-layout.ts';

const write = (f, data) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(data));
};
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const creds = (who) => ({ claudeAiOauth: { accessToken: `at-${who}`, refreshToken: `rt-${who}` } });
const profile = (who) => ({ accountUuid: `uuid-${who}`, emailAddress: `${who}@x.com` });

/** Temp home: A active in ~/.claude, B parked in its vault. */
function setup() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'switch-'));
  const live = new ClaudeConfigLayout(home).live();
  const A = { id: 'a', vaultDir: path.join(home, '.claude-a'), profile: { accountUuid: 'uuid-A', email: 'A@x.com' } };
  const B = { id: 'b', vaultDir: path.join(home, '.claude-b'), profile: { accountUuid: 'uuid-B', email: 'B@x.com' } };
  write(live.credentialsFile, creds('A'));
  write(live.stateFile, { oauthAccount: profile('A'), modelAccessCache: { m: 'A' }, projects: { 'C:/p': { hasTrustDialogAccepted: true } }, mcpServers: { x: {} } });
  write(path.join(B.vaultDir, '.credentials.json'), creds('B'));
  write(path.join(B.vaultDir, '.claude.json'), { oauthAccount: profile('B'), hasCompletedOnboarding: true });
  return { home, live, A, B, accounts: [A, B] };
}

test('switch moves tokens and account keys, keeps shared state', () => {
  const t = setup();
  try {
    assert.deepEqual(switchActiveAccount({ target: t.B, accounts: t.accounts, live: t.live }), { changed: true, from: 'a', to: 'b' });
    assert.deepEqual(read(t.live.credentialsFile), creds('B'));
    const state = read(t.live.stateFile);
    assert.equal(state.oauthAccount.accountUuid, 'uuid-B');
    assert.equal('modelAccessCache' in state, false); // A's cache does not leak into B
    assert.deepEqual(state.projects, { 'C:/p': { hasTrustDialogAccepted: true } }); // shared
    assert.deepEqual(state.mcpServers, { x: {} });
    // A parked in its vault, B's token now only in ~/.claude
    assert.deepEqual(read(path.join(t.A.vaultDir, '.credentials.json')), creds('A'));
    const vaultA = read(path.join(t.A.vaultDir, '.claude.json'));
    assert.equal(vaultA.oauthAccount.accountUuid, 'uuid-A');
    assert.deepEqual(vaultA.modelAccessCache, { m: 'A' });
    assert.equal(vaultA.hasCompletedOnboarding, true);
    assert.equal('projects' in vaultA, false);
    assert.equal(fs.existsSync(path.join(t.B.vaultDir, '.credentials.json')), false);

    // And back: A's caches return with it
    switchActiveAccount({ target: t.A, accounts: t.accounts, live: t.live });
    assert.deepEqual(read(t.live.credentialsFile), creds('A'));
    assert.deepEqual(read(t.live.stateFile).modelAccessCache, { m: 'A' });
    assert.deepEqual(read(path.join(t.B.vaultDir, '.credentials.json')), creds('B'));
    assert.equal(fs.existsSync(path.join(t.A.vaultDir, '.credentials.json')), false);
  } finally {
    fs.rmSync(t.home, { recursive: true, force: true });
  }
});

test('switching to the active account is a no-op', () => {
  const t = setup();
  try {
    assert.deepEqual(switchActiveAccount({ target: t.A, accounts: t.accounts, live: t.live }), { changed: false, from: 'a', to: 'a' });
  } finally {
    fs.rmSync(t.home, { recursive: true, force: true });
  }
});

test('refuses when the target has no token or ~/.claude holds an unknown account', () => {
  const t = setup();
  try {
    fs.rmSync(path.join(t.B.vaultDir, '.credentials.json'));
    assert.throws(() => switchActiveAccount({ target: t.B, accounts: t.accounts, live: t.live }), { code: 'TARGET_NOT_LOGGED_IN', params: { email: 'B@x.com', vaultDir: t.B.vaultDir } });
    write(path.join(t.B.vaultDir, '.credentials.json'), creds('B'));
    assert.throws(() => switchActiveAccount({ target: t.B, accounts: [t.B], live: t.live }), { code: 'UNKNOWN_LIVE_ACCOUNT', params: { who: 'A@x.com' } });
    assert.deepEqual(read(t.live.credentialsFile), creds('A')); // nothing changed
  } finally {
    fs.rmSync(t.home, { recursive: true, force: true });
  }
});

/** Every file the switch may touch, as raw bytes (null = absent). */
function diskState(t) {
  const files = [t.live.credentialsFile, t.live.stateFile, ...[t.A, t.B].flatMap((a) => ['.credentials.json', '.claude.json'].map((n) => path.join(a.vaultDir, n)))];
  return Object.fromEntries(files.map((f) => [f, fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null]));
}

test('a failure at ANY write restores every touched file byte for byte (B2)', () => {
  // Writes in order: A vault creds, A vault state, live creds, live state; then remove B vault creds
  for (const failAt of [1, 2, 3, 4, 5]) {
    const t = setup();
    try {
      const before = diskState(t);
      let calls = 0;
      const maybeFail = (fn) => (...args) => {
        calls += 1;
        if (calls === failAt) throw Object.assign(new Error(`EPERM at step ${failAt}`), { code: 'EPERM' });
        return fn(...args);
      };
      const io = {
        writeJson: maybeFail((f, d) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d)); }),
        removeFile: maybeFail((f) => fs.rmSync(f, { force: true })),
      };
      assert.throws(() => switchActiveAccount({ target: t.B, accounts: t.accounts, live: t.live, io }), (err) => err.code === 'SWITCH_FAILED_RESTORED' && err.cause.code === 'EPERM');
      assert.deepEqual(diskState(t), before, `state differs after failing at step ${failAt}`);
    } finally {
      fs.rmSync(t.home, { recursive: true, force: true });
    }
  }
});

test('a write that "succeeds" but leaves the wrong result is caught by verification and rolled back', () => {
  const t = setup();
  try {
    const before = diskState(t);
    const io = {
      writeJson: (f, d) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(d)); },
      removeFile: () => {}, // silently does nothing: B's token would stay in two places
    };
    assert.throws(() => switchActiveAccount({ target: t.B, accounts: t.accounts, live: t.live, io }), (err) => err.code === 'SWITCH_FAILED_RESTORED' && err.cause.params.check === 'target-token-still-in-vault');
    assert.deepEqual(diskState(t), before);
  } finally {
    fs.rmSync(t.home, { recursive: true, force: true });
  }
});

test('refuses a vault that holds another Claude account than the target (B3)', () => {
  const t = setup();
  try {
    write(path.join(t.B.vaultDir, '.claude.json'), { oauthAccount: profile('C'), hasCompletedOnboarding: true });
    assert.throws(() => switchActiveAccount({ target: t.B, accounts: t.accounts, live: t.live }), { code: 'VAULT_HOLDS_OTHER_ACCOUNT' });
    assert.deepEqual(read(t.live.credentialsFile), creds('A'));
  } finally {
    fs.rmSync(t.home, { recursive: true, force: true });
  }
});

test('refuses when ~/.claude holds a token but no profile (unknown owner)', () => {
  const t = setup();
  try {
    write(t.live.stateFile, { projects: {} });
    assert.throws(() => switchActiveAccount({ target: t.B, accounts: t.accounts, live: t.live }), { code: 'UNKNOWN_LIVE_ACCOUNT', params: { who: 'một account không rõ' } });
    assert.deepEqual(read(t.live.credentialsFile), creds('A'));
  } finally {
    fs.rmSync(t.home, { recursive: true, force: true });
  }
});

test('switches from a logged-out live config without parking anything', () => {
  const t = setup();
  try {
    fs.rmSync(t.live.credentialsFile);
    assert.deepEqual(switchActiveAccount({ target: t.B, accounts: t.accounts, live: t.live }), { changed: true, from: null, to: 'b' });
    assert.deepEqual(read(t.live.credentialsFile), creds('B'));
    assert.equal(fs.existsSync(t.A.vaultDir), false);
  } finally {
    fs.rmSync(t.home, { recursive: true, force: true });
  }
});
