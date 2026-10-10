// Where usage numbers come from. Limits: Claude Code's own `/usage` (Anthropic's numbers, cached
// briefly). Token usage: the API usage recorded in the shared session transcripts.
import type { TokenUsageEntry } from '../../domain/usage/usage-summary.ts';
import type { ErrorCode } from '../../domain/shared/error-codes.ts';
import type { ClaudeConfigTarget } from './claude-cli.ts';

export type UsageLimitKind = 'session' | 'week' | 'other';

export interface UsageLimit {
  readonly label: string;
  readonly kind: UsageLimitKind;
  readonly scope: string | null;
  readonly percent: number;
  readonly resetsText: string | null;
  readonly resetsAt: string | null;
}

/** A failed read is data for the UI (Claude's own message), not an exception. */
export type UsageLimitsReport =
  | { readonly fetchedAt: string; readonly raw: string; readonly limits: UsageLimit[]; readonly note: string }
  | { readonly fetchedAt: string; readonly error: string; readonly code: ErrorCode | 'INTERNAL'; readonly limits: [] };

export interface LimitsTarget extends ClaudeConfigTarget {
  readonly id: string;
}

export interface UsageLimitsSource {
  read(account: LimitsTarget, options: { fresh: boolean }): Promise<UsageLimitsReport>;
  /** Forget cached limits of an account (its usage window or token just changed). */
  invalidate(accountId: string): void;
}

export interface TokenUsageSource {
  /** Deduplicated API usage entries of the last 30 days found under a projects dir, by time. */
  read(projectsDir: string): Promise<TokenUsageEntry[]>;
}
