// Fills the dashboard store from the API: the account list, then each account's limits (Claude Code's
// /usage, cached ~90s by the server; `fresh` bypasses it) and the active account's token usage.
// Which account gets which panel comes from `allowedActions` (readLimits / readTokenUsage).
import type { ApiClient } from '../shared/api-client.ts';
import type { AccountView, UsageLimitsReport } from '../shared/api-types.ts';
import { withEntry } from '../shared/store.ts';
import { errorMessage } from '../shared/toast.ts';
import { can } from './account-row-view.ts';
import type { DashboardStore, TokenUsageState } from './dashboard-store.ts';

export class DashboardData {
  readonly #api: ApiClient;
  readonly #store: DashboardStore;

  constructor(api: ApiClient, store: DashboardStore) {
    this.#api = api;
    this.#store = store;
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
    this.#store.update(({ limits, usage }) => ({
      accounts,
      listError: null,
      limits: new Map([...limits].filter(([id]) => ids.has(id))),
      // Machine-wide numbers: never keep them for an account that is no longer the active one (B6)
      usage: new Map([...usage].filter(([id]) => usageIds.has(id))),
    }));
    await Promise.all([
      ...accounts.filter((a) => usageIds.has(a.id)).map((a) => this.#loadTokenUsage(a.id)),
      ...accounts.filter((a) => can(a, 'readLimits')).map((a) => this.#loadLimits(a.id, fresh)),
    ]);
  }

  async loadProjects(): Promise<void> {
    try {
      this.#store.update({ projects: await this.#api.projects(), projectsError: null });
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
    this.#store.update(({ limits }) => ({ limits: withEntry(limits, id, report) }));
  }

  async #loadTokenUsage(id: string): Promise<void> {
    let usage: TokenUsageState;
    try {
      usage = await this.#api.tokenUsage(id);
    } catch (err) {
      usage = { error: errorMessage(err) };
    }
    this.#store.update((s) => ({ usage: withEntry(s.usage, id, usage) }));
  }
}
