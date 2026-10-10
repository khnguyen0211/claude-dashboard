// State of the dashboard page (/manage/): what the server said last, plus per-browser conveniences
// (expanded rows, working folder) remembered in localStorage. Components render from it.
import type { AccountView, CompatibilityView, KnownProjects, TokenUsageSummary, UsageLimitsReport } from '../shared/api-types.ts';
import { Store } from '../shared/store.ts';

/** A web login in progress or failed, shown under its account (or in the connect popup). */
export interface LoginPanelState {
  readonly status: 'waiting' | 'failed';
  readonly url: string | null;
  readonly error: string | null;
}

export type TokenUsageState = TokenUsageSummary | { readonly error: string };

export interface DashboardState {
  /** null until the first answer (nothing rendered yet). */
  readonly accounts: readonly AccountView[] | null;
  readonly listError: string | null;
  readonly limits: ReadonlyMap<string, UsageLimitsReport>;
  /** Token usage is machine-wide: only ever kept for the account active right now (B6). */
  readonly usage: ReadonlyMap<string, TokenUsageState>;
  readonly logins: ReadonlyMap<string, LoginPanelState>;
  readonly openIds: ReadonlySet<string>;
  /** "<action>:<accountId>" of row buttons whose request is running. */
  readonly busy: ReadonlySet<string>;
  readonly projects: KnownProjects | null;
  readonly projectsError: string | null;
  readonly compatibility: CompatibilityView | null;
}

const OPEN_KEY = 'openAccounts';
const CWD_KEY = 'cwd';

/** localStorage that never throws (private windows, blocked storage). */
export const browserPrefs = {
  get<T>(key: string, fallback: T): T {
    try {
      return (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  },
};

export type DashboardStore = Store<DashboardState>;

export function createDashboardStore(): DashboardStore {
  const store = new Store<DashboardState>({
    accounts: null,
    listError: null,
    limits: new Map(),
    usage: new Map(),
    logins: new Map(),
    openIds: new Set(browserPrefs.get<string[]>(OPEN_KEY, [])),
    busy: new Set(),
    projects: null,
    projectsError: null,
    compatibility: null,
  });
  let lastOpen = store.state.openIds;
  store.subscribe(({ openIds }) => {
    if (openIds === lastOpen) return;
    lastOpen = openIds;
    browserPrefs.set(OPEN_KEY, [...openIds]);
  });
  return store;
}

export function setOpen(store: DashboardStore, id: string, open: boolean): void {
  const ids = store.state.openIds;
  if (ids.has(id) === open) return;
  const next = new Set(ids);
  if (open) next.add(id);
  else next.delete(id);
  store.update({ openIds: next });
}

/** The working folder field of the top bar ("Mở Claude" opens a terminal there). */
export const workDir = {
  load: (): string => browserPrefs.get(CWD_KEY, ''),
  save: (value: string): void => browserPrefs.set(CWD_KEY, value),
};
