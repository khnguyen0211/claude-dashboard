// A switch whose process dies after any of its writes is brought back to a consistent state at the
// next start: each token in exactly one place, ~/.claude.json naming the account of the live token.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RecoverPendingSwitch } from '../../../src/application/accounts/switch/recover-pending-switch.ts';
import { describeRecovery } from '../../../src/i18n/recovery-messages.ts';
import { TOKEN_MOVE_STEPS, type TokenMoveContext } from '../../../src/application/accounts/switch/token-move.ts';
import { Account } from '../../../src/domain/account/account.ts';
import { AclClaudeConfigs } from '../../../src/infrastructure/claude-code/acl-claude-configs.ts';
import { ClaudeConfigLayout } from '../../../src/infrastructure/claude-code/claude-config-layout.ts';
import { FileTokenVault, type TokenVaultIo } from '../../../src/infrastructure/claude-code/file-token-vault.ts';
import { JsonOperationJournal } from '../../../src/infrastructure/persistence/json-operation-journal.ts';
import type { SwitchRecord } from '../../../src/application/ports/operation-journal.ts';

const write = (f: string, data: unknown) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(data));
};
const readOr = (f: string) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);
const creds = (who: string) => ({ claudeAiOauth: { refreshToken: `rt-${who}` } });
const NO_LOCK = { acquire: () => ({ release() {} }), holder: () => null };
class Crash extends Error {}

function setup() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-recover-'));
  const layout = new ClaudeConfigLayout(home);
  const configs = new AclClaudeConfigs(() => layout);
  const live = layout.live();
  const mk = (who: string) =>
    new Account({
      id: who.toLowerCase(),
      vaultDir: layout.defaultVaultDir(who.toLowerCase()),
      profile: {
        accountUuid: `uuid-${who}`,
        email: null,
        displayName: null,
        organizationName: null,
        subscriptionType: null,
        rateLimitTier: null,
      },
    });
  const A = mk('A');
  const B = mk('B');
  write(live.credentialsFile, creds('A'));
  write(live.stateFile, { oauthAccount: { accountUuid: 'uuid-A' }, projects: {} });
  write(path.join(B.vaultDir, '.credentials.json'), creds('B'));
  write(path.join(B.vaultDir, '.claude.json'), { oauthAccount: { accountUuid: 'uuid-B' } });
  const journal = new JsonOperationJournal(path.join(home, 'data', 'operations'));
  return { home, layout, configs, live, A, B, journal, cleanup: () => fs.rmSync(home, { recursive: true, force: true }) };
}

/** Runs the switch A -> B but "dies" before write number `crashAt` (no compensation, journal left). */
function crashingSwitch(t: ReturnType<typeof setup>, crashAt: number) {
  let writes = 0;
  const guard =
    <A extends unknown[]>(fn: (...args: A) => void) =>
    (...args: A) => {
      if (++writes === crashAt) throw new Crash();
      fn(...args);
    };
  const io: TokenVaultIo = { writeJson: guard((f, d) => write(f, d)), removeFile: guard((f) => fs.rmSync(f, { force: true })) };
  const vault = new FileTokenVault({ live: () => t.live, io });
  const ctx: TokenMoveContext = {
    vault,
    live: t.live,
    target: { account: t.B, vault: t.layout.vault(t.B.vaultDir) },
    current: { account: t.A, vault: t.layout.vault(t.A.vaultDir) },
  };
  t.journal.begin<SwitchRecord>({
    type: 'switch',
    id: 'op-1',
    startedAt: '2026-10-10T00:00:00Z',
    from: { accountId: 'a', vaultDir: t.A.vaultDir, fingerprint: vault.fingerprint(t.live) ?? '' },
    to: { accountId: 'b', vaultDir: t.B.vaultDir, fingerprint: vault.fingerprint(ctx.target.vault) ?? '' },
  });
  try {
    for (const step of TOKEN_MOVE_STEPS) step.execute(ctx);
  } catch (err) {
    if (!(err instanceof Crash)) throw err;
  }
}

function where(t: ReturnType<typeof setup>) {
  const token = (dir: string) => readOr(path.join(dir, '.credentials.json'))?.claudeAiOauth?.refreshToken ?? null;
  return {
    live: readOr(t.live.credentialsFile)?.claudeAiOauth?.refreshToken ?? null,
    liveOwner: readOr(t.live.stateFile)?.oauthAccount?.accountUuid,
    vaultA: token(t.A.vaultDir),
    vaultB: token(t.B.vaultDir),
  };
}

