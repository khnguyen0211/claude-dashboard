// How window progress and "Đang ngốn hạn mức" read in Vietnamese.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { progressLabel } from '../../../web/shared/account-format.ts';
import { contributorsInfo, groupLabel, periodLabel, periodTotals } from '../../../web/dashboard/usage-contributors-view.ts';

test('window progress: hours and minutes, day of the week window, nothing when not reported', () => {
  assert.equal(progressLabel({ unit: 'minute', elapsed: 11, total: 300 }), 'đã qua 0h11 / 5h');
  assert.equal(progressLabel({ unit: 'minute', elapsed: 299, total: 300 }), 'đã qua 4h59 / 5h');
  assert.equal(progressLabel({ unit: 'day', elapsed: 7, total: 7 }), 'ngày 7/7');
  assert.equal(progressLabel(undefined), '');
});

test('periods and groups: Vietnamese names, an unknown group keeps the name Claude gave it', () => {
  assert.equal(periodLabel({ amount: 24, unit: 'hour' }), '24 giờ qua');
  assert.equal(periodLabel({ amount: 7, unit: 'day' }), '7 ngày qua');
  assert.equal(periodTotals({ requests: 9977, sessions: 70 }), '9.977 request · 70 session');
  assert.equal(periodTotals({ requests: 100, sessions: 2 }), '100 request · 2 session');
  assert.equal(groupLabel({ kind: 'mcp-server', label: 'MCP servers' }), 'MCP server');
  assert.equal(groupLabel({ kind: 'other', label: 'plugins' }), 'plugins');
});

test("the ⓘ says the shares overlap and quotes Claude's caveat when there is one", () => {
  assert.match(contributorsInfo(null), /không cộng lại thành 100%/);
  assert.match(contributorsInfo({ note: 'shares overlap', periods: [] }), /Nguyên văn: shares overlap$/);
});
