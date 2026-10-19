// Fills the dashboard store from the API: the account list, then each account's limits (Claude Code's
// /usage, cached ~90s by the server; `fresh` bypasses it) and the active account's token usage.
// Which account gets which panel comes from `allowedActions` (readLimits / readTokenUsage).
// Every fresh figure is remembered for the next visit (last-known-figures.ts) and clears its "stale" mark.
import type { ApiClient } from '../shared/api-client.ts';
import type { AccountView, UsageLimitsReport } from '../shared/api-types.ts';
import { withEntry } from '../shared/store.ts';
import { errorMessage } from '../shared/toast.ts';
import { can } from './account-row-view.ts';
import { staleKey, type DashboardStore, type TokenUsageState } from './dashboard-store.ts';
import type { LastKnownFiguresCache } from './last-known-figures.ts';

export class DashboardData {
  readonly #api: ApiClient;
  readonly #store: DashboardStore;
  readonly #lastKnown: LastKnownFiguresCache;

  constructor(api: ApiClient, store: DashboardStore, lastKnown: LastKnownFiguresCache) {
    this.#api = api;
    this.#store = store;
    this.#lastKnown = lastKnown;
  }

  async loadAccounts({ fresh = false }: { fresh?: boolean } = {}): Promise<void> {
    let accounts: AccountView[];
    try {
      accounts = await this.#api.accounts();
    } catch (err) {
      this.#store.update({ listError: errorMessage(err) });
      return;
    }
    const ids = new Set(accounts.map((a) => a.id));
    const usageIds = new Set(accounts.filter((a) => can(a, 'readTokenUsage')).map((a) => a.id));
    this.#lastKnown.retain(ids);
    this.#store.update(({ limits, usage, stale }) => ({
      accounts,
      listError: null,
      limits: new Map([...limits].filter(([id]) => ids.has(id))),
      // Machine-wide numbers: never keep them for an account that is no longer the active one (B6)
      usage: new Map([...usage].filter(([id]) => usageIds.has(id))),
      // "Làm mới": the figures on screen stay, dimmed, until Claude answers again
      stale: fresh ? new Set([...stale, ...[...limits.keys()].map((id) => staleKey('limits', id))]) : stale,
    }));
    await Promise.all([
      ...accounts.filter((a) => usageIds.has(a.id)).map((a) => this.#loadTokenUsage(a.id)),
      ...accounts.filter((a) => can(a, 'readLimits')).map((a) => this.#loadLimits(a.id, fresh)),
    ]);
  }

  /**
   * The ↻ of the active account: limits read again past the server's 90s cache, token usage read again
   * (both shown dimmed with "đang cập nhật…" meanwhile). Only what `allowedActions` permits.
   */
  async refreshFigures(account: AccountView): Promise<void> {
    const limits = can(account, 'readLimits');
    const usage = can(account, 'readTokenUsage');
    const keys = [...(limits ? [staleKey('limits', account.id)] : []), ...(usage ? [staleKey('usage', account.id)] : [])];
    this.#store.update(({ stale }) => ({ stale: new Set([...stale, ...keys]) }));
    await Promise.all([limits && this.#loadLimits(account.id, true), usage && this.#loadTokenUsage(account.id)]);
  }

  async loadProjects(): Promise<void> {
    try {
      this.#store.update({ projects: await this.#api.memoryShares(), projectsError: null });
    } catch (err) {
      this.#store.update({ projectsError: errorMessage(err) });
    }
  }

  /** Once per page load: it runs `claude --version`, the answer only changes when Claude Code updates. */
  async loadCompatibility(): Promise<void> {
    try {
      this.#store.update({ compatibility: await this.#api.compatibility() });
    } catch {
      // informative only: the switch itself re-checks on the server
    }
  }

  async #loadLimits(id: string, fresh: boolean): Promise<void> {
    let report: UsageLimitsReport;
    try {
      report = await this.#api.limits(id, fresh);
    } catch (err) {
      report = { fetchedAt: new Date().toISOString(), error: errorMessage(err), code: 'INTERNAL', limits: [] };
    }
    this.#lastKnown.saveLimits(id, report);
    this.#store.update(({ limits, stale }) => ({ limits: withEntry(limits, id, report), stale: without(stale, staleKey('limits', id)) }));
  }

  async #loadTokenUsage(id: string): Promise<void> {
    let usage: TokenUsageState;
    try {
      const summary = await this.#api.tokenUsage(id);
      this.#lastKnown.saveUsage(id, summary);
      usage = summary;
    } catch (err) {
      usage = { error: errorMessage(err) };
    }
    this.#store.update((s) => ({ usage: withEntry(s.usage, id, usage), stale: without(s.stale, staleKey('usage', id)) }));
  }
}

function without(set: ReadonlySet<string>, key: string): ReadonlySet<string> {
  if (!set.has(key)) return set;
  const next = new Set(set);
  next.delete(key);
  return next;
}
