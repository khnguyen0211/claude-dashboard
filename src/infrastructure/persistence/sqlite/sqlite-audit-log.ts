// Audit log of sensitive operations in app.db (table `audit_events`), replacing audit.jsonl: one row per
// DomainEvent with its time and pid. Facts only (ids, counts), never a token. Best effort: failing to
// record never fails the operation it records.
import type { DomainEvent } from '../../../application/ports/event-bus.ts';
import type { SqliteDatabase } from './sqlite-database.ts';

/** The account an event is about, for filtering (the full event stays in `payload`). */
export function auditAccountOf(event: { readonly type: string; readonly accountId?: unknown; readonly to?: unknown }): string | null {
  if (typeof event.accountId === 'string') return event.accountId;
  return event.type === 'AccountSwitched' && typeof event.to === 'string' ? event.to : null;
}

export class SqliteAuditLog {
  readonly #db: SqliteDatabase;
  readonly #now: () => Date;

  constructor(db: SqliteDatabase, now: () => Date = () => new Date()) {
    this.#db = db;
    this.#now = now;
  }

  record(event: DomainEvent): void {
    try {
      this.#db.run(
        'INSERT INTO audit_events (at, pid, type, account_id, project_id, payload) VALUES ($at, $pid, $type, $account, $project, $payload)',
        {
          at: this.#now().toISOString(),
          pid: process.pid,
          type: event.type,
          account: auditAccountOf(event),
          project: 'projectId' in event ? event.projectId : null,
          payload: JSON.stringify(event),
        },
      );
    } catch (err) {
      console.warn(`[audit] could not record ${event.type}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}
