// Loads what only "Lighthouse" shows (plan 11): the conversations of every project (a few projects at a time; asked again
// while the server still reads transcripts for the first time), an account's limit history, and — for the pages that do not
// run `/usage` themselves — the accounts with their last known figures for the side menu. A project that fails never
// blanks the others; rows stay on screen while they are asked again.
import type { ApiClient } from '../shared/api-client.ts';
import type { LimitsReading, ProjectView, UsageLimitsReport } from '../shared/api-types.ts';
import { canProject } from '../shared/project-format.ts';
import { withEntry } from '../shared/store.ts';
import { errorMessage } from '../shared/toast.ts';
import type { DashboardStore } from '../dashboard/dashboard-store.ts';
import type { ProjectsData } from '../projects/projects-data.ts';
import type { ProjectsStore } from '../projects/projects-store.ts';
import type { AdminStore } from './admin-store.ts';
import type { ProjectSessions } from './sessions-view.ts';

const AT_ONCE = 3;
const SEARCH_DEBOUNCE_MS = 200;
const INDEXING_POLL_MS = 1500;

/** A stored reading as the report the views read; `raw` / `note` are only in Claude's live answer. */
const asReport = (r: LimitsReading): UsageLimitsReport => ({ fetchedAt: r.fetchedAt, raw: '', note: '', limits: [...r.limits] });

/** The side menu's and the account chip's figures without running `/usage`: accounts + the last readings the server has. */
export async function loadKnownFigures(api: ApiClient, store: DashboardStore, chip: Pick<ProjectsData, 'showAccount'>): Promise<void> {
  try {
    const [accounts, known] = await Promise.all([api.accounts(), api.lastKnownLimits().catch(() => null)]);
    chip.showAccount(accounts, known);
    const latest = known ?? {};
    store.update(({ limits }) => {
      const next = new Map(limits);
      for (const [id, reading] of Object.entries(latest)) {
        const shown = next.get(id);
        if (!shown || shown.fetchedAt <= reading.fetchedAt) next.set(id, asReport(reading));
      }
      return { accounts, listError: null, limits: next, stale: new Set<string>() };
    });
  } catch (err) {
    store.update({ listError: errorMessage(err) });
  }
}

export class AdminData {
  readonly #api: ApiClient;
  readonly #store: AdminStore;
  readonly #projects: ProjectsStore;
  #request = 0;
  #searchTimer: ReturnType<typeof setTimeout> | undefined;
  #pollTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(api: ApiClient, store: AdminStore, projects: ProjectsStore) {
    this.#api = api;
    this.#store = store;
    this.#projects = projects;
  }

  /** Every project's conversations with the current search; only the latest request is applied. */
  async loadSessions(only?: ReadonlySet<string>): Promise<void> {
    const request = ++this.#request;
    clearTimeout(this.#pollTimer);
    const all = (this.#projects.state.projects ?? []).filter((p) => canProject(p, 'viewConversations'));
    const known = new Set(all.map((p) => p.id));
    this.#store.update(({ sessions }) => ({ sessions: new Map([...sessions].filter(([id]) => known.has(id))) })); // removed projects
    const queue = all.filter((p) => !only || only.has(p.id));
    const next = async (): Promise<void> => {
      for (let p = queue.shift(); p && request === this.#request; p = queue.shift()) await this.#loadProject(p, request);
    };
    await Promise.all(Array.from({ length: AT_ONCE }, next));
    if (request !== this.#request) return;
    const reading = new Set([...this.#store.state.sessions].filter(([, s]) => s.indexing).map(([id]) => id));
    if (reading.size) this.#pollTimer = setTimeout(() => void this.loadSessions(reading), INDEXING_POLL_MS);
  }

  async #loadProject(p: ProjectView, request: number): Promise<void> {
    const before = this.#store.state.sessions.get(p.id);
    let load: ProjectSessions;
    if (!before) this.#put(p.id, { status: 'loading', items: [], indexing: null });
    try {
      const list = await this.#api.projectConversations(p.id, { q: this.#store.state.query });
      load = { status: 'ok', items: list.items, indexing: list.indexing };
    } catch (err) {
      load = { status: 'error', items: before?.items ?? [], indexing: null, message: errorMessage(err) };
    }
    if (request === this.#request) this.#put(p.id, load);
  }

  #put(id: string, load: ProjectSessions): void {
    this.#store.update(({ sessions }) => ({ sessions: withEntry(sessions, id, load) }));
  }

  search(query: string): void {
    this.#store.update({ query });
    clearTimeout(this.#searchTimer);
    this.#searchTimer = setTimeout(() => void this.loadSessions(), SEARCH_DEBOUNCE_MS);
  }

  /** The account's `/usage` readings of the last 7 days (kept on screen while asked again). */
  async loadHistory(accountId: string): Promise<void> {
    try {
      const readings = await this.#api.limitHistory(accountId);
      this.#store.update(({ history }) => ({ history: withEntry(history, accountId, readings) }));
    } catch (err) {
      this.#store.update(({ history }) => ({ history: withEntry(history, accountId, { error: errorMessage(err) }) }));
    }
  }
}
