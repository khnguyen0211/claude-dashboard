// Plan 11 row 6: the conversations table — filters, order, groups per project.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cardRows,
  filterCounts,
  firstRows,
  isQuiet,
  lastWorkedAt,
  nextSort,
  recentRows,
  sessionGroups,
  type ProjectSessions,
  type SessionGroup,
} from '../../../web/manage/sessions-view.ts';
import type { ConversationView } from '../../../src/application/conversations/conversation-view.ts';
import type { ProjectView } from '../../../src/application/projects/project-queries.ts';

const project = (id: string) => ({ id, name: id, state: 'ready' }) as ProjectView;
const conv = (sessionId: string, hour: number, more: Partial<ConversationView> = {}) =>
  ({
    sessionId,
    title: sessionId,
    lastActivityAt: new Date(Date.UTC(2026, 11, 25, hour)).toISOString(),
    turns: 1,
    branch: 'main',
    source: 'terminal',
    running: false,
    starred: false,
    state: 'ready',
    ...more,
  }) as ConversationView;
const ok = (...items: ConversationView[]): ProjectSessions => ({ status: 'ok', items, indexing: null });

const PROJECTS = [project('web'), project('api'), project('empty')];
const LOADED = new Map([
  ['web', ok(conv('w1', 9, { turns: 12, starred: true }), conv('w2', 8, { turns: 3 }))],
  ['api', ok(conv('a1', 10, { turns: 3 }), conv('a2', 1, { running: true }))],
  ['empty', ok()],
]);
const NEWEST = { key: 'time', dir: -1 } as const;
const shape = (groups: ReturnType<typeof sessionGroups>) => groups.map((g) => [g.project.id, g.rows.map((r) => r.c.sessionId)]);

test('groups keep the order of the projects; an empty project keeps its head', () => {
  assert.deepEqual(shape(sessionGroups(PROJECTS, LOADED, { filter: 'all', sort: NEWEST, searching: false })), [
    ['web', ['w1', 'w2']],
    ['api', ['a1', 'a2']],
    ['empty', []],
  ]);
});

test('a filter or a search leaves out the projects with nothing to show', () => {
  assert.deepEqual(shape(sessionGroups(PROJECTS, LOADED, { filter: 'running', sort: NEWEST, searching: false })), [['api', ['a2']]]);
  assert.deepEqual(shape(sessionGroups(PROJECTS, LOADED, { filter: 'all', sort: NEWEST, searching: true })).length, 2);
});

test('counts on the filter keys', () => {
  assert.deepEqual(filterCounts(PROJECTS, LOADED), { all: 4, running: 1, starred: 1 });
  assert.deepEqual(filterCounts(PROJECTS, new Map()), { all: 0, running: 0, starred: 0 }, 'nothing loaded yet');
});

test('sorting: the same value keeps the newest first; a second click turns the column around', () => {
  const byTurns = sessionGroups([project('x')], new Map([['x', ok(conv('old', 1), conv('new', 5), conv('big', 2, { turns: 9 }))]]), {
    filter: 'all',
    sort: { key: 'turns', dir: 1 },
    searching: false,
  });
  assert.deepEqual(
    byTurns[0]?.rows.map((r) => r.c.sessionId),
    ['new', 'old', 'big'],
  );
  assert.deepEqual(nextSort(NEWEST, 'time'), { key: 'time', dir: 1 });
  assert.deepEqual(nextSort(NEWEST, 'title'), { key: 'title', dir: 1 });
  assert.deepEqual(nextSort({ key: 'title', dir: 1 }, 'turns'), { key: 'turns', dir: -1 });
});

test('recent: every project together, running first, then the newest', () => {
  assert.deepEqual(
    recentRows(PROJECTS, LOADED, 3).map((r) => r.c.sessionId),
    ['a2', 'a1', 'w1'],
  );
});

// ---- Plan 14 rows 1-3: how much of a project is shown ----
const NOW = new Date(Date.UTC(2026, 11, 25, 12));
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();
const group = (more: Partial<ProjectView>, items: ConversationView[] = [], load: Partial<ProjectSessions> = {}): SessionGroup => {
  const p = { ...project('p'), pinned: false, lastUsedAt: null, ...more } as ProjectView;
  return { project: p, load: { ...ok(...items), ...load }, rows: items.map((c) => ({ project: p, c })) };
};
const at = (id: string, days: number, more: Partial<ConversationView> = {}) => conv(id, 0, { lastActivityAt: daysAgo(days), ...more });

test('quiet: nobody worked there for more than 14 days, by the folder or its newest conversation', () => {
  assert.equal(isQuiet(group({ lastUsedAt: daysAgo(15) }), 0, NOW), true);
  assert.equal(isQuiet(group({ lastUsedAt: daysAgo(13.9) }), 0, NOW), false);
  assert.equal(isQuiet(group({ lastUsedAt: daysAgo(40) }, [at('a', 60), at('b', 2)]), 0, NOW), false, 'a conversation of two days ago');
  assert.equal(lastWorkedAt(group({ lastUsedAt: daysAgo(40) }, [at('a', 60), at('b', 2)])), daysAgo(2));
});

test('never quiet: pinned, running, never used, its folder gone, its list failed', () => {
  const old = { lastUsedAt: daysAgo(90) };
  assert.equal(isQuiet(group({ ...old, pinned: true }), 0, NOW), false);
  assert.equal(isQuiet(group(old), 1, NOW), false, 'a Claude Code process there');
  assert.equal(isQuiet(group(old, [at('a', 90, { running: true })]), 0, NOW), false);
  assert.equal(isQuiet(group({}), 0, NOW), false, 'just added');
  assert.equal(isQuiet(group({ ...old, state: 'missing' }), 0, NOW), false);
  assert.equal(isQuiet(group(old, [], { status: 'error' }), 0, NOW), false);
});

test('the first rows: as many as asked for in the order chosen, every running one, and never "1 more"', () => {
  const { rows } = group(
    {},
    [1, 2, 3, 4, 5, 6, 7].map((n) => at(`c${n}`, n, { running: n === 7 })),
  );
  const ids = (list: readonly { readonly c: ConversationView }[]) => list.map((r) => r.c.sessionId);
  assert.deepEqual(ids(firstRows(rows, 5)), ['c1', 'c2', 'c3', 'c4', 'c5', 'c7']);
  assert.equal(firstRows(rows, 6).length, 7);
  assert.deepEqual(ids(cardRows(rows, 3)), ['c7', 'c1', 'c2'], 'a card starts with what runs');
});
