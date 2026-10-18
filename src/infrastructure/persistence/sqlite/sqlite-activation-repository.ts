// ActivationRepository in app.db (table `activations`, one row per account, removed with the account).
// Replaces session-activations.json.
import type { Activation, ActivationRepository } from '../../../application/ports/activation-repository.ts';
import type { SqliteDatabase } from './sqlite-database.ts';

export class SqliteActivationRepository implements ActivationRepository {
  readonly #db: SqliteDatabase;

  constructor(db: SqliteDatabase) {
    this.#db = db;
  }

  get(accountId: string): Activation | null {
    const row = this.#db.get<Activation>('SELECT at, model, reply FROM activations WHERE account_id = $id', { id: accountId });
    return row ? { at: row.at, model: row.model, reply: row.reply } : null;
  }

  record(accountId: string, activation: Activation): void {
    this.#db.run(
      `INSERT INTO activations (account_id, at, model, reply) VALUES ($id, $at, $model, $reply)
       ON CONFLICT(account_id) DO UPDATE SET at = excluded.at, model = excluded.model, reply = excluded.reply`,
      { id: accountId, at: activation.at, model: activation.model, reply: activation.reply },
    );
  }

  forget(accountId: string): void {
    this.#db.run('DELETE FROM activations WHERE account_id = $id', { id: accountId });
  }
}
