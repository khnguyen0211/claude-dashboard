// The conversations of every project as table rows (plan 11): which show, in what order, under which project. Decided from
// the API's views only. Pure: no DOM, no Lit, unit-tested in Node (test/unit/web/admin-sessions-view.test.ts).
import type { ConversationView, ProjectView } from '../shared/api-types.ts';
import { lastUsedLabel } from '../shared/project-format.ts';
import { conversationLabel } from '../project-detail/conversations/conversation-row-view.ts';
import { tr } from '../shared/i18n.ts';

export type SessionFilter = 'all' | 'running' | 'starred';
export type SortKey = 'title' | 'branch' | 'turns' | 'source' | 'time';
export interface SessionSort {
  readonly key: SortKey;
  readonly dir: 1 | -1;
}

/** What the server answered for one project; `items` stay on screen while it is asked again. */
export interface ProjectSessions {
  readonly status: 'loading' | 'ok' | 'error';
  readonly items: readonly ConversationView[];
  /** Transcripts still being read for the first time: the list grows. */
  readonly indexing: { readonly done: number; readonly total: number } | null;
  readonly message?: string;
}

export interface SessionRow {
  readonly project: ProjectView;
  readonly c: ConversationView;
}

export interface SessionGroup {
  readonly project: ProjectView;
  readonly load: ProjectSessions | undefined;
  readonly rows: readonly SessionRow[];
}

const SOURCES: Readonly<Record<NonNullable<ConversationView['source']>, string>> = {
  terminal: 'Terminal',
  script: 'Script',
  vscode: 'VS Code',
  desktop: 'Desktop',
  other: tr('Other', 'Khác'),
};
export const sourceName = (c: Pick<ConversationView, 'source'>): string => (c.source ? SOURCES[c.source] : '');
export const sessionTime = (c: Pick<ConversationView, 'lastActivityAt'>, now = new Date()): string =>
  lastUsedLabel(c.lastActivityAt, now) ?? '';

const VALUE: { readonly [K in SortKey]: (c: ConversationView) => string | number } = {
  title: (c) => conversationLabel(c).toLowerCase(),
  branch: (c) => (c.branch ?? '').toLowerCase(),
  turns: (c) => c.turns,
  source: sourceName,
  time: (c) => c.lastActivityAt ?? '',
};
const compare = (a: string | number, b: string | number): number =>
  typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'vi');

/** Same value: the newest first, whatever the direction. */
export function sortRows(rows: readonly SessionRow[], { key, dir }: SessionSort): SessionRow[] {
  const by = (x: SessionRow, y: SessionRow) => compare(VALUE[key](x.c), VALUE[key](y.c)) * dir;
  return [...rows].sort((x, y) => by(x, y) || compare(VALUE.time(y.c), VALUE.time(x.c)));
}

/** A click on a column head: the other direction, or the direction that reads best for a new column. */
export function nextSort(now: SessionSort, key: SortKey): SessionSort {
  if (now.key === key) return { key, dir: now.dir === 1 ? -1 : 1 };
  return { key, dir: key === 'time' || key === 'turns' ? -1 : 1 };
}

const passes = (c: ConversationView, filter: SessionFilter): boolean => filter === 'all' || (filter === 'running' ? c.running : c.starred);

type Loaded = ReadonlyMap<string, ProjectSessions>;
const rowsOf = (project: ProjectView, loaded: Loaded): SessionRow[] => (loaded.get(project.id)?.items ?? []).map((c) => ({ project, c }));

export const allRows = (projects: readonly ProjectView[], loaded: Loaded): SessionRow[] => projects.flatMap((p) => rowsOf(p, loaded));

/** The numbers on the filter keys. */
export function filterCounts(projects: readonly ProjectView[], loaded: Loaded): Readonly<Record<SessionFilter, number>> {
  const rows = allRows(projects, loaded);
  const count = (f: SessionFilter) => rows.filter((r) => passes(r.c, f)).length;
  return { all: count('all'), running: count('running'), starred: count('starred') };
}

/**
 * One group per project, in the server's order (pinned, then last used). `narrowed` (a search or a filter): projects
 * with nothing to show are left out; otherwise an empty project keeps its head (a conversation can be opened there).
 */
export function sessionGroups(
  projects: readonly ProjectView[],
  loaded: Loaded,
  { filter, sort, searching }: { readonly filter: SessionFilter; readonly sort: SessionSort; readonly searching: boolean },
): SessionGroup[] {
  const narrowed = searching || filter !== 'all';
  return projects
    .map((project) => ({
      project,
      load: loaded.get(project.id),
      rows: sortRows(
        rowsOf(project, loaded).filter((r) => passes(r.c, filter)),
        sort,
      ),
    }))
    .filter((g) => !narrowed || g.rows.length > 0);
}

/** The latest conversations of every project (running ones first). */
export function recentRows(projects: readonly ProjectView[], loaded: Loaded, limit: number): SessionRow[] {
  const newest = sortRows(allRows(projects, loaded), { key: 'time', dir: -1 });
  return newest.sort((x, y) => Number(y.c.running) - Number(x.c.running)).slice(0, limit);
}
