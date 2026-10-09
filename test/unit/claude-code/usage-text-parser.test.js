import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseUsageLimits, parseResetTime } from '../../../src/infrastructure/claude-code/usage-text-parser.ts';
import { summaryLimitsHtml, limitsPanelHtml, limitLabel, timeLeftLabel } from '../../../dashboard/usage-limits-renderer.js';

// Real `claude -p "/usage"` output (Claude Code 2.1.290)
const SAMPLE = `You are currently using your subscription to power your Claude Code usage

Current session: 6% used · resets Oct 6, 1:29pm (Asia/Ho_Chi_Minh)
Current week (all models): 94% used · resets Oct 7, 8:59am (Asia/Ho_Chi_Minh)

What's contributing to your limits usage?
Last 24h · 139 requests · 5 sessions
  60% of your usage was at >150k context
  Top skills: /xlsx 7%`;
const NOW = Date.parse('2026-10-06T02:00:00Z'); // 09:00 in Ho Chi Minh (UTC+7)

test('parses session and weekly limits exactly as /usage reports them', () => {
  const { limits, note } = parseUsageLimits(SAMPLE, NOW);
  assert.equal(note, 'You are currently using your subscription to power your Claude Code usage');
  assert.equal(limits.length, 2); // "60% of your usage…" lines are not limits
  assert.deepEqual(limits.map((l) => [l.kind, l.scope, l.percent]), [['session', null, 6], ['week', 'all models', 94]]);
  assert.equal(limits[0].resetsAt, '2026-10-06T06:29:00.000Z'); // 1:29pm UTC+7
  assert.equal(limits[1].resetsAt, '2026-10-07T01:59:00.000Z');
  assert.equal(limits[1].resetsText, 'Oct 7, 8:59am (Asia/Ho_Chi_Minh)');
});

test('reset time: hour-only, no date, other zones, year rollover', () => {
  assert.equal(parseResetTime('Oct 11, 7am (Asia/Ho_Chi_Minh)', NOW), '2026-10-11T00:00:00.000Z');
  assert.equal(parseResetTime('12pm (UTC)', NOW), '2026-10-06T12:00:00.000Z');
  assert.equal(parseResetTime('12am (UTC)', NOW), '2026-10-06T00:00:00.000Z');
  assert.equal(parseResetTime('Jan 2, 9am (UTC)', Date.parse('2026-12-30T00:00:00Z')), '2027-01-02T09:00:00.000Z');
  assert.equal(parseResetTime('Oct 6, 1:29pm (America/New_York)', NOW), '2026-10-06T17:29:00.000Z'); // EDT
  assert.equal(parseResetTime('soon'), null);
});

test('limits without reset time and unknown kinds are kept', () => {
  const { limits } = parseUsageLimits('Current session: 0% used\nCurrent week (Opus): 12.5% used · resets Oct 9, 5pm (UTC)', NOW);
  assert.equal(limits[0].resetsAt, null);
  assert.deepEqual([limits[1].kind, limits[1].scope, limits[1].percent], ['week', 'Opus', 12.5]);
});

test('renderer: Vietnamese labels, warning level, fallbacks, escaping', () => {
  const data = { fetchedAt: new Date(NOW).toISOString(), raw: SAMPLE, ...parseUsageLimits(SAMPLE, NOW) };
  assert.equal(limitLabel(data.limits[1]), 'Tuần · mọi model');
  const row = summaryLimitsHtml(data);
  assert.match(row, /Phiên <b>6%<\/b>/);
  assert.match(row, /lv-warn".*⚠ Tuần <b>94%<\/b>/); // 80–94% warn, ≥95% critical
  assert.match(summaryLimitsHtml({ limits: [{ kind: 'session', percent: 100 }] }), /lv-critical/);
  assert.match(limitsPanelHtml(data), /aria-valuenow="94"/);
  assert.match(summaryLimitsHtml({ error: 'Not logged in', limits: [] }), /Không đọc được hạn mức/);
  const unknown = limitsPanelHtml({ fetchedAt: data.fetchedAt, limits: [], raw: '<b>new format</b>' });
  assert.match(unknown, /Không nhận ra định dạng/);
  assert.doesNotMatch(unknown, /<b>new format/);
  assert.equal(timeLeftLabel('2026-10-06T06:29:00Z', new Date(NOW)), 'còn 4 giờ 29 phút');
  assert.equal(timeLeftLabel('2026-10-07T01:59:00Z', new Date(NOW)), 'còn 23 giờ 59 phút');
});
