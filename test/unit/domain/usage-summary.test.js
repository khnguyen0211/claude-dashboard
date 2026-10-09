import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeUsage, localDateKey } from '../../../src/domain/usage/usage-summary.ts';

const HOUR = 3600 * 1000;
const NOW = new Date(2026, 9, 3, 12, 0, 0).getTime(); // local noon, 3 Oct 2026

const entry = (ts, over = {}) => ({
  key: String(ts), ts, model: 'claude-opus', sessionId: 's1',
  input: 10, output: 20, cacheWrite: 30, cacheRead: 1000, ...over,
});

test('sums the four token types and excludes cache read from the display total', () => {
  const u = summarizeUsage([entry(NOW - HOUR)], NOW);
  assert.deepEqual(u.windows.today, {
    input: 10, output: 20, cacheWrite: 30, cacheRead: 1000,
    excludingCacheRead: 60, apiResponses: 1, sessions: 1,
  });
});

test('assigns entries to today / 7d / 30d windows by timestamp', () => {
  const entries = [entry(NOW - 40 * 24 * HOUR), entry(NOW - 10 * 24 * HOUR), entry(NOW - 3 * 24 * HOUR), entry(NOW - HOUR)];
  const u = summarizeUsage(entries, NOW);
  assert.equal(u.windows.today.apiResponses, 1);
  assert.equal(u.windows.last7d.apiResponses, 2);
  assert.equal(u.windows.last30d.apiResponses, 3); // the 40-day-old entry is ignored
});

test('counts distinct sessions and groups 7-day usage by model', () => {
  const u = summarizeUsage([
    entry(NOW - HOUR, { sessionId: 'a', model: 'm1' }),
    entry(NOW - 2 * HOUR, { sessionId: 'a', model: 'm1' }),
    entry(NOW - 3 * HOUR, { sessionId: 'b', model: 'm2', input: 500 }),
  ], NOW);
  assert.equal(u.windows.today.sessions, 2);
  assert.deepEqual(u.byModel7d.map((m) => m.model), ['m2', 'm1']); // sorted by total desc
});

test('builds a fixed-length daily series ending today and reports the real data range', () => {
  const first = NOW - 5 * 24 * HOUR;
  const u = summarizeUsage([entry(first), entry(NOW - HOUR)], NOW, 14);
  assert.equal(u.daily.length, 14);
  assert.equal(u.daily.at(-1).date, localDateKey(NOW));
  assert.equal(u.firstActivity, first);
  assert.equal(u.lastActivity, NOW - HOUR);
});

test('exposes no inferred rate-limit window', () => {
  const u = summarizeUsage([entry(NOW - HOUR)], NOW);
  assert.equal('activeBlock' in u, false);
  assert.equal('block' in u.windows, false);
});
