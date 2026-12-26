// Plan 12 row 5: the sentences the UI builds from figures and dates, in English (the default). The other tests of these modules read
// Vietnamese: without a page, web/shared/i18n.ts is Vietnamese; here the page says lang="en" before anything is loaded.
import { test } from 'node:test';
import assert from 'node:assert/strict';

(globalThis as Record<string, unknown>)['document'] = { documentElement: { lang: 'en' } };
const { language, plural } = await import('../../../web/shared/i18n.ts');
const account = await import('../../../web/shared/account-format.ts');
const project = await import('../../../web/shared/project-format.ts');
const { dayGroups, rowTime } = await import('../../../web/project-detail/conversations/conversation-row-view.ts');
const { sessionTime } = await import('../../../web/admin/sessions-view.ts');
const { stateText } = await import('../../../web/dashboard/account-row-view.ts');
const { formatSize } = await import('../../../web/project-detail/tree-rows.ts');
const { chartTicks, limitChart } = await import('../../../web/admin/limit-chart-view.ts');

const NOW = new Date(2026, 11, 25, 14, 0);
const at = (day: number, hour: number): string => new Date(2026, 11, day, hour, 5).toISOString();

test('the page is in English', () => assert.equal(language, 'en'));

test('limits: names, reset times, countdowns', () => {
  assert.equal(account.limitLabel({ kind: 'session', scope: null, label: 'Current session' }), 'Current session');
  assert.equal(account.limitLabel({ kind: 'week', scope: 'all models', label: 'Current week (all models)' }), 'Week · all models');
  assert.equal(account.resetLabel(at(25, 18), NOW), '18:05 today');
  assert.equal(account.resetLabel(at(28, 18), NOW), '18:05 · 28/12');
  assert.equal(account.countdownLabel(at(28, 18), NOW), '3d 04:05:00');
  assert.equal(account.limitLevel(85).text, 'Nearly used up');
});

test('times: today, yesterday, this week, older', () => {
  assert.equal(sessionTime({ lastActivityAt: at(25, 13) }, NOW), '13:05');
  assert.equal(sessionTime({ lastActivityAt: at(24, 9) }, NOW), 'Yesterday 09:05');
  assert.equal(rowTime(at(20, 9), NOW), 'Sun 09:05');
  assert.equal(project.lastUsedLabel(at(24, 9), NOW), 'Yesterday 09:05');
  const items = [25, 24, 22, 1].map((day, i) => ({ sessionId: String(i), lastActivityAt: at(day, 9) }));
  assert.deepEqual(
    dayGroups(items as unknown as Parameters<typeof dayGroups>[0], NOW).map((g) => g.label),
    ['Today', 'Yesterday', 'This week', 'Older'],
  );
});

test('the week chart names its days', () => {
  const week = chartTicks(limitChart([], 'week', NOW.getTime()), 'week').map((t) => t.label);
  assert.ok(week.length >= 6);
  for (const label of week) assert.match(label, /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat) \d+$/);
});

test('counts: one, many', () => {
  assert.equal(plural(1, 'account'), '1 account');
  assert.equal(plural(3, 'account'), '3 accounts');
});

test('B12: a connected account says so; sizes use the English decimal point', () => {
  assert.deepEqual([stateText({ state: 'ready' }), stateText({ state: 'active' })], ['Connected', 'Connected']);
  assert.deepEqual(
    [formatSize(830), formatSize(1736), formatSize(41200), formatSize(3.2 * 1024 * 1024)],
    ['830 B', '1.7 KB', '40 KB', '3.2 MB'],
  );
});
