// Removing a saved account: never the active one (its token is THE token of the machine), always with
// a fresh Windows Hello assertion for "delete:<id>". With `deleteDir` its vault is logged out (best
// effort) and deleted, unless it still holds pre-vault data that was never merged into ~/.claude
// (refused before asking for Windows Hello: a switch merges it safely, with sessions stopped). An account whose own
// terminals are running (plans/16) is refused too.
import { assertAllowed } from '../../domain/account/account-policy.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { AccountRepository } from '../ports/account-repository.ts';
import type { ActivationRepository } from '../ports/activation-repository.ts';
import type { ClaudeCli } from '../ports/claude-cli.ts';
import type { VaultStorage } from '../ports/claude-configs.ts';
import type { ClaudeLogins } from '../ports/claude-logins.ts';
import type { EventPublisher } from '../ports/event-bus.ts';
import type { LegacyConfigMerge } from '../ports/legacy-config-merge.ts';
import type { StepUpVerifier } from '../ports/step-up.ts';
import type { AccountReader } from './account-reader.ts';
import type { RunningAccounts } from './running-accounts.ts';
import { stepUpPurpose } from '../../domain/shared/step-up-purpose.ts';

export interface RemoveAccountDeps {
  readonly reader: AccountReader;
  readonly accounts: AccountRepository;
  readonly activations: ActivationRepository;
  readonly vaults: VaultStorage;
  readonly logins: Pick<ClaudeLogins, 'cancel'>;
  readonly cli: Pick<ClaudeCli, 'logout'>;
  readonly running: Pick<RunningAccounts, 'assertIdle'>;
  readonly legacy: Pick<LegacyConfigMerge, 'hasUnmergedData'>;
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
    const { reader, accounts, activations, vaults, logins, cli, running, legacy, stepUp, events } = this.#deps;
    const { account, state, location, report } = reader.entry(accountId);
    assertAllowed(state, 'remove');
    if (deleteDir && legacy.hasUnmergedData(account.vaultDir))
      throw new DomainError('LEGACY_DATA_NOT_MERGED', { vaultDir: account.vaultDir });
    await running.assertIdle(accountId);
    await stepUp.verify(assertion, stepUpPurpose('delete', accountId));

    logins.cancel(accountId);
    if (deleteDir && report.loggedIn) await cli.logout(location).catch(() => {}); // best effort: the folder goes anyway
    accounts.remove(accountId);
    activations.forget(accountId);
    if (deleteDir) vaults.delete(account.vaultDir);
    events.publish({ type: 'AccountRemoved', accountId, deletedVault: deleteDir });
    return { ok: true, deletedDir: deleteDir };
  }
}
