// State only the pages of "Lighthouse" have (plan 11): the conversations of every project, how their table is filtered and
// sorted, the limit history of the accounts looked at. Accounts and projects stay in the stores of web/dashboard/ and web/projects/
// (web/dashboard/dashboard-store.ts, web/projects/projects-store.ts).
import type { LimitsReading } from '../shared/api-types.ts';
import { Store } from '../shared/store.ts';
import type { ChartRange } from './limit-chart-view.ts';
import type { ProjectSessions, SessionFilter, SessionSort } from './sessions-view.ts';

export type ProjectsView = 'list' | 'grid';
export type HistoryLoad = readonly LimitsReading[] | { readonly error: string };

export interface AdminState {
  /** By project id; a project that was never asked for is absent. */
  readonly sessions: ReadonlyMap<string, ProjectSessions>;
  /** What the owner typed in the filter ("hidden:" first = the hidden ones): the server searches. */
  readonly query: string;
  readonly filter: SessionFilter;
  readonly sort: SessionSort;
  /** The Projects page as one table or as cards (plan 14). */
  readonly view: ProjectsView;
  /** Project groups the owner folded (true) or opened (false); the others: a quiet one starts folded. */
  readonly folds: ReadonlyMap<string, boolean>;
  /** Project groups showing every row (a long one starts cut). */
  readonly full: ReadonlySet<string>;
  /** "<session id>" / "new:<project id>" of terminals being opened. */
  readonly opening: ReadonlySet<string>;
  readonly history: ReadonlyMap<string, HistoryLoad>;
  readonly range: ChartRange;
  /** The account shown on the Accounts page; null = the active one. */
  readonly picked: string | null;
}

export type AdminStore = Store<AdminState>;

export const createAdminStore = (picked: string | null = null): AdminStore =>
  new Store<AdminState>({
    sessions: new Map(),
    query: '',
    filter: 'all',
    sort: { key: 'time', dir: -1 },
    view: 'list',
    folds: new Map(),
    full: new Set(),
    opening: new Set(),
    history: new Map(),
    range: 'week',
    picked,
  });

/** A copy of `set` with `value` added or taken out. */
export function toggled(set: ReadonlySet<string>, value: string, on = !set.has(value)): ReadonlySet<string> {
  const next = new Set(set);
  if (on) next.add(value);
  else next.delete(value);
  return next;
}
