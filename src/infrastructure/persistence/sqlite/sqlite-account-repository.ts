// AccountRepository in app.db (table `accounts`). Replaces accounts.json: same contract (stored order,
// drafts, "~/" vault paths), read fresh on every call so the CLI and the server always agree.
// Unlike accounts.json, a fresh install starts EMPTY (no default "a" slot: plan 04 §4 m1).
import type { AccountRepository } from '../../../application/ports/account-repository.ts';
import { Account, type ProfileSnapshot } from '../../../domain/account/account.ts';
import type { VaultPaths } from '../vault-paths.ts';
import type { SqliteDatabase } from './sqlite-database.ts';

interface AccountRow {
  readonly id: string;
  readonly vault_dir: string;
  readonly draft: number;
  readonly account_uuid: string | null;
  readonly email: string | null;
  readonly display_name: string | null;
  readonly organization_name: string | null;
  readonly subscription_type: string | null;
  readonly rate_limit_tier: string | null;
  readonly created_at: string | null;
}

const UPSERT = `
INSERT INTO accounts (id, vault_dir, draft, account_uuid, email, display_name, organization_name,
                      subscription_type, rate_limit_tier, created_at, position)
VALUES ($id, $vault_dir, $draft, $account_uuid, $email, $display_name, $organization_name,
        $subscription_type, $rate_limit_tier, $created_at, (SELECT COALESCE(MAX(position), 0) + 1 FROM accounts))
ON CONFLICT(id) DO UPDATE SET
  vault_dir = excluded.vault_dir, draft = excluded.draft, account_uuid = excluded.account_uuid,
  email = excluded.email, display_name = excluded.display_name, organization_name = excluded.organization_name,
  subscription_type = excluded.subscription_type, rate_limit_tier = excluded.rate_limit_tier,
  created_at = excluded.created_at`;

export class SqliteAccountRepository implements AccountRepository {
  readonly #db: SqliteDatabase;
  readonly #paths: () => VaultPaths;

  constructor(db: SqliteDatabase, paths: () => VaultPaths) {
    this.#db = db;
    this.#paths = paths;
  }

  findAll(): Account[] {
    return this.#db.all<AccountRow>('SELECT * FROM accounts ORDER BY position').map((row) => this.#toAccount(row));
  }

  findById(id: string): Account | null {
    const row = this.#db.get<AccountRow>('SELECT * FROM accounts WHERE id = $id', { id });
    return row ? this.#toAccount(row) : null;
  }

  save(account: Account): void {
    const p = account.profile;
    this.#db.run(UPSERT, {
      id: account.id,
      vault_dir: this.#paths().collapseHome(account.vaultDir),
      draft: account.draft ? 1 : 0,
      account_uuid: p?.accountUuid ?? null,
      email: p?.email ?? null,
      display_name: p?.displayName ?? null,
      organization_name: p?.organizationName ?? null,
      subscription_type: p?.subscriptionType ?? null,
      rate_limit_tier: p?.rateLimitTier ?? null,
      created_at: account.createdAt,
    });
  }

  remove(id: string): void {
    this.#db.run('DELETE FROM accounts WHERE id = $id', { id });
  }

  #toAccount(row: AccountRow): Account {
    const profile: ProfileSnapshot | null = row.account_uuid
      ? {
          accountUuid: row.account_uuid,
          email: row.email,
          displayName: row.display_name,
          organizationName: row.organization_name,
          subscriptionType: row.subscription_type,
          rateLimitTier: row.rate_limit_tier,
        }
      : null;
    return new Account({
      id: row.id,
      vaultDir: this.#paths().expandHome(row.vault_dir),
      draft: row.draft === 1,
      profile,
      createdAt: row.created_at,
    });
  }
}
