// ProjectRegistry (projects with project-shared memory enabled from the dashboard) in app.db, table
// `memory_shares`, replacing shared-memory-projects.json. Same behaviour; one row per folder compared the
// Windows way (pathKey), so two spellings of a folder are one entry.
import type { ProjectRegistry } from '../../../application/ports/project-memory.ts';
import { pathKey } from '../../system/path-key.ts';
import type { SqliteDatabase } from './sqlite-database.ts';

export class SqliteMemoryShareRegistry implements ProjectRegistry {
  readonly #db: SqliteDatabase;
  readonly #now: () => Date;

  constructor(db: SqliteDatabase, now: () => Date = () => new Date()) {
    this.#db = db;
    this.#now = now;
  }

  /** Roots in the order they were enabled. */
  list(): string[] {
    return this.#db.all<{ path: string }>('SELECT path FROM memory_shares ORDER BY rowid').map((r) => r.path);
  }

  add(root: string): void {
    this.#db.run('INSERT INTO memory_shares (path_key, path, enabled_at) VALUES ($key, $path, $at) ON CONFLICT(path_key) DO NOTHING', {
      key: pathKey(root),
      path: root,
      at: this.#now().toISOString(),
    });
  }

  remove(root: string): void {
    this.#db.run('DELETE FROM memory_shares WHERE path_key = $key', { key: pathKey(root) });
  }
}
