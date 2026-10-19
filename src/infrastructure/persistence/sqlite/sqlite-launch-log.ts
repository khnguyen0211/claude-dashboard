// LaunchLog in app.db (table `launches`): every terminal the dashboard opened for a project.
import type { Launch, LaunchLog, LaunchMode } from '../../../application/ports/launch-log.ts';
import type { SqliteDatabase } from './sqlite-database.ts';

interface LaunchRow {
  readonly project_id: string | null;
  readonly account_id: string | null;
  readonly session_id: string;
  readonly mode: string;
  readonly cwd: string;
  readonly launched_at: string;
}

const LAST_BY_PROJECT = `
SELECT l.* FROM launches l
JOIN (SELECT project_id, MAX(id) AS id FROM launches WHERE project_id IS NOT NULL GROUP BY project_id) newest
  ON newest.id = l.id`;

export class SqliteLaunchLog implements LaunchLog {
  readonly #db: SqliteDatabase;

  constructor(db: SqliteDatabase) {
    this.#db = db;
  }

  record(l: Launch): void {
    this.#db.run(
      `INSERT INTO launches (project_id, account_id, session_id, mode, cwd, launched_at)
       VALUES ($project, $account, $session, $mode, $cwd, $at)`,
      { project: l.projectId, account: l.accountId, session: l.sessionId, mode: l.mode, cwd: l.cwd, at: l.launchedAt },
    );
  }

  lastByProject(): Map<string, Launch> {
    const rows = this.#db.all<LaunchRow>(LAST_BY_PROJECT);
    return new Map(
      rows.map((r) => [
        r.project_id as string,
        {
          projectId: r.project_id,
          accountId: r.account_id,
          sessionId: r.session_id,
          mode: r.mode as LaunchMode,
          cwd: r.cwd,
          launchedAt: r.launched_at,
        },
      ]),
    );
  }
}
