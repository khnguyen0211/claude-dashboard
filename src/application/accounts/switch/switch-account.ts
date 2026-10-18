// Use case: make an account THE account of this machine (dashboard and `claude-switch` alike).
//   0. compatibility: tokens must still be files the switch can move (else locked)
//   1. machine lock (dashboard + CLI exclude each other; no token-using `claude` may start meanwhile)
//   2. close EVERY Claude Code session (owner's decision D6), exactly the ones the owner confirmed;
//      a session that appeared since the preview aborts (SESSIONS_CHANGED)
//   3. merge pre-vault account folders once (only now: sessions write the same files)
//   4. move the tokens as a journaled saga: all-or-nothing in-process, recoverable after a crash
// No Windows Hello on purpose (owner's decision 06/10/2026): switching is routine.
import { assertAllowed } from '../../../domain/account/account-policy.ts';
import { DomainError } from '../../../domain/shared/domain-error.ts';
import { runSaga } from '../../operations/saga-runner.ts';
import type { ClaudeConfigs } from '../../ports/claude-configs.ts';
import type { ClaudeSession, ClaudeSessionManager } from '../../ports/claude-session-manager.ts';
import type { EventPublisher } from '../../ports/event-bus.ts';
import type { LegacyConfigMerge } from '../../ports/legacy-config-merge.ts';
import type { MachineLockPort } from '../../ports/machine-lock.ts';
import type { OperationJournal, SwitchRecord } from '../../ports/operation-journal.ts';
import type { TokenVault } from '../../ports/token-vault.ts';
import type { AccountReader } from '../account-reader.ts';
import { planSwitch } from './switch-preconditions.ts';
import { TOKEN_MOVE_STEPS, type TokenMoveContext } from './token-move.ts';

export interface SwitchAccountDeps {
  readonly reader: AccountReader;
  readonly configs: ClaudeConfigs;
  readonly vault: TokenVault;
  readonly journal: OperationJournal;
  readonly lock: MachineLockPort;
  readonly sessions: ClaudeSessionManager;
  readonly legacy: Pick<LegacyConfigMerge, 'mergePending'>;
  /** Throws SWITCH_BLOCKED_INCOMPATIBLE when Claude Code no longer stores tokens the known way. */
  readonly assertTokensMovable: () => void;
  readonly events: EventPublisher;
  readonly newId?: () => string;
  readonly now?: () => Date;
}

export interface SwitchResult {
  readonly changed: boolean;
  readonly from: string | null;
  readonly to: string;
  readonly stopped: number;
}

export interface SwitchPreview {
  readonly targetId: string;
  readonly alreadyActive: boolean;
  readonly sessions: ClaudeSession[];
}

export class SwitchAccount {
  readonly #deps: SwitchAccountDeps;

  constructor(deps: SwitchAccountDeps) {
    this.#deps = deps;
  }

  /** What a switch would close. Read-only. */
  async preview(accountId: string): Promise<SwitchPreview> {
    const entry = this.#savedEntry(accountId);
    if (entry.state === 'active') return { targetId: accountId, alreadyActive: true, sessions: [] };
    this.#deps.assertTokensMovable(); // say so before the owner confirms closing sessions
    return { targetId: accountId, alreadyActive: false, sessions: await this.#deps.sessions.list() };
  }

  /** `confirmedPids` = what the owner saw in the preview; null = close whatever runs (CLI --yes). */
  async execute(
    accountId: string,
    { confirmedPids, log = () => {} }: { confirmedPids: readonly number[] | null; log?: (line: string) => void },
  ): Promise<SwitchResult> {
    const entry = this.#savedEntry(accountId);
    if (entry.state === 'active') return { changed: false, from: accountId, to: accountId, stopped: 0 };
    this.#deps.assertTokensMovable();
    const handle = this.#deps.lock.acquire(`switch to ${accountId}`);
    try {
      const stopped = await this.#stopSessions(confirmedPids, log);
      const saved = this.#deps.reader.entries().filter((e) => !e.account.draft);
      this.#deps.legacy.mergePending(
        saved.map((e) => ({ accountId: e.account.id, vaultDir: e.account.vaultDir, label: e.account.label })),
        log,
      );
      return await this.#moveTokens(
        accountId,
        saved.map((e) => e.account),
        stopped,
      );
    } finally {
      handle.release();
    }
  }

  #savedEntry(accountId: string) {
    const entry = this.#deps.reader.entry(accountId);
    if (entry.account.draft) throw new DomainError('ACCOUNT_NOT_FOUND');
    return entry;
  }

  async #stopSessions(confirmedPids: readonly number[] | null, log: (line: string) => void): Promise<number> {
    const sessions = await this.#deps.sessions.list();
    if (confirmedPids) {
      const confirmed = new Set(confirmedPids);
      if (sessions.some((s) => !confirmed.has(s.pid))) throw new DomainError('SESSIONS_CHANGED', {}, { details: { sessions } });
    }
    if (!sessions.length) return 0;
    log(`Closing ${sessions.length} Claude Code process(es)...`);
    await this.#deps.sessions.stop(sessions);
    return sessions.length;
  }

  async #moveTokens(accountId: string, saved: Parameters<typeof planSwitch>[3], stopped: number): Promise<SwitchResult> {
    const { configs, vault, journal, events } = this.#deps;
    const entry = this.#deps.reader.entry(accountId); // fresh facts: the sessions are gone now
    const live = configs.live();
    const target = { account: entry.account, vault: configs.vault(entry.account.vaultDir) };
    const plan = planSwitch(vault, target, live, saved);
    if (plan.alreadyActive) return { changed: false, from: accountId, to: accountId, stopped };
    assertAllowed(entry.state, 'switch'); // ready: checked after the specific token errors above

    const current = plan.current ? { account: plan.current, vault: configs.vault(plan.current.vaultDir) } : null;
    const id = this.#deps.newId?.() ?? globalThis.crypto.randomUUID();
    journal.begin<SwitchRecord>({
      type: 'switch',
      id,
      startedAt: (this.#deps.now?.() ?? new Date()).toISOString(),
      from: current
        ? { accountId: current.account.id, vaultDir: current.account.vaultDir, fingerprint: vault.fingerprint(live) ?? '' }
        : null,
      to: { accountId, vaultDir: entry.account.vaultDir, fingerprint: vault.fingerprint(target.vault) ?? '' },
    });
    const ctx: TokenMoveContext = { vault, live, target, current };
    await runSaga(id, TOKEN_MOVE_STEPS, ctx, journal, {
      onRolledBack: (cause) => new DomainError('SWITCH_FAILED_RESTORED', {}, { cause }),
      onCompensationFailure: (cause, restoreError) =>
        new DomainError(
          'SWITCH_FAILED_NOT_RESTORED',
          {
            backupFile: vault.liveStateBackupFile(),
            restoreError: restoreError instanceof Error ? restoreError.message : String(restoreError),
          },
          { cause },
        ),
    });
    const from = current?.account.id ?? null;
    events.publish({ type: 'AccountSwitched', from, to: accountId, stoppedSessions: stopped });
    return { changed: true, from, to: accountId, stopped };
  }
}
