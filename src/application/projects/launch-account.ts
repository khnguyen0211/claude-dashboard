// Which account a project is opened with (plans/16): the machine's account by default (the live ~/.claude), or another
// connected account in a terminal of its own, running side by side. That one works in its own config folder: its token stays
// where it is (never moved, never copied), and the folder is first made to share the owner's setup (AccountWorkspaces).
import { assertAllowed } from '../../domain/account/account-policy.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { AccountReader } from '../accounts/account-reader.ts';
import type { AccountWorkspaces } from '../ports/account-workspaces.ts';
import type { ClaudeConfigLocation } from '../ports/claude-config-location.ts';
import type { LegacyConfigMerge } from '../ports/legacy-config-merge.ts';
import type { MachineLockPort } from '../ports/machine-lock.ts';
import type { ConfigOwner } from '../ports/project-memory.ts';
import type { TerminalTarget } from '../ports/terminal-launcher.ts';

export interface LaunchAccount {
  /** null = ~/.claude is logged in as an account not saved in the dashboard. */
  readonly accountId: string | null;
  readonly email: string;
  readonly target: TerminalTarget;
  /** The account's own config folder when it runs next to the machine's account; null = the machine's account. */
  readonly ownConfig: ClaudeConfigLocation | null;
}

export interface LaunchAccountsDeps {
  /** Who ~/.claude belongs to (AccountReader.configOwner). */
  readonly owner: () => ConfigOwner;
  readonly reader: Pick<AccountReader, 'entry'>;
  readonly legacy: Pick<LegacyConfigMerge, 'hasUnmergedData' | 'settleEmpty'>;
  readonly workspaces: AccountWorkspaces;
  readonly lock: Pick<MachineLockPort, 'acquire'>;
}

export class LaunchAccounts {
  readonly #deps: LaunchAccountsDeps;

  constructor(deps: LaunchAccountsDeps) {
    this.#deps = deps;
  }

  /** The account to open with; `accountId` null = the machine's. Read-only: refuses before anything is written. */
  resolve(accountId: string | null): LaunchAccount {
    const owner = this.#deps.owner();
    if (accountId === null || accountId === owner.id) return this.#machine(owner);
    const { account, state, location } = this.#deps.reader.entry(accountId);
    assertAllowed(state, 'openProject');
    // Merging a folder from before the vaults is only safe with every session closed: a switch does it (B7)
    if (this.#deps.legacy.hasUnmergedData(account.vaultDir))
      throw new DomainError('LEGACY_DATA_NOT_MERGED', { vaultDir: account.vaultDir });
    return {
      accountId,
      email: account.label,
      target: { id: accountId, envConfigDir: location.envConfigDir, profile: { email: account.label } },
      ownConfig: location,
    };
  }

  /** Right before the terminal opens. The lock keeps a switch (dashboard or CLI) away from the same files. */
  prepare({ accountId, ownConfig }: LaunchAccount): void {
    if (!ownConfig || accountId === null) return;
    const handle = this.#deps.lock.acquire(`prepare ${accountId}`);
    try {
      this.#deps.legacy.settleEmpty(ownConfig.dir);
      this.#deps.workspaces.prepare(ownConfig, accountId);
    } finally {
      handle.release();
    }
  }

  #machine(owner: ConfigOwner): LaunchAccount {
    if (!owner.email) throw new DomainError('NO_ACTIVE_ACCOUNT');
    return {
      accountId: owner.id === 'live' ? null : owner.id,
      email: owner.email,
      target: { id: owner.id, envConfigDir: null, profile: { email: owner.email } },
      ownConfig: null,
    };
  }
}
