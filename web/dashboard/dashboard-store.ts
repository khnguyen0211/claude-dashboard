// State of the dashboard page (/manage/): what the server said last, plus per-browser conveniences
// (working folder) remembered in localStorage. Components render from it.
import type { AccountView, CompatibilityView, TokenUsageSummary, UsageLimitsReport } from '../shared/api-types.ts';
import { Store } from '../shared/store.ts';
import type { LastKnownFigures } from './last-known-figures.ts';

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
  /** "<action>:<accountId>" of row buttons whose request is running. */
  readonly busy: ReadonlySet<string>;
  readonly compatibility: CompatibilityView | null;
  /**
   * "limits:<id>" / "usage:<id>": the figure shown is the one from the previous visit (last-known-figures.ts),
   * a fresh one is on its way. Rendered dimmed with its own time.
   */
  readonly stale: ReadonlySet<string>;
}

export const staleKey = (kind: 'limits' | 'usage', accountId: string): string => `${kind}:${accountId}`;

const CWD_KEY = 'cwd';

/** localStorage that never throws (private windows, blocked storage). */
const browserPrefs = {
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

/** `lastKnown`: figures of the previous visit, shown (dimmed) until fresh ones arrive. */
export function createDashboardStore(lastKnown: LastKnownFigures = { limits: {}, usage: {} }): DashboardStore {
  return new Store<DashboardState>({
    accounts: null,
    listError: null,
    limits: new Map(Object.entries(lastKnown.limits)),
    usage: new Map(Object.entries(lastKnown.usage)),
    logins: new Map(),
    busy: new Set(),
    compatibility: null,
    stale: new Set([
      ...Object.keys(lastKnown.limits).map((id) => staleKey('limits', id)),
      ...Object.keys(lastKnown.usage).map((id) => staleKey('usage', id)),
    ]),
  });
}

/** The working folder field of the active account's panel ("Open Claude" opens a terminal there; account-hero.ts). */
export const workDir = {
  load: (): string => browserPrefs.get(CWD_KEY, ''),
  save: (value: string): void => browserPrefs.set(CWD_KEY, value),
};
