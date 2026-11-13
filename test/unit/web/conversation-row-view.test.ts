// How the Conversations tab shows conversations (pure view-model) and the page tabs in the URL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ConversationView } from '../../../web/shared/api-types.ts';
import {
  conversationLabel,
  dayGroups,
  isFaded,
  rowMeta,
  rowTime,
  sourceLabel,
} from '../../../web/project-detail/conversations/conversation-row-view.ts';
import { DEFAULT_TAB, searchWithTab, tabFromSearch } from '../../../web/project-detail/page-tabs.ts';

const NOW = new Date(2026, 9, 20, 15, 0); // Tue 20/10/2026 15:00 local
const at = (day: number, h: number, m = 0) => new Date(2026, 9, day, h, m).toISOString();

function conv(sessionId: string, lastActivityAt: string | null, extra: Partial<ConversationView> = {}): ConversationView {
  return {
    sessionId,
    title: `t-${sessionId}`,
    lastActivityAt,
    turns: 3,
    branch: 'master',
    cwdRel: '',
    source: 'terminal',
    running: false,
    starred: false,
    hidden: false,
    state: 'ready',
    allowedActions: ['resume', 'fork', 'star', 'hide'],
    lastLaunch: null,
    branchedFrom: null,
    ...extra,
  };
}

test('day groups follow the order the API sends: Hôm nay, Hôm qua, Tuần này, Cũ hơn', () => {
  const items = [
    conv('a', at(20, 14)),
    conv('b', at(20, 9)),
    conv('c', at(19, 22)),
    conv('d', at(15, 10)),
    conv('e', at(12, 10)),
    conv('f', null),
  ];
  assert.deepEqual(
    dayGroups(items, NOW).map((g) => [g.label, g.items.map((c) => c.sessionId).join('')]),
    [
      ['Hôm nay', 'ab'],
      ['Hôm qua', 'c'],
      ['Tuần này', 'd'],
      ['Cũ hơn', 'ef'],
    ],
  );
  assert.deepEqual(dayGroups([], NOW), []);
});

test('row time is short (the group names the day); meta shows only the facts there are', () => {
  assert.equal(rowTime(at(20, 14, 5), NOW), '14:05');
  assert.equal(rowTime(at(19, 22, 40), NOW), '22:40');
  assert.equal(rowTime(at(17, 16, 5), NOW), 'T7 16:05');
  assert.equal(rowTime(at(2, 8), NOW), '02/10');
  assert.equal(rowMeta(conv('a', at(20, 14, 5)), NOW), '14:05 · 3 lượt · ⎇ master');
  assert.equal(rowMeta(conv('a', at(20, 14, 5), { branch: null, cwdRel: 'apps\\web' }), NOW), '14:05 · 3 lượt · apps\\web');
  assert.equal(rowMeta(conv('a', at(20, 14, 5), { state: 'no-reply', turns: 0 }), NOW), '14:05 · chưa có trả lời · ⎇ master');
  assert.equal(rowMeta(conv('a', at(20, 14, 5), { state: 'unreadable' }), NOW), '14:05 · ⎇ master');
});

test('label, source tag and fading come from the view only', () => {
  assert.equal(conversationLabel(conv('a', null)), 't-a');
  assert.equal(conversationLabel(conv('a', null, { title: null })), '(không có prompt)');
  assert.equal(conversationLabel(conv('a', null, { title: null, state: 'unreadable' })), '(Claude Code đổi định dạng)');
  assert.deepEqual([sourceLabel(conv('a', null)), sourceLabel(conv('a', null, { source: 'vscode' }))], [null, 'VS Code']);
  assert.deepEqual([isFaded(conv('a', null)), isFaded(conv('a', null, { state: 'no-reply' }))], [false, true]);
});

test('the open tab lives in the URL: default Conversations, other parameters kept', () => {
  assert.equal(tabFromSearch('?id=p-1'), DEFAULT_TAB);
  assert.equal(tabFromSearch('?id=p-1&tab=source'), 'source');
  assert.equal(tabFromSearch('?id=p-1&tab=nope'), 'conversations');
  assert.equal(searchWithTab('?id=p-1', 'harness'), '?id=p-1&tab=harness');
  assert.equal(searchWithTab('?id=p-1&tab=source', 'conversations'), '?id=p-1&tab=conversations');
});
