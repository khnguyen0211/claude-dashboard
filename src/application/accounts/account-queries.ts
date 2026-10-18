// Queries of the account list:
// - list: saved accounts that have connected at least once, the active one first. Also refreshes each
//   stored profile snapshot from Claude's live profile (plan upgrades, name changes…).
// - saved / savedEmails / find: what the `claude-switch` CLI lists, completes and looks up.
// - status: one account, drafts included (the "connect account" popup polls its draft).
import { sameProfile } from '../../domain/account/account.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { AccountRepository } from '../ports/account-repository.ts';
import { snapshotOf, type AccountEntry, type AccountReader, type AccountView } from './account-reader.ts';

export interface AccountQueriesDeps {
  readonly reader: AccountReader;
  readonly accounts: AccountRepository;
}

const isActive = (v: AccountView): number => Number(v.state === 'active');

export class AccountQueries {
  readonly #deps: AccountQueriesDeps;

  constructor(deps: AccountQueriesDeps) {
    this.#deps = deps;
  }

  list(): AccountView[] {
    const { reader, accounts } = this.#deps;
    const views: AccountView[] = [];
    for (const entry of this.#savedEntries()) {
      const view = reader.view(entry);
      if (!view.accountUuid) continue; // never connected: no Claude identity to show
      if (view.connected && !sameProfile(snapshotOf(view), entry.account.profile)) {
        accounts.save(entry.account.withProfile(snapshotOf(view)));
      }
      views.push(view);
    }
    return views.sort((a, b) => isActive(b) - isActive(a));
  }

  /** Every saved account in stored order, never-connected ones included: the CLI list. */
  saved(): AccountView[] {
    return this.#savedEntries().map((e) => this.#deps.reader.view(e));
  }

  /** The remembered email of every saved account: the CLI's tab completion. */
  savedEmails(): string[] {
    return this.#savedEntries().flatMap((e) => (e.account.profile?.email ? [e.account.profile.email] : []));
  }

  status(accountId: string): AccountView {
    return this.#deps.reader.view(this.#deps.reader.entry(accountId));
  }

  /** A saved account by id, exact email, or a unique part of the email (case-insensitive): the CLI argument. */
  find(query: string): AccountView {
    const q = query.trim().toLowerCase();
    const saved = this.#savedEntries();
    const email = (e: AccountEntry) => (e.account.profile?.email ?? '').toLowerCase();
    const byId = saved.find((e) => e.account.id.toLowerCase() === q);
    const exact = saved.filter((e) => email(e) === q);
    const matches = byId ? [byId] : exact.length ? exact : saved.filter((e) => q && email(e).includes(q));
    if (matches.length === 1) return this.#deps.reader.view(matches[0] as AccountEntry);
    const known = saved.map((e) => e.account.label).join(', ');
    throw new DomainError(matches.length ? 'ACCOUNT_QUERY_AMBIGUOUS' : 'ACCOUNT_QUERY_NO_MATCH', { query, known });
  }

  #savedEntries(): AccountEntry[] {
    return this.#deps.reader.entries().filter((e) => !e.account.draft);
  }
}