test('after a crash at any write, recovery leaves each token in exactly one place and a matching profile', () => {
  // Writes: 1 park creds, 2 park state, 3 live creds, 4 live state, 5 clear B's vault; 6 = no crash
  for (const crashAt of [1, 2, 3, 4, 5, 6]) {
    const t = setup();
    try {
      crashingSwitch(t, crashAt);
      const vault = new FileTokenVault({ live: () => t.live });
      const [report] = new RecoverPendingSwitch({ configs: t.configs, vault, journal: t.journal, lock: NO_LOCK }).execute();
      const state = where(t);
      const expected = crashAt <= 3 ? 'rolled-back' : 'completed';
      assert.equal(report?.outcome, expected, `crash at ${crashAt}`);
      if (expected === 'rolled-back')
        assert.deepEqual(state, { live: 'rt-A', liveOwner: 'uuid-A', vaultA: null, vaultB: 'rt-B' }, `crash at ${crashAt}`);
      else assert.deepEqual(state, { live: 'rt-B', liveOwner: 'uuid-B', vaultA: 'rt-A', vaultB: null }, `crash at ${crashAt}`);
      assert.deepEqual(t.journal.pending(), [], 'journal cleared');
    } finally {
      t.cleanup();
    }
  }
});

test('never touches anything while another process holds the switch lock; unknown states are reported and kept', () => {
  const t = setup();
  try {
    crashingSwitch(t, 3);
    const vault = new FileTokenVault({ live: () => t.live });
    const busy = { ...NO_LOCK, holder: () => ({ pid: 1, purpose: 'switch' }) };
    assert.deepEqual(new RecoverPendingSwitch({ configs: t.configs, vault, journal: t.journal, lock: busy }).execute(), []);
    assert.equal(t.journal.pending().length, 1);

    t.journal.begin({ type: 'harness-apply', id: 'h-1', startedAt: '2026-10-10T00:00:00Z' }); // another saga's entry

    write(t.live.credentialsFile, creds('Z')); // a token neither side had: not ours to guess about
    const reports = new RecoverPendingSwitch({ configs: t.configs, vault, journal: t.journal, lock: NO_LOCK }).execute();
    assert.deepEqual(
      reports.map((r) => ({ id: r.id, outcome: r.outcome })),
      [{ id: 'op-1', outcome: 'unresolved' }],
    );
    assert.deepEqual(
      t.journal
        .pending()
        .map((r) => r.id)
        .sort(),
      ['h-1', 'op-1'],
      'kept for a manual check; other operation types are left to their own recovery',
    );
    assert.match(describeRecovery(reports[0]!), /could not be recovered automatically.*the vault /);
  } finally {
    t.cleanup();
  }
});

test('a vault that got another login after the crash keeps it: only the token the switch moved is taken away', () => {
  // Both ways: 5 = the switch was done but for the clearing of b's vault; 3 = a's token was parked, the live one never replaced
  for (const [crashAt, who, outcome] of [
    [5, 'B', 'completed'],
    [3, 'A', 'rolled-back'],
  ] as const) {
    const t = setup();
    try {
      crashingSwitch(t, crashAt);
      write(path.join(t[who].vaultDir, '.credentials.json'), creds(`${who}-newer`)); // the owner signed in again there
      const vault = new FileTokenVault({ live: () => t.live });
      const [report] = new RecoverPendingSwitch({ configs: t.configs, vault, journal: t.journal, lock: NO_LOCK }).execute();
      assert.deepEqual([report?.outcome, where(t)[`vault${who}`]], [outcome, `rt-${who}-newer`]);
    } finally {
      t.cleanup();
    }
  }
});

test('nobody was signed in before the switch, and it died before anything was written: back to nobody', () => {
  const t = setup();
  try {
    fs.rmSync(t.live.credentialsFile);
    const vault = new FileTokenVault({ live: () => t.live });
    t.journal.begin<SwitchRecord>({
      type: 'switch',
      id: 'op-1',
      startedAt: '2026-10-10T00:00:00Z',
      from: null,
      to: { accountId: 'b', vaultDir: t.B.vaultDir, fingerprint: vault.fingerprint(t.layout.vault(t.B.vaultDir)) ?? '' },
    });
    const [report] = new RecoverPendingSwitch({ configs: t.configs, vault, journal: t.journal, lock: NO_LOCK }).execute();
    assert.equal(report?.outcome, 'rolled-back');
    assert.deepEqual([where(t).live, where(t).vaultB], [null, 'rt-B']);
  } finally {
    t.cleanup();
  }
});
