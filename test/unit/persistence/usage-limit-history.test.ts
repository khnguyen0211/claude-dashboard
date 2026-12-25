// Usage limit history (plan 04 T0.8): only successful readings, a repeat of the same figures is not a new
// row, the latest reading per account, removed with the account, old readings pruned.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { UsageLimit } from '../../../src/application/ports/usage-sources.ts';
import { MIGRATIONS } from '../../../src/infrastructure/persistence/sqlite/migrations.ts';
import { SqliteDatabase } from '../../../src/infrastructure/persistence/sqlite/sqlite-database.ts';
import { SqliteUsageLimitHistory } from '../../../src/infrastructure/persistence/sqlite/sqlite-usage-limit-history.ts';

function setup(t: { after: (fn: () => void) => void }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-usage-history-'));
  const db = SqliteDatabase.open(path.join(dir, 'app.db'), MIGRATIONS);
  t.after(() => {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  for (const id of ['a', 'b']) db.run("INSERT INTO accounts (id, vault_dir, position) VALUES ($id, '~/x', 1)", { id });
  return { db, history: new SqliteUsageLimitHistory(db) };
}

const limit = (kind: 'session' | 'week', percent: number, scope: string | null = null): UsageLimit => ({
  label: kind === 'session' ? 'Current session' : 'Current week (all models)',
  kind,
  scope,
  percent,
  resetsText: 'Oct 18, 5pm',
  resetsAt: '2026-10-18T10:00:00.000Z',
});

test('the latest reading per account, a repeat of the same figures adds nothing', (t) => {
  const { db, history } = setup(t);
  history.record('a', { fetchedAt: '2026-10-18T01:00:00.000Z', limits: [limit('session', 6), limit('week', 40)] });
  history.record('a', { fetchedAt: '2026-10-18T01:01:30.000Z', limits: [limit('session', 6), limit('week', 40)] }); // cache hit / same
  history.record('a', { fetchedAt: '2026-10-18T02:00:00.000Z', limits: [limit('session', 60), limit('week', 41)] });
  history.record('b', { fetchedAt: '2026-10-18T03:00:00.000Z', limits: [limit('session', 1)] });
  history.record('b', { fetchedAt: '2026-10-18T04:00:00.000Z', limits: [] }); // nothing to remember

  assert.equal(db.get<{ n: number }>('SELECT COUNT(*) AS n FROM usage_limit_readings')?.n, 5);
  const latest = history.latest();
  assert.deepEqual(Object.keys(latest).sort(), ['a', 'b']);
  assert.equal(latest.a?.fetchedAt, '2026-10-18T02:00:00.000Z');
  assert.deepEqual(
    latest.a?.limits.map((l) => [l.kind, l.percent]),
    [
      ['session', 60],
      ['week', 41],
    ],
  );
  assert.deepEqual(latest.b?.limits[0], limit('session', 1));
});

test('since: one account, from a moment on, oldest first (plan 11 row 4)', (t) => {
  const { history } = setup(t);
  history.record('a', { fetchedAt: '2026-10-10T00:00:00.000Z', limits: [limit('session', 90)] }); // before the moment asked for
  history.record('a', { fetchedAt: '2026-10-18T02:00:00.000Z', limits: [limit('session', 20), limit('week', 41)] });
  history.record('a', { fetchedAt: '2026-10-18T03:00:00.000Z', limits: [limit('session', 35), limit('week', 42)] });
  history.record('b', { fetchedAt: '2026-10-18T02:30:00.000Z', limits: [limit('session', 7)] });
  assert.deepEqual(
    history.since('a', new Date('2026-10-12T00:00:00.000Z')).map((r) => [r.fetchedAt, r.limits.map((l) => l.percent)]),
    [
      ['2026-10-18T02:00:00.000Z', [20, 41]],
      ['2026-10-18T03:00:00.000Z', [35, 42]],
    ],
  );
  assert.deepEqual(history.since('gone', new Date(0)), []);
});

test('removed with the account; old readings pruned; a failure never throws', (t) => {
  const { db, history } = setup(t);
  history.record('a', { fetchedAt: '2026-09-01T00:00:00.000Z', limits: [limit('session', 5)] });
  history.record('a', { fetchedAt: '2026-10-18T00:00:00.000Z', limits: [limit('session', 9)] });
  history.record('b', { fetchedAt: '2026-10-18T00:00:00.000Z', limits: [limit('session', 7)] });
  assert.equal(history.prune(new Date('2026-09-18T00:00:00.000Z')), 1);
  db.run("DELETE FROM accounts WHERE id = 'b'");
  assert.deepEqual(Object.keys(history.latest()), ['a']);

  const warn = console.warn;
  console.warn = () => {};
  try {
    history.record('gone', { fetchedAt: '2026-10-18T05:00:00.000Z', limits: [limit('session', 1)] }); // unknown account: FK
  } finally {
    console.warn = warn;
  }
  assert.equal(history.latest().gone, undefined);
});
