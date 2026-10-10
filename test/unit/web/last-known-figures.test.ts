// The previous visit's figures (shown dimmed while fresh ones load): only real figures, kept a week.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LastKnownFiguresCache, type KeyValueStorage } from '../../../web/dashboard/last-known-figures.ts';
import type { UsageLimitsReport } from '../../../src/application/ports/usage-sources.ts';
import type { TokenUsageSummary } from '../../../src/domain/usage/usage-summary.ts';

function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

const report = (percent: number): UsageLimitsReport => ({
  fetchedAt: '2026-10-10T06:00:00Z',
  raw: `Current session: ${percent}% used`,
  note: '',
  limits: [{ label: 'Current session', kind: 'session', scope: null, percent, resetsText: null, resetsAt: null }],
});
const summary = { generatedAt: 1 } as unknown as TokenUsageSummary;
const DAY = 24 * 3600 * 1000;

test('remembers the last figures per account and hands them back on the next visit', () => {
  const storage = memoryStorage();
  let now = 1_000_000;
  const cache = new LastKnownFiguresCache({ storage: () => storage, now: () => now });
  cache.saveLimits('a', report(48));
  cache.saveLimits('b', report(6));
  cache.saveUsage('a', summary);
  now += DAY;
  const next = new LastKnownFiguresCache({ storage: () => storage, now: () => now }).load();
  assert.deepEqual(Object.keys(next.limits).sort(), ['a', 'b']);
  assert.equal(next.limits['a']?.limits[0]?.percent, 48);
  assert.deepEqual(Object.keys(next.usage), ['a']);
});

test('an error is never remembered (it is not a figure); usage is kept for one (the active) account only', () => {
  const storage = memoryStorage();
  const cache = new LastKnownFiguresCache({ storage: () => storage, now: () => 1 });
  cache.saveLimits('a', report(48));
  cache.saveLimits('a', { fetchedAt: 'x', error: 'Invalid API key', code: 'CLAUDE_FAILED', limits: [] });
  assert.equal(cache.load().limits['a']?.limits[0]?.percent, 48, 'the last real figure stays');
  cache.saveUsage('a', summary);
  cache.saveUsage('b', summary);
  assert.deepEqual(Object.keys(cache.load().usage), ['b']);
});

test('forgets removed accounts and anything older than a week; blocked or broken storage is ignored', () => {
  const storage = memoryStorage();
  let now = 1_000_000;
  const cache = new LastKnownFiguresCache({ storage: () => storage, now: () => now });
  cache.saveLimits('a', report(1));
  cache.saveLimits('gone', report(2));
  cache.retain(new Set(['a']));
  assert.deepEqual(Object.keys(cache.load().limits), ['a']);
  now += 8 * DAY;
  assert.deepEqual(cache.load(), { limits: {}, usage: {} });

  storage.data.set('lastKnownFigures.v1', '{not json');
  assert.deepEqual(cache.load(), { limits: {}, usage: {} });
  const blocked = new LastKnownFiguresCache({
    storage: () => {
      throw new Error('SecurityError');
    },
  });
  assert.deepEqual(blocked.load(), { limits: {}, usage: {} });
  blocked.saveLimits('a', report(1)); // no throw
});
