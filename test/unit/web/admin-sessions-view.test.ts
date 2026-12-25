// Plan 11 row 6: the conversations table — filters, order, groups per project.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterCounts, nextSort, recentRows, sessionGroups, type ProjectSessions } from '../../../web/admin/sessions-view.ts';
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
