// Saved accounts (and the draft of the "connect account" popup). The active account is NOT stored:
// it is computed from who is logged in to ~/.claude (see domain/account/account-state.ts).
import type { Account } from '../../domain/account/account.ts';

export interface AccountRepository {
  /** Every account, drafts included, in stored order. */
  findAll(): Account[];
  findById(id: string): Account | null;
  /** Insert or replace (by id). */
  save(account: Account): void;
  remove(id: string): void;
}
