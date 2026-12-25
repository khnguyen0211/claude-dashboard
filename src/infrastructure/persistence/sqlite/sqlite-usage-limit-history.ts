// UsageLimitHistory in app.db (table `usage_limit_readings`, one row per limit of a reading; rows of one
// reading share `read_at`). Best effort like the audit log: failing to remember figures never fails the
// `/usage` read that produced them.
import type { LimitsReading, UsageLimitHistory } from '../../../application/ports/usage-limit-history.ts';
import type { UsageLimit, UsageLimitKind } from '../../../application/ports/usage-sources.ts';
import type { SqliteDatabase } from './sqlite-database.ts';

interface ReadingRow {
  readonly account_id: string;
  readonly read_at: string;
  readonly kind: string;
  readonly scope: string | null;
  readonly label: string;
  readonly percent: number;
  readonly resets_text: string | null;
  readonly resets_at: string | null;
}

const LATEST = `
SELECT r.* FROM usage_limit_readings r
JOIN (SELECT account_id, MAX(read_at) AS read_at FROM usage_limit_readings GROUP BY account_id) newest
  ON newest.account_id = r.account_id AND newest.read_at = r.read_at
ORDER BY r.id`;

const SINCE = `
SELECT * FROM usage_limit_readings WHERE account_id = $account AND read_at >= $from ORDER BY read_at, id`;

const toLimit = (r: ReadingRow): UsageLimit => ({
  label: r.label,
  kind: r.kind as UsageLimitKind,
  scope: r.scope,
  percent: r.percent,
  resetsText: r.resets_text,
  resetsAt: r.resets_at,
});

const sameFigures = (a: readonly UsageLimit[], b: readonly UsageLimit[]): boolean =>
  a.length === b.length &&
  a.every((l, i) => {
    const o = b[i] as UsageLimit;
    return l.kind === o.kind && l.scope === o.scope && l.label === o.label && l.percent === o.percent && l.resetsAt === o.resetsAt;
  });

export class SqliteUsageLimitHistory implements UsageLimitHistory {
  readonly #db: SqliteDatabase;

  constructor(db: SqliteDatabase) {
    this.#db = db;
  }

  record(accountId: string, reading: LimitsReading): void {
    if (!reading.limits.length) return;
    try {
      this.#db.transaction(() => {
        const previous = this.latest()[accountId];
        if (previous && sameFigures(previous.limits, reading.limits)) return;
        for (const l of reading.limits) {
          this.#db.run(
            `INSERT INTO usage_limit_readings (account_id, read_at, kind, scope, label, percent, resets_text, resets_at)
             VALUES ($account, $at, $kind, $scope, $label, $percent, $resetsText, $resetsAt)`,
            {
              account: accountId,
              at: reading.fetchedAt,
              kind: l.kind,
              scope: l.scope,
              label: l.label,
              percent: l.percent,
              resetsText: l.resetsText,
              resetsAt: l.resetsAt,
            },
          );
        }
      });
    } catch (err) {
      console.warn(`[usage history] could not record ${accountId}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  latest(): Record<string, LimitsReading> {
    const latest: Record<string, { fetchedAt: string; limits: UsageLimit[] }> = {};
    for (const row of this.#db.all<ReadingRow>(LATEST)) {
      const reading = (latest[row.account_id] ??= { fetchedAt: row.read_at, limits: [] });
      reading.limits.push(toLimit(row));
    }
    return latest;
  }

  since(accountId: string, from: Date): LimitsReading[] {
    const readings: { fetchedAt: string; limits: UsageLimit[] }[] = [];
    for (const row of this.#db.all<ReadingRow>(SINCE, { account: accountId, from: from.toISOString() })) {
      let reading = readings.at(-1);
      if (reading?.fetchedAt !== row.read_at) readings.push((reading = { fetchedAt: row.read_at, limits: [] }));
      reading.limits.push(toLimit(row));
    }
    return readings;
  }

  prune(before: Date): number {
    return this.#db.run('DELETE FROM usage_limit_readings WHERE read_at < $before', { before: before.toISOString() }).changes;
  }
}
