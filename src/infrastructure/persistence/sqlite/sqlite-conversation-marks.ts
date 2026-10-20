// ConversationMarks in app.db (table `conversation_marks`): the owner's ★ / hidden per conversation.
import { NO_MARK, type ConversationMark, type ConversationMarks } from '../../../application/ports/conversation-marks.ts';
import type { SqliteDatabase } from './sqlite-database.ts';

interface MarkRow {
  readonly session_id: string;
  readonly starred: number;
  readonly hidden: number;
}

const toMark = (r: MarkRow): ConversationMark => ({ starred: r.starred === 1, hidden: r.hidden === 1 });

export class SqliteConversationMarks implements ConversationMarks {
  readonly #db: SqliteDatabase;

  constructor(db: SqliteDatabase) {
    this.#db = db;
  }

  of(sessionIds: readonly string[]): Map<string, ConversationMark> {
    if (sessionIds.length === 0) return new Map();
    const rows = this.#db.all<MarkRow>(
      `SELECT session_id, starred, hidden FROM conversation_marks WHERE session_id IN (SELECT value FROM json_each($ids))`,
      { ids: JSON.stringify(sessionIds) },
    );
    return new Map(rows.map((r) => [r.session_id, toMark(r)]));
  }

  set(sessionId: string, change: Partial<ConversationMark>, at: string): ConversationMark {
    return this.#db.transaction(() => {
      const mark = { ...(this.of([sessionId]).get(sessionId) ?? NO_MARK), ...change };
      this.#db.run(
        `INSERT INTO conversation_marks (session_id, starred, hidden, updated_at) VALUES ($sid, $starred, $hidden, $at)
         ON CONFLICT(session_id) DO UPDATE SET starred = excluded.starred, hidden = excluded.hidden, updated_at = excluded.updated_at`,
        { sid: sessionId, starred: mark.starred ? 1 : 0, hidden: mark.hidden ? 1 : 0, at },
      );
      return mark;
    });
  }

  remove(sessionIds: readonly string[]): void {
    if (sessionIds.length === 0) return;
    this.#db.run(`DELETE FROM conversation_marks WHERE session_id IN (SELECT value FROM json_each($ids))`, {
      ids: JSON.stringify(sessionIds),
    });
  }
}
