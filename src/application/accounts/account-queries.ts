// Queries of the account list:
// - list: saved accounts that have connected at least once, the active one first. Also refreshes each
//   stored profile snapshot from Claude's live profile (plan upgrades, name changes…).
// - status: one account, drafts included (the "connect account" popup polls its draft).
import { sameProfile } from '../../domain/account/account.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { AccountRepository } from '../ports/account-repository.ts';
import { snapshotOf, type AccountReader, type AccountView } from './account-reader.ts';

export class AccountQueries {
  readonly #reader: AccountReader;
  readonly #accounts: AccountRepository;

  constructor({ reader, accounts }: { reader: AccountReader; accounts: AccountRepository }) {
    this.#reader = reader;
    this.#accounts = accounts;
  }

  list(): AccountView[] {
    const views: AccountView[] = [];
    for (const entry of this.#reader.entries()) {
      if (entry.account.draft) continue;
      const view = this.#reader.view(entry);
      if (!view.everConnected) continue; // never connected: nothing to show
      if (view.connected && !sameProfile(snapshotOf(view), entry.account.profile)) {
        this.#accounts.save(entry.account.withProfile(snapshotOf(view)));
      }
      views.push(view);
    }
    return views.sort((a, b) => Number(b.isActive) - Number(a.isActive));
  }

  status(accountId: string): AccountView {
    return this.#reader.view(this.#reader.entry(accountId));
  }

  /** A saved account by id, exact email, or a unique part of the email (case-insensitive): the CLI argument. */
  find(query: string): AccountView {
    const q = query.trim().toLowerCase();
    const saved = this.#reader.entries().filter((e) => !e.account.draft);
    const email = (e: (typeof saved)[number]) => (e.account.profile?.email ?? '').toLowerCase();
    const byId = saved.find((e) => e.account.id.toLowerCase() === q);
    const exact = saved.filter((e) => email(e) === q);
    const matches = byId ? [byId] : exact.length ? exact : saved.filter((e) => q && email(e).includes(q));
    if (matches.length === 1) return this.#reader.view(matches[0] as (typeof saved)[number]);
    const known = saved.map((e) => e.account.label).join(', ');
    throw new DomainError(matches.length ? 'ACCOUNT_QUERY_AMBIGUOUS' : 'ACCOUNT_QUERY_NO_MATCH', { query, known });
  }
}
