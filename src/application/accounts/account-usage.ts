// Usage of an account: limits from Claude Code's own `/usage` (any connected account) and token usage
// from the shared transcripts (machine-wide, so only for the active account: Claude Code does not
// record which account sent each message).
import { assertAllowed } from '../../domain/account/account-policy.ts';
import { summarizeUsage, type TokenUsageSummary } from '../../domain/usage/usage-summary.ts';
import type { TokenUsageSource, UsageLimitsReport, UsageLimitsSource } from '../ports/usage-sources.ts';
import type { AccountReader } from './account-reader.ts';

export class AccountUsage {
  readonly #reader: AccountReader;
  readonly #limits: UsageLimitsSource;
  readonly #transcripts: TokenUsageSource;
  readonly #now: () => number;

  constructor({
    reader,
    limits,
    transcripts,
    now = Date.now,
  }: {
    reader: AccountReader;
    limits: UsageLimitsSource;
    transcripts: TokenUsageSource;
    now?: () => number;
  }) {
    this.#reader = reader;
    this.#limits = limits;
    this.#transcripts = transcripts;
    this.#now = now;
  }

  /** `fresh` skips the short cache. */
  limits(accountId: string, { fresh }: { fresh: boolean }): Promise<UsageLimitsReport> {
    const { account, state, location } = this.#reader.entry(accountId);
    assertAllowed(state, 'readLimits');
    return this.#limits.read({ id: account.id, envConfigDir: location.envConfigDir }, { fresh });
  }

  async tokenUsage(accountId: string): Promise<TokenUsageSummary> {
    const { state, location } = this.#reader.entry(accountId);
    assertAllowed(state, 'readTokenUsage');
    return summarizeUsage(await this.#transcripts.read(location.projectsDir), this.#now());
  }
}
