// The token move of a switch on a temp home: preconditions (planSwitch), the saga steps and the
// FileTokenVault adapter together. Ported from the former active-account-switcher tests (B2, B3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runSaga } from '../../../src/application/operations/saga-runner.ts';
import { planSwitch } from '../../../src/application/accounts/switch/switch-preconditions.ts';
import { TOKEN_MOVE_STEPS } from '../../../src/application/accounts/switch/token-move.ts';
import { Account } from '../../../src/domain/account/account.ts';
import { DomainError } from '../../../src/domain/shared/domain-error.ts';
import { ClaudeConfigLayout } from '../../../src/infrastructure/claude-code/claude-config-layout.ts';
import { FileTokenVault, type TokenVaultIo } from '../../../src/infrastructure/claude-code/file-token-vault.ts';

const write = (f: string, data: unknown) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(data));
};
const read = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));
const creds = (who: string) => ({ claudeAiOauth: { accessToken: `at-${who}`, refreshToken: `rt-${who}` } });
const oauth = (who: string) => ({ accountUuid: `uuid-${who}`, emailAddress: `${who}@x.com` });
const plainIo: TokenVaultIo = { writeJson: (f, d) => write(f, d), removeFile: (f) => fs.rmSync(f, { force: true }) };

/** Temp home: A active in ~/.claude, B parked in its vault. */
function setup() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-move-'));
  const layout = new ClaudeConfigLayout(home);
  const live = layout.live();
  const account = (who: string) =>
    new Account({
      id: who.toLowerCase(),
      vaultDir: layout.defaultVaultDir(who.toLowerCase()),
      profile: {
        accountUuid: `uuid-${who}`,
        email: `${who}@x.com`,
        displayName: null,
        organizationName: null,
        subscriptionType: null,
        rateLimitTier: null,
      },
    });
  const A = account('A');
  const B = account('B');
  write(live.credentialsFile, creds('A'));
  write(live.stateFile, {
    oauthAccount: oauth('A'),
    modelAccessCache: { m: 'A' },
    projects: { 'C:/p': { hasTrustDialogAccepted: true } },
    mcpServers: { x: {} },
  });
  write(path.join(B.vaultDir, '.credentials.json'), creds('B'));
  write(path.join(B.vaultDir, '.claude.json'), { oauthAccount: oauth('B'), hasCompletedOnboarding: true });
  return { home, layout, live, A, B, cleanup: () => fs.rmSync(home, { recursive: true, force: true }) };
}

type Setup = ReturnType<typeof setup>;

/** Plan + saga, as SwitchAccount runs them (journal ignored). */
async function moveTo(t: Setup, target: Account, saved: Account[], io: TokenVaultIo = plainIo) {
  const vault = new FileTokenVault({ live: () => t.live, io });
  const targetLoc = { account: target, vault: t.layout.vault(target.vaultDir) };
  const plan = planSwitch(vault, targetLoc, t.live, saved);
  if (plan.alreadyActive) return 'no-op';
  const current = plan.current ? { account: plan.current, vault: t.layout.vault(plan.current.vaultDir) } : null;
  const journal = { step: () => {}, complete: () => {} };
  await runSaga('op', TOKEN_MOVE_STEPS, { vault, live: t.live, target: targetLoc, current }, journal, {
    onRolledBack: (cause) => new DomainError('SWITCH_FAILED_RESTORED', {}, { cause }),
    onCompensationFailure: (cause) => new DomainError('SWITCH_FAILED_NOT_RESTORED', { backupFile: '', restoreError: '' }, { cause }),
  });
  return current?.account.id ?? null;
}

function diskState(t: Setup) {
  const files = [
    t.live.credentialsFile,
    t.live.stateFile,
    ...[t.A, t.B].flatMap((a) => ['.credentials.json', '.claude.json'].map((n) => path.join(a.vaultDir, n))),
  ];
  return Object.fromEntries(files.map((f) => [f, fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null]));
}

