// Where usage numbers come from. Limits: Claude Code's own `/usage` (Anthropic's numbers, cached
// briefly). Token usage: the API usage recorded in the shared session transcripts.
import type { TokenUsageEntry } from '../../domain/usage/usage-summary.ts';
import type { ErrorCode } from '../../domain/shared/error-codes.ts';
import type { ClaudeConfigTarget } from './claude-cli.ts';

export type UsageLimitKind = 'session' | 'week' | 'other';

/** How far into its window a limit is, as Claude Code reported it at `fetchedAt` (not a live clock). */
export type WindowProgress =
  | { readonly unit: 'minute'; readonly elapsed: number; readonly total: number }
  /** `elapsed` = the number of the current day: 7 of 7 is the last day, not a finished window. */
  | { readonly unit: 'day'; readonly elapsed: number; readonly total: number };

export interface UsageLimit {
  readonly label: string;
  readonly kind: UsageLimitKind;
  readonly scope: string | null;
  readonly percent: number;
  readonly resetsText: string | null;
  readonly resetsAt: string | null;
  /** Absent when Claude Code did not report it, and in stored readings (it is only true when read). */
  readonly progress?: WindowProgress;
}

/** One of Claude Code's hints on what uses the limits: the share of usage it is about, in Claude's own words. */
export interface UsageTip {
  readonly percent: number;
  readonly title: string;
  readonly detail: string | null;
}

export interface UsageShare {
  readonly name: string;
  readonly percent: number;
}

export interface UsageShareGroup {
  readonly kind: 'skill' | 'subagent' | 'mcp-server' | 'other';
  /** Claude's own name of the group (shown for `other`). */
  readonly label: string;
  readonly shares: readonly UsageShare[];
}

export interface UsagePeriod {
  readonly amount: number;
  readonly unit: 'hour' | 'day';
  readonly requests: number;
  readonly sessions: number;
  readonly tips: readonly UsageTip[];
  readonly groups: readonly UsageShareGroup[];
}

/** What uses the limits, from the sessions of this machine only. Claude's approximation: shares overlap. */
export interface UsageContributors {
  /** Claude's own caveat. */
  readonly note: string;
  readonly periods: readonly UsagePeriod[];
}

/** A failed read is data for the UI (Claude's own message), not an exception. */
export type UsageLimitsReport =
  | {
      readonly fetchedAt: string;
      readonly raw: string;
      readonly limits: UsageLimit[];
      readonly note: string;
      /** null: Claude Code reported none. Absent: a report a browser kept from before this field existed. */
      readonly contributors?: UsageContributors | null;
    }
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
