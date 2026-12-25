// Past readings of Claude Code's `/usage` per account (app.db). Only real figures Claude reported, with
// the time they were read: the page shows the last ones at once (dimmed) while a fresh `/usage` runs,
// in any browser. Errors are never stored (they are not figures).
import type { UsageLimit } from './usage-sources.ts';

export interface LimitsReading {
  /** When Claude Code reported these figures (ISO). */
  readonly fetchedAt: string;
  readonly limits: readonly UsageLimit[];
}

export interface UsageLimitHistory {
  /** Stores a successful reading; skipped when the figures equal the account's latest stored ones. */
  record(accountId: string, reading: LimitsReading): void;
  /** The latest stored reading of every account that has one. */
  latest(): Record<string, LimitsReading>;
  /** The account's readings from `from` on, oldest first. */
  since(accountId: string, from: Date): LimitsReading[];
  /** Drops readings older than `before`; returns how many rows went. */
  prune(before: Date): number;
}
