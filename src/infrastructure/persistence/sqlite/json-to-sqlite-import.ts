// One-time move of the JSON state into app.db (plan 04 T0.9), run by the server AND the CLI at startup,
// after the legacy app-folder migration and before anything reads state. Lossless and idempotent:
//   - a file is imported only into an EMPTY table; otherwise it is left alone and reported (never merged)
//   - all files go in ONE transaction, read back and compared before commit (mismatch = rollback,
//     APP_DB_IMPORT_FAILED); a broken accounts.json stops the startup (APP_DATA_FILE_INVALID)
//   - only after the commit, each imported file is renamed *.imported-into-app-db.* (kept, never deleted);
//     a rename that fails leaves the file, and the next startup skips it (its table is not empty any more)
import fs from 'node:fs';
import path from 'node:path';
import type { Activation } from '../../../application/ports/activation-repository.ts';
import type { Account } from '../../../domain/account/account.ts';
import { DomainError } from '../../../domain/shared/domain-error.ts';
import type { VaultPaths } from '../vault-paths.ts';
import { readLegacyAccounts, readLegacyActivations, readLegacyAuditLines, readLegacyMemoryShares } from './legacy-json-state.ts';
import { SqliteAccountRepository } from './sqlite-account-repository.ts';
import { SqliteActivationRepository } from './sqlite-activation-repository.ts';
import { auditAccountOf } from './sqlite-audit-log.ts';
import type { SqliteDatabase } from './sqlite-database.ts';
import { SqliteMemoryShareRegistry } from './sqlite-memory-share-registry.ts';

export interface JsonStateFiles {
  readonly accountsFile: string;
  readonly dataDir: string;
}

export interface ImportReport {
  /** Files moved into app.db (and renamed). */
  readonly imported: string[];
  /** Files left alone because app.db already holds that data. */
  readonly skipped: string[];
  /** Imported, but could not be renamed (harmless: skipped next time). */
  readonly notRenamed: string[];
}

export const importedName = (file: string): string => {
  const ext = path.extname(file);
  return path.join(path.dirname(file), `${path.basename(file, ext)}.imported-into-app-db${ext}`);
};

const isEmpty = (db: SqliteDatabase, table: string) => !db.get(`SELECT 1 AS x FROM ${table} LIMIT 1`);

/** The fields app.db keeps, in a fixed order: old files may order keys differently or omit null ones. */
const accountFacts = (a: Account) => {
  const p = a.profile;
  const profile =
    p && [p.accountUuid, p.email, p.displayName, p.organizationName, p.subscriptionType, p.rateLimitTier].map((v) => v ?? null);
  return JSON.stringify([a.id, a.vaultDir, a.draft, a.createdAt, profile]);
};
const activationFacts = (a: Activation | null) => JSON.stringify(a && [a.at, a.model, a.reply]);

export function importJsonState(db: SqliteDatabase, files: JsonStateFiles, paths: () => VaultPaths): ImportReport {
  const sources = {
    accounts: files.accountsFile,
    activations: path.join(files.dataDir, 'session-activations.json'),
    memory: path.join(files.dataDir, 'shared-memory-projects.json'),
    audit: path.join(files.dataDir, 'audit.jsonl'),
  };
  const tables = { accounts: 'accounts', activations: 'activations', memory: 'memory_shares', audit: 'audit_events' } as const;
  const present = (Object.keys(sources) as Array<keyof typeof sources>).filter((k) => fs.existsSync(sources[k]));
  const todo = present.filter((k) => isEmpty(db, tables[k]));
  const skipped = present.filter((k) => !todo.includes(k)).map((k) => sources[k]);
  if (!todo.length) return { imported: [], skipped, notRenamed: [] };

  const accounts = new SqliteAccountRepository(db, paths);
  const legacyAccounts = todo.includes('accounts') ? readLegacyAccounts(sources.accounts, paths()) : []; // broken = stop here
  db.transaction(() => {
    for (const account of legacyAccounts) accounts.save(account);
    const mismatch = (key: keyof typeof sources) => new DomainError('APP_DB_IMPORT_FAILED', { file: sources[key] });

    if (todo.includes('accounts')) {
      const back = accounts.findAll();
      const same =
        back.length === legacyAccounts.length && legacyAccounts.every((a, i) => accountFacts(a) === accountFacts(back[i] as Account));
      if (!same) throw mismatch('accounts');
    }
    if (todo.includes('activations')) {
      const repo = new SqliteActivationRepository(db);
      const known = new Set(accounts.findAll().map((a) => a.id));
      const legacy = [...readLegacyActivations(sources.activations)].filter(([id]) => known.has(id)); // removed accounts: dropped
      for (const [id, activation] of legacy) repo.record(id, activation);
      if (!legacy.every(([id, a]) => activationFacts(repo.get(id)) === activationFacts(a))) throw mismatch('activations');
    }
    if (todo.includes('memory')) {
      const registry = new SqliteMemoryShareRegistry(db);
      for (const root of readLegacyMemoryShares(sources.memory)) registry.add(root);
    }
    if (todo.includes('audit')) {
      const lines = readLegacyAuditLines(sources.audit);
      for (const { at, pid, event } of lines) {
        db.run(
          'INSERT INTO audit_events (at, pid, type, account_id, project_id, payload) VALUES ($at, $pid, $type, $account, NULL, $payload)',
          { at, pid, type: event.type, account: auditAccountOf(event), payload: JSON.stringify(event) },
        );
      }
      if (db.get<{ n: number }>('SELECT COUNT(*) AS n FROM audit_events')?.n !== lines.length) throw mismatch('audit');
    }
  });

  const imported = todo.map((k) => sources[k]);
  const notRenamed: string[] = [];
  for (const file of imported) {
    try {
      fs.renameSync(file, importedName(file));
    } catch {
      notRenamed.push(file);
    }
  }
  return { imported, skipped, notRenamed };
}
