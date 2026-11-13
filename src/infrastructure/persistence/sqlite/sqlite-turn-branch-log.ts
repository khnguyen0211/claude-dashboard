// TurnBranchLog in app.db (table `turn_branches`, migration v5): every turn branch the dashboard made or tried.
import type { TurnBranchAttempt, TurnBranchLog, TurnBranchOrigin } from '../../../application/ports/turn-branch-log.ts';
import type { SqliteDatabase } from './sqlite-database.ts';

interface Row {
  readonly project_id: string | null;
  readonly account_id: string | null;
  readonly source_session_id: string;
  readonly source_turn: number;
  readonly source_turns: number;
  readonly branch_point: string;
  readonly branch_session_id: string | null;
  readonly status: string;
  readonly error_code: string | null;
  readonly engine: string;
  readonly engine_version: string | null;
  readonly tool_version: string | null;
  readonly duration_ms: number | null;
  readonly created_at: string;
}

export class SqliteTurnBranchLog implements TurnBranchLog {
  readonly #db: SqliteDatabase;

  constructor(db: SqliteDatabase) {
    this.#db = db;
  }

  record(a: TurnBranchAttempt): number {
    return this.#db.run(
      `INSERT INTO turn_branches (project_id, account_id, source_session_id, source_turn, source_turns, branch_point, branch_session_id,
         status, error_code, engine, engine_version, tool_version, duration_ms, created_at)
       VALUES ($project, $account, $source, $turn, $turns, $point, $branch, $status, $error, $engine, $engineVersion, $toolVersion, $ms, $at)`,
      {
        project: a.projectId,
        account: a.accountId,
        source: a.sourceSessionId,
        turn: a.sourceTurn,
        turns: a.sourceTurns,
        point: a.branchPoint,
        branch: a.branchSessionId,
        status: a.status,
        error: a.errorCode,
        engine: a.engine,
        engineVersion: a.engineVersion,
        toolVersion: a.toolVersion,
        ms: a.durationMs,
        at: a.createdAt,
      },
    ).lastInsertRowid;
  }

  finish(id: number, status: 'opened' | 'open-failed', errorCode: string | null = null): void {
    this.#db.run('UPDATE turn_branches SET status = $status, error_code = $error WHERE id = $id', { id, status, error: errorCode });
  }

  originsOf(sessionIds: readonly string[]): Map<string, TurnBranchOrigin> {
    if (sessionIds.length === 0) return new Map();
    const rows = this.#db.all<Row>(
      `SELECT * FROM turn_branches WHERE branch_session_id IN (SELECT value FROM json_each($ids)) ORDER BY id`,
      { ids: JSON.stringify(sessionIds) },
    );
    return new Map(
      rows.map((r) => [
        r.branch_session_id as string,
        { sourceSessionId: r.source_session_id, sourceTurn: Number(r.source_turn), createdAt: r.created_at },
      ]),
    );
  }
}
