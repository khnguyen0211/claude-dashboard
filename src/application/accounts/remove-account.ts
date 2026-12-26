// Removing a saved account: never the active one (its token is THE token of the machine), always with
// a fresh Windows Hello assertion for "delete:<id>". Refused before asking for Windows Hello: its vault still holds pre-vault data
// that was never merged into ~/.claude (a switch merges it safely, with sessions stopped), or terminals of its own run (plans/16).
// The change itself, under the machine lock (rule 1), with the state read again (Windows Hello takes as long as the owner takes):
//   the vault is set aside (refused while a program uses it: nothing was removed yet) -> the account leaves the list
//   -> lock released -> signed out (best effort) and deleted from there
// Cut off in between: `recoverInterrupted` at the next start puts the vault back, or deletes it when the account is gone.
import { assertAllowed } from '../../domain/account/account-policy.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { AccountRepository } from '../ports/account-repository.ts';
import type { ActivationRepository } from '../ports/activation-repository.ts';
import type { ClaudeCli } from '../ports/claude-cli.ts';
import type { ClaudeConfigs, VaultStorage } from '../ports/claude-configs.ts';
import type { ClaudeLogins } from '../ports/claude-logins.ts';
import type { EventPublisher } from '../ports/event-bus.ts';
import type { LegacyConfigMerge } from '../ports/legacy-config-merge.ts';
import type { MachineLockPort } from '../ports/machine-lock.ts';
import type { StepUpVerifier } from '../ports/step-up.ts';
import type { AccountReader } from './account-reader.ts';
import type { RunningAccounts } from './running-accounts.ts';
import { stepUpPurpose } from '../../domain/shared/step-up-purpose.ts';

export interface RemoveAccountDeps {
  readonly reader: AccountReader;
  readonly accounts: AccountRepository;
  readonly activations: ActivationRepository;
  readonly configs: Pick<ClaudeConfigs, 'vault'>;
  readonly vaults: VaultStorage;
  readonly logins: Pick<ClaudeLogins, 'cancel'>;
  readonly cli: Pick<ClaudeCli, 'logout'>;
  readonly running: Pick<RunningAccounts, 'assertIdle'>;
  readonly legacy: Pick<LegacyConfigMerge, 'hasUnmergedData'>;
  readonly lock: MachineLockPort;
  readonly stepUp: StepUpVerifier;
  readonly events: EventPublisher;
}

export class RemoveAccount {
  readonly #deps: RemoveAccountDeps;

  constructor(deps: RemoveAccountDeps) {
    this.#deps = deps;
  }

  async execute(
    accountId: string,
    { deleteDir, assertion }: { deleteDir: boolean; assertion: unknown },
  ): Promise<{ ok: true; deletedDir: boolean }> {
    const { reader, running, legacy, stepUp, vaults, events } = this.#deps;
    const { account, state } = reader.entry(accountId);
    assertAllowed(state, 'remove');
    if (deleteDir && legacy.hasUnmergedData(account.vaultDir))
      throw new DomainError('LEGACY_DATA_NOT_MERGED', { vaultDir: account.vaultDir });
    await running.assertIdle(accountId);
    await stepUp.verify(assertion, stepUpPurpose('delete', accountId));

    const { aside, loggedIn } = this.#takeOut(accountId, deleteDir);
    if (aside) {
      if (loggedIn) await this.#deps.cli.logout(this.#deps.configs.vault(aside)).catch(() => {}); // the folder goes anyway
      vaults.delete(aside);
    }
    events.publish({ type: 'AccountRemoved', accountId, deletedVault: deleteDir });
    return { ok: true, deletedDir: deleteDir };
  }

  /** Startup. Left alone while another process holds the lock: that removal is alive, not cut off. */
  recoverInterrupted(): void {
    const { vaults, accounts, lock } = this.#deps;
    if (lock.holder()) return;
    for (const dir of vaults.interrupted()) {
      try {
        if (accounts.findAll().some((a) => a.vaultDir === dir)) vaults.putBack(dir);
        else vaults.finishRemoval(dir);
      } catch (err) {
        console.warn(`[accounts] could not finish a removal: ${err instanceof Error ? err.message : String(err)}`); // next start
      }
    }
  }

  /** The part that must not meet a switch. Returns where the vault is now, when it is to be deleted. */
  #takeOut(accountId: string, deleteDir: boolean): { aside: string | null; loggedIn: boolean } {
    const { reader, accounts, activations, vaults, logins, lock } = this.#deps;
    const handle = lock.acquire(`remove ${accountId}`);
    try {
      const { account, state, report } = reader.entry(accountId);
      assertAllowed(state, 'remove');
      logins.cancel(accountId);
      const aside = deleteDir ? vaults.setAside(account.vaultDir) : null;
      accounts.remove(accountId);
      activations.forget(accountId);
      return { aside, loggedIn: report.loggedIn };
    } finally {
      handle.release();
    }
  }
}
