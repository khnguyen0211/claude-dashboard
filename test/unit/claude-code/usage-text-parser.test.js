import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseUsageLimits, parseResetTime } from '../../../src/infrastructure/claude-code/usage-text-parser.ts';
import { limitLabel, limitLevel } from '../../../web/shared/account-format.ts';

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

// Real `claude -p "/usage"` lines (Claude Code 2.1.341-2.1.346, 12/12/2026): how far the window is, before the reset
test('how far a window is, between percent and reset, is read and never hides the limit', () => {
  const now = Date.parse('2026-12-12T08:51:00Z');
  const { limits } = parseUsageLimits(
    `Current session: 2% used · 11m of 5h · resets Dec 12, 8:40pm (Asia/Ho_Chi_Minh)
Current week (all models): 93% used · day 7 of 7 · resets Dec 13, 7am (Asia/Ho_Chi_Minh)`,
    now,
  );
  assert.deepEqual(limits.map((l) => [l.label, l.kind, l.percent, l.resetsAt, l.progress]), [
    ['Current session', 'session', 2, '2026-12-12T13:40:00.000Z', { unit: 'minute', elapsed: 11, total: 300 }],
    ['Current week (all models)', 'week', 93, '2026-12-13T00:00:00.000Z', { unit: 'day', elapsed: 7, total: 7 }],
  ]);
});

test('window progress: hours, hours + minutes, no reset time; an unknown part is skipped', () => {
  const read = (parts) => parseUsageLimits(`Current session: 2% used · ${parts}`, NOW).limits[0];
  assert.deepEqual(read('4h 59m of 5h').progress, { unit: 'minute', elapsed: 299, total: 300 });
  assert.deepEqual(read('3h of 5h').progress, { unit: 'minute', elapsed: 180, total: 300 });
  assert.equal(read('11m of 5h').resetsAt, null);
  const unknown = read('something new · resets Oct 6, 1:29pm (Asia/Ho_Chi_Minh)');
  assert.equal('progress' in unknown, false);
  assert.equal(unknown.resetsAt, '2026-10-06T06:29:00.000Z');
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

test('how the dashboard reads parsed limits: Vietnamese labels, warning level', () => {
  const { limits } = parseUsageLimits(SAMPLE, NOW);
  assert.equal(limitLabel(limits[0]), 'Phiên hiện tại');
  assert.equal(limitLabel(limits[1]), 'Tuần · mọi model');
  // 80–94% warn, ≥95% critical
  assert.deepEqual([limitLevel(6).cls, limitLevel(94).cls, limitLevel(100).cls], ['', 'lv-warn', 'lv-critical']);
});
