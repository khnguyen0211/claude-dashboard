// How the owner likes the Projects page (plan 14): list or grid, and which projects they folded or opened. Remembered per browser like
// the folded menu; only ids and yes / no, nothing about the projects.
import type { AdminState, AdminStore } from './admin-store.ts';

const KEY = 'projectsView.v1';

interface Kept {
  readonly view: AdminState['view'];
  readonly folds: readonly (readonly [string, boolean])[];
}

export function recallProjectsView(store: AdminStore): void {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Kept | null;
    if (kept) store.update({ view: kept.view === 'grid' ? 'grid' : 'list', folds: new Map(kept.folds) });
  } catch {
    // blocked or unreadable: the page starts as a list
  }
}

/** Called after the owner's own change; `known` = the projects there are, so removed ones are forgotten. */
export function keepProjectsView({ view, folds }: AdminState, known: ReadonlySet<string>): void {
  try {
    const kept: Kept = { view, folds: [...folds].filter(([id]) => known.has(id)) };
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // blocked storage: for this page only
  }
}
