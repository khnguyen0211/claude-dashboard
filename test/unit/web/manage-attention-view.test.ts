// Plan 11 row 5: what "Cần chú ý" lists, from the API's states and Claude's figures only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attentionItems } from '../../../web/manage/attention-view.ts';
import type { UsageLimit, UsageLimitsReport } from '../../../src/application/ports/usage-sources.ts';

const NOW = new Date(2026, 11, 25, 10, 0);
const account = (id: string, state: 'active' | 'ready' | 'disconnected' | 'mismatch') => ({
  id,
  state,
  displayName: id.toUpperCase(),
  email: `${id}@example.com`,
});
const limit = (kind: 'session' | 'week', percent: number, scope: string | null = null): UsageLimit => ({
  label: kind,
  kind,
  scope,
  percent,
  resetsText: null,
  resetsAt: new Date(2026, 11, 25, 13, 50).toISOString(),
});
const report = (...limits: UsageLimit[]): UsageLimitsReport => ({ fetchedAt: NOW.toISOString(), raw: '', note: '', limits });

test('nothing to act on (or nothing known yet): an empty list', () => {
  assert.deepEqual(attentionItems({ accounts: null, limits: new Map(), projects: null }, NOW), []);
  const quiet = { accounts: [account('a', 'active')], limits: new Map([['a', report(limit('session', 79))]]), projects: [] };
  assert.deepEqual(attentionItems(quiet, NOW), []);
});

test("limits from 80%, the fullest first, with Claude's reset time; 95% and over is worse", () => {
  const items = attentionItems(
    {
      accounts: [account('a', 'active'), account('b', 'ready')],
      limits: new Map([
        ['a', report(limit('session', 80), limit('week', 40))],
        ['b', report(limit('week', 96, 'Opus'))],
      ]),
      projects: [],
    },
    NOW,
  );
  assert.deepEqual(
    items.map((i) => [i.level, i.title, i.detail, i.href]),
    [
      ['bad', 'B: Tuần · Opus 96%', 'Reset 13:50 hôm nay', '/manage/accounts/?id=b'],
      ['warn', 'A: Phiên hiện tại 80%', 'Reset 13:50 hôm nay', '/manage/accounts/?id=a'],
    ],
  );
});

test('a lost token and a missing folder come first; old figures of a disconnected account are not repeated', () => {
  const items = attentionItems(
    {
      accounts: [account('a', 'active'), account('c', 'disconnected'), account('d', 'mismatch')],
      limits: new Map([
        ['a', report(limit('session', 90))],
        ['c', report(limit('week', 99))],
      ]),
      projects: [
        { id: 'p1', state: 'ready', name: 'sample-app', path: 'C:/work/sample-app' },
        { id: 'p2', state: 'missing', name: 'old-site', path: 'C:/work/old-site' },
      ],
    },
    NOW,
  );
  assert.deepEqual(
    items.map((i) => [i.key, i.action]),
    [
      ['login:c', 'Kết nối lại'],
      ['login:d', 'Kết nối lại'],
      ['folder:p2', 'Sửa đường dẫn'],
      ['limit:a:session:', 'Xem account'],
    ],
  );
  assert.equal(items[2]?.href, '/manage/projects/?edit=p2');
});
