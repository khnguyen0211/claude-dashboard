// AccountRepository in <data>/accounts.json: [{ id, configDir, draft?, profile? }]. The CLI and the
// server share the file, so it is re-read whenever its mtime changes (cache owned by the instance).
// configDir: "~/.claude-<id>" style (null = the default vault ~/.claude-<id>, accounts from before vaults).
// A broken file is APP_DATA_FILE_INVALID: never read as empty (saving would drop every account).
import type { AccountRepository } from '../../application/ports/account-repository.ts';
import { Account, isAccountId, type ProfileSnapshot } from '../../domain/account/account.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import { readAppDataFile } from './app-data-file.ts';
import { fileMtimeMs, writeJsonAtomic } from './json-file.ts';

interface StoredAccount {
  readonly id: string;
  readonly configDir: string | null;
  readonly draft?: true;
  readonly profile?: ProfileSnapshot;
}

/** Where vault folders are, as accounts.json writes them. */
export interface VaultPaths {
  expandHome(p: string): string;
  defaultVaultDir(accountId: string): string;
  /** "~/x" form of a path under home, or the path itself. */
  collapseHome(p: string): string;
}

/** A fresh install starts with one empty account slot (as before the repository existed). */
const DEFAULT_ACCOUNTS: readonly StoredAccount[] = [{ id: 'a', configDir: null }];

function isStoredAccount(value: unknown): value is StoredAccount {
  const v = value as StoredAccount | null;
  return Boolean(v && isAccountId(v.id) && (v.configDir === null || v.configDir === undefined || typeof v.configDir === 'string'));
}

export class JsonAccountRepository implements AccountRepository {
  readonly #file: string;
  readonly #paths: () => VaultPaths;
  #cache: { mtime: number; accounts: Account[] } | null = null;

  constructor(file: string, paths: () => VaultPaths) {
    this.#file = file;
    this.#paths = paths;
  }

  findAll(): Account[] {
    return [...this.#load()];
  }

  findById(id: string): Account | null {
    return this.#load().find((a) => a.id === id) ?? null;
  }

  save(account: Account): void {
    const accounts = this.#load();
    const index = accounts.findIndex((a) => a.id === account.id);
    this.#write(index < 0 ? [...accounts, account] : accounts.map((a, i) => (i === index ? account : a)));
  }

  remove(id: string): void {
    this.#write(this.#load().filter((a) => a.id !== id));
  }

  #load(): Account[] {
    const mtime = fileMtimeMs(this.#file);
    if (this.#cache && this.#cache.mtime === mtime) return this.#cache.accounts;
    const raw = readAppDataFile(this.#file) ?? DEFAULT_ACCOUNTS;
    if (!Array.isArray(raw) || !raw.every(isStoredAccount)) throw new DomainError('APP_DATA_FILE_INVALID', { file: this.#file });
    const paths = this.#paths();
    const accounts = raw.map(
      (s) =>
        new Account({
          id: s.id,
          vaultDir: s.configDir ? paths.expandHome(s.configDir) : paths.defaultVaultDir(s.id),
          draft: Boolean(s.draft),
          profile: s.profile ?? null,
        }),
    );
    this.#cache = { mtime, accounts };
    return accounts;
  }

  #write(accounts: Account[]): void {
    const paths = this.#paths();
    const stored: StoredAccount[] = accounts.map((a) => ({
      id: a.id,
      configDir: paths.collapseHome(a.vaultDir),
      ...(a.draft ? { draft: true as const } : {}),
      ...(a.profile ? { profile: a.profile } : {}),
    }));
    writeJsonAtomic(this.#file, stored);
    this.#cache = { mtime: fileMtimeMs(this.#file), accounts };
  }
}