test('moves tokens and account keys, keeps shared state; and back', async () => {
  const t = setup();
  try {
    assert.equal(await moveTo(t, t.B, [t.A, t.B]), 'a');
    assert.deepEqual(read(t.live.credentialsFile), creds('B'));
    const state = read(t.live.stateFile);
    assert.equal(state.oauthAccount.accountUuid, 'uuid-B');
    assert.equal('modelAccessCache' in state, false, "A's cache does not leak into B");
    assert.deepEqual([state.projects, state.mcpServers], [{ 'C:/p': { hasTrustDialogAccepted: true } }, { x: {} }]);
    const vaultA = read(path.join(t.A.vaultDir, '.claude.json'));
    assert.deepEqual(
      [vaultA.oauthAccount.accountUuid, vaultA.modelAccessCache, vaultA.hasCompletedOnboarding, 'projects' in vaultA],
      ['uuid-A', { m: 'A' }, true, false],
    );
    assert.deepEqual(read(path.join(t.A.vaultDir, '.credentials.json')), creds('A'));
    assert.equal(fs.existsSync(path.join(t.B.vaultDir, '.credentials.json')), false, "B's token now only in ~/.claude");

    assert.equal(await moveTo(t, t.A, [t.A, t.B]), 'b');
    assert.deepEqual([read(t.live.credentialsFile), read(t.live.stateFile).modelAccessCache], [creds('A'), { m: 'A' }]);
    assert.equal(await moveTo(t, t.A, [t.A, t.B]), 'no-op');
  } finally {
    t.cleanup();
  }
});

test('refuses: target without token, unknown live owner, vault of another account (B3), owner without profile', async () => {
  const t = setup();
  try {
    fs.rmSync(path.join(t.B.vaultDir, '.credentials.json'));
    await assert.rejects(moveTo(t, t.B, [t.A, t.B]), {
      code: 'TARGET_NOT_LOGGED_IN',
      params: { email: 'B@x.com', vaultDir: t.B.vaultDir },
    });
    write(path.join(t.B.vaultDir, '.credentials.json'), creds('B'));
    await assert.rejects(moveTo(t, t.B, [t.B]), { code: 'UNKNOWN_LIVE_ACCOUNT', params: { who: 'A@x.com' } });
    write(path.join(t.B.vaultDir, '.claude.json'), { oauthAccount: oauth('C') });
    await assert.rejects(moveTo(t, t.B, [t.A, t.B]), { code: 'VAULT_HOLDS_OTHER_ACCOUNT' });
    write(path.join(t.B.vaultDir, '.claude.json'), { oauthAccount: oauth('B') });
    write(t.live.stateFile, { projects: {} });
    await assert.rejects(moveTo(t, t.B, [t.A, t.B]), { code: 'UNKNOWN_LIVE_ACCOUNT', params: { who: 'một account không rõ' } });
    assert.deepEqual(read(t.live.credentialsFile), creds('A'), 'nothing moved');
  } finally {
    t.cleanup();
  }
});

test('a failure at ANY write restores every touched file byte for byte (B2)', async () => {
  // Writes in order: A vault creds, A vault state, live creds, live state; then remove B vault creds
  for (const failAt of [1, 2, 3, 4, 5]) {
    const t = setup();
    try {
      const before = diskState(t);
      let calls = 0;
      const maybeFail =
        <A extends unknown[]>(fn: (...args: A) => void) =>
        (...args: A) => {
          calls += 1;
          if (calls === failAt) throw Object.assign(new Error(`EPERM at step ${failAt}`), { code: 'EPERM' });
          fn(...args);
        };
      const io: TokenVaultIo = { writeJson: maybeFail(plainIo.writeJson), removeFile: maybeFail(plainIo.removeFile) };
      await assert.rejects(
        moveTo(t, t.B, [t.A, t.B], io),
        (err: DomainError) => err.code === 'SWITCH_FAILED_RESTORED' && (err.cause as { code: string }).code === 'EPERM',
      );
      assert.deepEqual(diskState(t), before, `state differs after failing at write ${failAt}`);
    } finally {
      t.cleanup();
    }
  }
});

test('a write that "succeeds" but leaves the wrong result is caught by verification and rolled back', async () => {
  const t = setup();
  try {
    const before = diskState(t);
    const io: TokenVaultIo = { writeJson: plainIo.writeJson, removeFile: () => {} }; // B's token would stay in two places
    await assert.rejects(moveTo(t, t.B, [t.A, t.B], io), (err: DomainError<'SWITCH_FAILED_RESTORED'>) =>
      DomainError.is(err.cause, 'SWITCH_RESULT_MISMATCH') ? err.cause.params.check === 'target-token-still-in-vault' : false,
    );
    assert.deepEqual(diskState(t), before);
  } finally {
    t.cleanup();
  }
});

test('from a logged-out live config: nothing is parked', async () => {
  const t = setup();
  try {
    fs.rmSync(t.live.credentialsFile);
    assert.equal(await moveTo(t, t.B, [t.A, t.B]), null);
    assert.deepEqual(read(t.live.credentialsFile), creds('B'));
    assert.equal(fs.existsSync(t.A.vaultDir), false);
  } finally {
    t.cleanup();
  }
});
