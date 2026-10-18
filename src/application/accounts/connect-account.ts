// The "connect account" popup: a draft account with a fresh vault, a web login into it, then Save
// (only when logged in as a Claude account not already in the dashboard) or Cancel.
import { Account } from '../../domain/account/account.ts';
import { assertAllowed } from '../../domain/account/account-policy.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { AccountRepository } from '../ports/account-repository.ts';
import type { ClaudeConfigs, VaultStorage } from '../ports/claude-configs.ts';
import type { ClaudeLogins } from '../ports/claude-logins.ts';
import type { EventPublisher } from '../ports/event-bus.ts';
import { snapshotOf, type AccountReader, type AccountView } from './account-reader.ts';

export interface ConnectAccountDeps {
  readonly accounts: AccountRepository;
  readonly reader: AccountReader;
  readonly configs: ClaudeConfigs;
  readonly vaults: VaultStorage;
  readonly logins: ClaudeLogins;
  readonly events: EventPublisher;
  readonly now?: () => Date;
}

export class ConnectAccount {
  readonly #deps: ConnectAccountDeps;

  constructor(deps: ConnectAccountDeps) {
    this.#deps = deps;
  }

  /** New draft "acc-N" whose vault folder does not exist yet (so discarding never touches old data). */
  startDraft(): { id: string; log: string[] } {
    const { accounts, configs, vaults } = this.#deps;
    const taken = new Set(accounts.findAll().map((a) => a.id));
    let n = 1;
    while (taken.has(`acc-${n}`) || vaults.exists(configs.defaultVaultDir(`acc-${n}`))) n++;
    const id = `acc-${n}`;
    const vaultDir = configs.defaultVaultDir(id);
    vaults.create(vaultDir);
    accounts.save(new Account({ id, vaultDir, draft: true }));
    return { id, log: [`dir   ${vaultDir}`] };
  }

  /** Save a draft logged in with a Claude account that is not in the dashboard yet. */
  commit(accountId: string): AccountView {
    const { accounts, reader, events } = this.#deps;
    const entry = reader.entry(accountId);
    assertAllowed(entry.state, 'commit');
    const view = reader.view(entry);
    if (!view.connected) throw new DomainError('DRAFT_NOT_CONNECTED');
    const duplicate = reader.entries().some((e) => !e.account.draft && e.account.accountUuid === view.accountUuid);
    if (duplicate) throw new DomainError('DUPLICATE_ACCOUNT', { email: view.email ?? '' });
    const savedAt = (this.#deps.now?.() ?? new Date()).toISOString();
    accounts.save(entry.account.withProfile(snapshotOf(view)).committed(savedAt));
    events.publish({ type: 'AccountConnected', accountId });
    return reader.view(reader.entry(accountId));
  }

  /** Cancel the popup: stop its login, forget the draft, delete the vault it created. */
  discard(accountId: string): void {
    const { accounts, reader, vaults, logins } = this.#deps;
    const { account, state } = reader.entry(accountId);
    assertAllowed(state, 'discard');
    logins.cancel(accountId);
    accounts.remove(accountId);
    vaults.delete(account.vaultDir);
  }

  /** Startup: drafts left by a closed tab or a restart. */
  discardAll(): void {
    for (const account of this.#deps.accounts.findAll().filter((a) => a.draft)) this.discard(account.id);
  }
}
