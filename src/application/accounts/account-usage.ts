// Usage of an account: limits from Claude Code's own `/usage` (any connected account) and token usage
// from the shared transcripts (machine-wide, so only for the active account: Claude Code does not
// record which account sent each message).
import { assertAllowed } from '../../domain/account/account-policy.ts';
import { summarizeUsage, type TokenUsageSummary } from '../../domain/usage/usage-summary.ts';
import type { TokenUsageSource, UsageLimitsReport, UsageLimitsSource } from '../ports/usage-sources.ts';
import type { AccountReader } from './account-reader.ts';

export interface AccountUsageDeps {
  readonly reader: AccountReader;
  readonly limits: UsageLimitsSource;
  readonly transcripts: TokenUsageSource;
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
  limits(accountId: string, { fresh }: { fresh: boolean }): Promise<UsageLimitsReport> {
    const { account, state, location } = this.#deps.reader.entry(accountId);
    assertAllowed(state, 'readLimits');
    return this.#deps.limits.read({ id: account.id, envConfigDir: location.envConfigDir }, { fresh });
  }

  async tokenUsage(accountId: string): Promise<TokenUsageSummary> {
    const { state, location } = this.#deps.reader.entry(accountId);
    assertAllowed(state, 'readTokenUsage');
    return summarizeUsage(await this.#deps.transcripts.read(location.projectsDir), this.#now());
  }
}
