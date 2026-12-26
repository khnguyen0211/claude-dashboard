// What the previous page of "Lighthouse" showed, kept for the next one in this browser tab (plan 11): its pages are separate
// documents, so without it every click in the menu would flash empty shapes. What the server said last, replaced as soon as
// it answers; the server re-checks every action anyway. Never a token (the API never returns one). Forgotten on lock and
// when the session ends.
import type { AccountView, ProjectView } from '../shared/api-types.ts';
import type { DashboardStore } from '../dashboard/dashboard-store.ts';
import type { ProjectsStore } from '../projects/projects-store.ts';
import type { AdminStore } from './admin-store.ts';
import type { ProjectSessions } from './sessions-view.ts';

const KEY = 'admin.lastPage.v1';

interface Memory {
  readonly accounts: readonly AccountView[] | null;
  readonly projects: readonly ProjectView[] | null;
  readonly sessions: readonly (readonly [string, ProjectSessions])[];
}

export interface AdminStores {
  readonly accounts: DashboardStore;
  readonly projects: ProjectsStore;
  readonly admin: AdminStore;
}

/** The session is over: nothing is saved when the page is left. */
let ended = false;

export function recallTab({ accounts, projects, admin }: AdminStores): void {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Memory | null;
    if (!saved) return;
    accounts.update({ accounts: saved.accounts });
    projects.update({ projects: saved.projects });
    admin.update({ sessions: new Map(saved.sessions) });
  } catch {
    // blocked or unreadable: the page loads from the server
  }
}

/** Saved when the page is left (and not while a search narrows the lists). */
export function rememberTab({ accounts, projects, admin }: AdminStores): void {
  window.addEventListener('pagehide', () => {
    if (ended) return;
    const sessions = admin.state.query.trim() ? [] : [...admin.state.sessions];
    const memory: Memory = { accounts: accounts.state.accounts, projects: projects.state.projects, sessions };
    try {
      sessionStorage.setItem(KEY, JSON.stringify(memory));
    } catch {
      // full or blocked: the next page loads from the server
    }
  });
}

/** The server says the session is over (401): the locked home page, with nothing left of this one. Every page's ApiClient gets it. */
export function leaveLocked(): void {
  endTabMemory();
  location.assign('/');
}

/** The session is over (lock, 401): what the tab kept goes too, and leaving the page saves nothing. */
export function endTabMemory(): void {
  ended = true;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // blocked storage: nothing was kept
  }
}
