// The last limits and token usage this browser received, kept in localStorage so the next visit shows
// them at once (dimmed, "đang cập nhật…") while fresh ones load: `claude -p /usage` takes seconds.
// Only real figures Claude reported (with the time they were read), never made-up ones; errors are not
// kept. Per browser, non-secret (percentages, token counts), dropped after a week.
import type { TokenUsageSummary, UsageLimitsReport } from '../shared/api-types.ts';

const KEY = 'lastKnownFigures.v1';
const MAX_AGE_MS = 7 * 24 * 3600 * 1000;

export interface LastKnownFigures {
  readonly limits: Readonly<Record<string, UsageLimitsReport>>;
  readonly usage: Readonly<Record<string, TokenUsageSummary>>;
}

/** The slice of localStorage this needs (tests pass a Map-backed one). */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const EMPTY: LastKnownFigures = { limits: {}, usage: {} };

export class LastKnownFiguresCache {
  readonly #storage: () => KeyValueStorage | null;
  readonly #now: () => number;

  constructor({ storage = () => localStorage, now = Date.now }: { storage?: () => KeyValueStorage | null; now?: () => number } = {}) {
    this.#storage = () => {
      try {
        return storage();
      } catch {
        return null; // blocked storage (private window, policy)
      }
    };
    this.#now = now;
  }

  load(): LastKnownFigures {
    try {
      const raw = this.#storage()?.getItem(KEY);
      if (!raw) return EMPTY;
      const saved = JSON.parse(raw) as LastKnownFigures & { savedAt?: number };
      if (!saved.savedAt || this.#now() - saved.savedAt > MAX_AGE_MS) return EMPTY;
      return { limits: saved.limits ?? {}, usage: saved.usage ?? {} };
    } catch {
      return EMPTY;
    }
  }

  saveLimits(accountId: string, report: UsageLimitsReport): void {
    if ('error' in report) return; // an error is not a figure worth showing again
    this.#save((f) => ({ ...f, limits: { ...f.limits, [accountId]: report } }));
  }

  saveUsage(accountId: string, summary: TokenUsageSummary): void {
    this.#save((f) => ({ ...f, usage: { [accountId]: summary } })); // machine-wide: only the active account's
  }

  /** Keep only accounts that still exist. */
  retain(accountIds: ReadonlySet<string>): void {
    const keep = <T>(r: Readonly<Record<string, T>>) => Object.fromEntries(Object.entries(r).filter(([id]) => accountIds.has(id)));
    this.#save((f) => ({ limits: keep(f.limits), usage: keep(f.usage) }));
  }

  #save(change: (figures: LastKnownFigures) => LastKnownFigures): void {
    try {
      this.#storage()?.setItem(KEY, JSON.stringify({ ...change(this.load()), savedAt: this.#now() }));
    } catch {
      // full or blocked storage: the page still works, the next visit just waits for fresh figures
    }
  }
}
