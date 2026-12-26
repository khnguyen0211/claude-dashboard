// The ONE module that loads node:sqlite (checked by depcruise): opens <data>/app.db, applies the PRAGMAs,
// runs the schema migrations and gives repositories statements + transactions. The server and the CLI each
// open it; WAL lets both use the file at once, busy_timeout makes a writer wait instead of failing.
// node:sqlite is experimental in Node 24: its one-time warning is silenced here only (every other warning
// still prints), so the `claude-switch` output stays clean without a flag on every `node` call.
// A file that cannot be opened, is corrupt, or has a newer schema is APP_DB_UNAVAILABLE: never replaced.
import fs from 'node:fs';
import path from 'node:path';
import type * as NodeSqlite from 'node:sqlite';
import type { DatabaseSync, SQLInputValue, StatementSync } from 'node:sqlite';
import { DomainError } from '../../../domain/shared/domain-error.ts';

/** One schema step; versions are 1, 2, 3… and a released step is never edited, only followed by a new one. */
export interface Migration {
  readonly version: number;
  readonly name: string;
  readonly sql: string;
}

/** Named parameters (`$id` in SQL, `{ id }` here) or positional ones (`?`). */
export type SqlParams = Readonly<Record<string, SQLInputValue>> | readonly SQLInputValue[];

type SqliteModule = typeof NodeSqlite;

let sqliteModule: SqliteModule | null = null;

function loadSqlite(): SqliteModule {
  if (sqliteModule) return sqliteModule;
  const emitWarning = process.emitWarning;
  process.emitWarning = function silenceSqliteWarning(warning: string | Error, ...rest: unknown[]) {
    const message = typeof warning === 'string' ? warning : warning.message;
    if (message.includes('SQLite is an experimental feature')) return;
    return (emitWarning as (...args: unknown[]) => void).call(process, warning, ...rest);
  } as typeof process.emitWarning;
  try {
    sqliteModule = process.getBuiltinModule('node:sqlite');
  } finally {
    process.emitWarning = emitWarning;
  }
  return sqliteModule;
}

const BUSY_TIMEOUT_MS = 5000;
const BUSY_RETRY_MS = 25;
const SQLITE_BUSY = 5;

/** Changing the journal mode does not wait like the other statements do: it answers "locked" at once. */
function whenFree(run: () => void): void {
  for (const end = Date.now() + BUSY_TIMEOUT_MS; ;) {
    try {
      return run();
    } catch (err) {
      if (((err as { errcode?: number }).errcode ?? 0) % 256 !== SQLITE_BUSY || Date.now() > end) throw err;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, BUSY_RETRY_MS);
    }
  }
}

export class SqliteDatabase {
  readonly file: string;
  readonly #db: DatabaseSync;
  readonly #statements = new Map<string, StatementSync>();

  private constructor(file: string, db: DatabaseSync) {
    this.file = file;
    this.#db = db;
  }

  /** Opens (creating it if missing) and migrates; `:memory:` for a throwaway database. */
  static open(file: string, migrations: readonly Migration[]): SqliteDatabase {
    let db: DatabaseSync;
    try {
      if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
      db = new (loadSqlite().DatabaseSync)(file, { enableForeignKeyConstraints: true, timeout: BUSY_TIMEOUT_MS });
    } catch (err) {
      throw new DomainError('APP_DB_UNAVAILABLE', { file, problem: 'cannot-open' }, { cause: err });
    }
    const database = new SqliteDatabase(file, db);
    try {
      if (file !== ':memory:') whenFree(() => db.exec('PRAGMA journal_mode = WAL'));
      db.exec('PRAGMA synchronous = FULL');
      database.#migrate(migrations);
    } catch (err) {
      database.close();
      if (DomainError.is(err)) throw err;
      throw new DomainError('APP_DB_UNAVAILABLE', { file, problem: 'cannot-open' }, { cause: err });
    }
    return database;
  }

  /** Schema version stored in the file (PRAGMA user_version). */
  get schemaVersion(): number {
    return Number(this.get<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0);
  }

  run(sql: string, params: SqlParams = []): { changes: number; lastInsertRowid: number } {
    const result = this.#call(sql, params, 'run') as { changes: number | bigint; lastInsertRowid: number | bigint };
    return { changes: Number(result.changes), lastInsertRowid: Number(result.lastInsertRowid) };
  }

  /** First row, or undefined. Rows are plain objects keyed by column name. */
  get<T>(sql: string, params: SqlParams = []): T | undefined {
    return this.#call(sql, params, 'get') as T | undefined;
  }

  all<T>(sql: string, params: SqlParams = []): T[] {
    return this.#call(sql, params, 'all') as T[];
  }

  /** Runs `fn` atomically: every write commits, or none does if it throws. Nested calls join the outer one. */
  transaction<T>(fn: () => T): T {
    if (this.#db.isTransaction) return fn();
    this.#db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.#db.exec('COMMIT');
      return result;
    } catch (err) {
      this.#db.exec('ROLLBACK');
      throw err;
    }
  }

  /** Releases the file (Windows keeps it locked while open). Safe to call twice. */
  close(): void {
    if (!this.#db.isOpen) return;
    this.#statements.clear();
    this.#db.close();
  }

  #call(sql: string, params: SqlParams, method: 'run' | 'get' | 'all'): unknown {
    let statement = this.#statements.get(sql);
    if (!statement) {
      statement = this.#db.prepare(sql);
      this.#statements.set(sql, statement);
    }
    const call = statement[method] as (...args: unknown[]) => unknown;
    const result = Array.isArray(params) ? call.apply(statement, params) : call.call(statement, params);
    // node:sqlite rows have a null prototype: hand out plain objects
    if (method === 'all') return (result as object[]).map((row) => ({ ...row }));
    if (method === 'get') return result === undefined ? undefined : { ...(result as object) };
    return result;
  }

  #migrate(migrations: readonly Migration[]): void {
    const steps = [...migrations].sort((a, b) => a.version - b.version);
    steps.forEach((step, i) => {
      if (step.version !== i + 1) throw new Error(`migration versions must be 1..n, got ${step.version} at ${i + 1}`);
    });
    const current = this.schemaVersion;
    if (current > steps.length) throw new DomainError('APP_DB_UNAVAILABLE', { file: this.file, problem: 'newer-schema' });
    for (const step of steps.slice(current)) {
      this.transaction(() => {
        // The other process (server or CLI) may have run it while this one waited for the write lock
        if (this.schemaVersion >= step.version) return;
        this.#db.exec(step.sql);
        this.#db.exec(`PRAGMA user_version = ${step.version}`);
      });
    }
  }
}
