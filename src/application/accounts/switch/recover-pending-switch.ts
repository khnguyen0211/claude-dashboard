// Startup step (server and CLI): a switch whose process died mid-way left a journal entry. The token
// files are each written atomically and in a fixed order (park, bring credentials, bring state,
// clear), so the fingerprints say how far it got:
//   live token = target's  -> finish it: target's profile keys into ~/.claude, drop the target's vault copy
//   live token = previous  -> undo it: drop the copy parked in the previous account's vault
//   anything else          -> left alone and reported (the journal stays for a manual check)
// Never runs while another process holds the switch lock (that switch is alive, not crashed).
// Returns what happened; wording for people is the caller's (src/i18n/recovery-messages-vi.ts).
import type { ClaudeConfigs } from '../../ports/claude-configs.ts';
import type { MachineLockPort } from '../../ports/machine-lock.ts';
import { isSwitchRecord, type OperationJournal, type SwitchRecord } from '../../ports/operation-journal.ts';
import type { TokenVault } from '../../ports/token-vault.ts';

export type RecoveryOutcome = 'completed' | 'rolled-back' | 'unresolved';

export interface RecoveryReport {
  readonly id: string;
  readonly outcome: RecoveryOutcome;
  /** The target account's vault, to check by hand when unresolved. */
  readonly targetVaultDir: string;
  /** ~/.claude.json as it was before the switch. */
  readonly backupFile: string;
}

export interface RecoverPendingSwitchDeps {
  readonly configs: ClaudeConfigs;
  readonly vault: TokenVault;
  readonly journal: OperationJournal;
  readonly lock: MachineLockPort;
}

export class RecoverPendingSwitch {
  readonly #deps: RecoverPendingSwitchDeps;

  constructor(deps: RecoverPendingSwitchDeps) {
    this.#deps = deps;
  }

  execute(): RecoveryReport[] {
    const { lock, journal, vault } = this.#deps;
    if (lock.holder()) return []; // a switch is running right now
    return journal
      .pending()
      .filter(isSwitchRecord)
      .map((record) => {
        const outcome = this.#recover(record);
        if (outcome !== 'unresolved') journal.complete(record.id);
        return { id: record.id, outcome, targetVaultDir: record.to.vaultDir, backupFile: vault.liveStateBackupFile() };
      });
  }

  #recover(record: SwitchRecord): RecoveryOutcome {
    const { configs, vault } = this.#deps;
    const live = configs.live();
    const toVault = configs.vault(record.to.vaultDir);
    const liveFp = vault.fingerprint(live);
    if (liveFp && liveFp === record.to.fingerprint) {
      const targetUuid = vault.owner(toVault)?.accountUuid; // the target's vault state is never rewritten
      if (targetUuid && vault.owner(live)?.accountUuid !== targetUuid) vault.bringProfileToLive(toVault);
      if (vault.fingerprint(toVault) === record.to.fingerprint) vault.removeToken(toVault);
      return 'completed';
    }
    const previousFp = record.from?.fingerprint ?? null;
    if (liveFp === previousFp) {
      if (record.from) {
        const fromVault = configs.vault(record.from.vaultDir);
        if (vault.fingerprint(fromVault) === record.from.fingerprint) vault.removeToken(fromVault);
      }
      return 'rolled-back';
    }
    return 'unresolved';
  }
}
