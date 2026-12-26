// Plan 11 row 7: the limit chart only draws what `/usage` said, and breaks where a window was reset.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chartTicks, limitChart, nearestDot } from '../../../web/manage/limit-chart-view.ts';
import type { LimitsReading } from '../../../src/application/ports/usage-limit-history.ts';

const NOW = new Date(2026, 11, 25, 12, 0).getTime();
const HOUR = 3_600_000;
const at = (hoursAgo: number) => new Date(NOW - hoursAgo * HOUR).toISOString();
const read = (hoursAgo: number, percent: number, resetHoursAgo: number | null, kind: 'session' | 'week' = 'session'): LimitsReading => ({
  fetchedAt: at(hoursAgo),
  limits: [{ label: kind, kind, scope: null, percent, resetsText: null, resetsAt: resetHoursAgo === null ? null : at(resetHoursAgo) }],
});

test('no reading in the range: no line, no dot', () => {
  assert.deepEqual([limitChart([], 'day', NOW).lines, limitChart([read(30, 50, 27)], 'day', NOW).dots], [[], []]);
  assert.deepEqual(limitChart([read(2, 50, -3, 'week')], 'day', NOW).dots, [], 'the day chart is about sessions');
});

test('steps inside one window, held until now while its reset is ahead', () => {
  const { lines, dots } = limitChart([read(6, 10, -1), read(3, 40, -1)], 'day', NOW);
  assert.deepEqual(lines, ['M750 90H875V60H1000']);
  assert.deepEqual(
    dots.map((d) => [d.x, d.percent]),
    [
      [750, 10],
      [875, 40],
    ],
  );
});

test('a reset between two readings breaks the line: the first ends at its reset, nothing joins them', () => {
  assert.deepEqual(limitChart([read(12, 80, 9), read(6, 20, -1)], 'day', NOW).lines, ['M500 20H625', 'M750 80H1000']);
});

test('a figure that went down is another window even when Claude gave no reset time', () => {
  assert.deepEqual(limitChart([read(12, 80, null), read(6, 5, null)], 'day', NOW).lines, ['M500 20', 'M750 95']);
});

test('the pointer reads the nearest real reading', () => {
  const chart = limitChart([read(18, 10, 15), read(6, 40, -1)], 'day', NOW);
  assert.equal(nearestDot(chart, 0.3)?.percent, 10);
  assert.equal(nearestDot(chart, 0.99)?.percent, 40);
  assert.equal(nearestDot(limitChart([], 'day', NOW), 0.5), null);
});

test('axis labels: hours of a day, days of a week', () => {
  assert.deepEqual(
    chartTicks({ from: NOW - 24 * HOUR, to: NOW }, 'day').map((t) => t.label),
    ['16:00', '20:00', '00:00', '04:00', '08:00'],
  );
  assert.equal(chartTicks({ from: NOW - 168 * HOUR, to: NOW }, 'week').at(-1)?.label, 'T6 25');
});
