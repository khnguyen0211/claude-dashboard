// Startup step (server and CLI): a switch whose process died mid-way left a journal entry. The token
// files are each written atomically and in a fixed order (park, bring credentials, bring state,
// clear), so the fingerprints say how far it got:
//   live token = target's  -> finish it: target's profile keys into ~/.claude, drop the target's vault copy
//   live token = previous  -> undo it: drop the copy parked in the previous account's vault
//   anything else          -> left alone and reported (the journal stays for a manual check)
// Never runs while another process holds the switch lock (that switch is alive, not crashed).
import type { ClaudeConfigs } from '../../ports/claude-configs.ts';
import type { MachineLockPort } from '../../ports/machine-lock.ts';
import { isSwitchRecord, type OperationJournal, type SwitchRecord } from '../../ports/operation-journal.ts';
import type { TokenVault } from '../../ports/token-vault.ts';

export type RecoveryOutcome = 'completed' | 'rolled-back' | 'unresolved';

export interface RecoveryReport {
  readonly id: string;
  readonly outcome: RecoveryOutcome;
}

export class RecoverPendingSwitch {
  readonly #configs: ClaudeConfigs;
  readonly #vault: TokenVault;
  readonly #journal: OperationJournal;
  readonly #lock: MachineLockPort;

  constructor({
    configs,
    vault,
    journal,
    lock,
  }: {
    configs: ClaudeConfigs;
    vault: TokenVault;
    journal: OperationJournal;
    lock: MachineLockPort;
  }) {
    this.#configs = configs;
    this.#vault = vault;
    this.#journal = journal;
    this.#lock = lock;
  }

  execute(log: (line: string) => void): RecoveryReport[] {
    if (this.#lock.holder()) return []; // a switch is running right now
    return this.#journal
      .pending()
      .filter(isSwitchRecord)
      .map((record) => {
        const outcome = this.#recover(record);
        if (outcome === 'unresolved') {
          log(
            `[switch] Lần switch ${record.id} bị dừng giữa chừng và không tự khôi phục được. Kiểm tra ~/.claude và kho ${record.to.vaultDir}; bản ~/.claude.json trước switch: ${this.#vault.liveStateBackupFile()}`,
          );
        } else {
          this.#journal.complete(record.id);
          log(
            `[switch] Lần switch bị dừng giữa chừng (${record.id}) đã được ${outcome === 'completed' ? 'hoàn tất' : 'huỷ, trả về như trước'}.`,
          );
        }
        return { id: record.id, outcome };
      });
  }

  #recover(record: SwitchRecord): RecoveryOutcome {
    const live = this.#configs.live();
    const toVault = this.#configs.vault(record.to.vaultDir);
    const liveFp = this.#vault.fingerprint(live);
    if (liveFp && liveFp === record.to.fingerprint) {
      const targetUuid = this.#vault.owner(toVault)?.accountUuid; // the target's vault state is never rewritten
      if (targetUuid && this.#vault.owner(live)?.accountUuid !== targetUuid) this.#vault.bringProfileToLive(toVault);
      if (this.#vault.fingerprint(toVault) === record.to.fingerprint) this.#vault.removeToken(toVault);
      return 'completed';
    }
    const previousFp = record.from?.fingerprint ?? null;
    if (liveFp === previousFp) {
      if (record.from) {
        const fromVault = this.#configs.vault(record.from.vaultDir);
        if (this.#vault.fingerprint(fromVault) === record.from.fingerprint) this.#vault.removeToken(fromVault);
      }
      return 'rolled-back';
    }
    return 'unresolved';
  }
}
