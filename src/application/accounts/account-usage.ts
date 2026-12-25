// Usage of an account: limits from Claude Code's own `/usage` (any connected account) and token usage
// from the shared transcripts (machine-wide, so only for the active account: Claude Code does not
// record which account sent each message). Every successful `/usage` reading is also remembered
// (UsageLimitHistory) so the page can show the last real figures at once, in any browser.
import { assertAllowed } from '../../domain/account/account-policy.ts';
import { summarizeUsage, type TokenUsageSummary } from '../../domain/usage/usage-summary.ts';
import type { LimitsReading, UsageLimitHistory } from '../ports/usage-limit-history.ts';
import type { TokenUsageSource, UsageLimitsReport, UsageLimitsSource } from '../ports/usage-sources.ts';
import type { AccountReader } from './account-reader.ts';

/** How far back the limit chart goes: one weekly window. */
const HISTORY_MS = 7 * 24 * 3600 * 1000;

export interface AccountUsageDeps {
  readonly reader: AccountReader;
  readonly limits: UsageLimitsSource;
  readonly transcripts: TokenUsageSource;
  readonly history: UsageLimitHistory;
  readonly now?: () => number;
}

export class AccountUsage {
  readonly #deps: AccountUsageDeps;
  readonly #now: () => number;

  constructor(deps: AccountUsageDeps) {
    this.#deps = deps;
    this.#now = deps.now ?? Date.now;
  }

  /** `fresh` skips the short cache. */
  async limits(accountId: string, { fresh }: { fresh: boolean }): Promise<UsageLimitsReport> {
    const { account, state, location } = this.#deps.reader.entry(accountId);
    assertAllowed(state, 'readLimits');
    const report = await this.#deps.limits.read({ id: account.id, envConfigDir: location.envConfigDir }, { fresh });
    if (!('error' in report)) this.#deps.history.record(account.id, { fetchedAt: report.fetchedAt, limits: report.limits });
    return report;
  }

  /** The last real `/usage` figures of every account (shown dimmed until fresh ones arrive). */
  lastKnownLimits(): Record<string, LimitsReading> {
    return this.#deps.history.latest();
  }

  /** The account's `/usage` readings of the last 7 days, oldest first (a row only when a figure changed). */
  limitHistory(accountId: string): LimitsReading[] {
    const { account, state } = this.#deps.reader.entry(accountId);
    assertAllowed(state, 'readLimits');
    return this.#deps.history.since(account.id, new Date(this.#now() - HISTORY_MS));
  }

  async tokenUsage(accountId: string): Promise<TokenUsageSummary> {
    const { state, location } = this.#deps.reader.entry(accountId);
    assertAllowed(state, 'readTokenUsage');
    return summarizeUsage(await this.#deps.transcripts.read(location.projectsDir), this.#now());
  }
}
