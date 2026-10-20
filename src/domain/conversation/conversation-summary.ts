// What the dashboard knows about one Claude Code conversation (one transcript file), folded from its
// facts (fold-facts.ts). Immutable; only real facts Claude Code wrote, or plain counts / sums of them.
// Prompts are kept as short excerpts only (decision 47); replies, tool results and thinking never.
import type { SessionOrigin, UsageFact } from './transcript-fact.ts';

export interface TokenTotals {
  readonly input: number;
  readonly output: number;
  readonly cacheWrite: number;
  readonly cacheRead: number;
}

export interface ConversationSummary {
  /** = the transcript file name (Claude Code's session id). */
  readonly sessionId: string;
  /**
   * Folder Claude Code keeps the session under: where it started (its transcript folder is named after it,
   * measured 266/266), or where `/cd` moved it. Owns the conversation; resume opens there.
   */
  readonly homeCwd: string | null;
  /** Where it was started; a script session (`claude -p` / Agent SDK) is hidden like /resume hides it. */
  readonly startedFrom: SessionOrigin | null;
  /** Slash command the session opened with (null when it opened with a prompt): `/loop` sessions are hidden. */
  readonly firstCommand: string | null;
  readonly ccVersion: string | null;
  readonly branch: string | null;
  readonly customTitle: string | null;
  readonly aiTitle: string | null;
  readonly legacySummary: string | null;
  readonly firstPrompt: string | null;
  readonly lastPrompt: string | null;
  readonly startedAt: string | null;
  readonly lastActivityAt: string | null;
  /** Prompts the owner sent in this file (rewound branches included: each was really sent). */
  readonly prompts: number;
  /** Claude answered at least once (a session that only ran /usage has no reply: never resumed). */
  readonly hasReply: boolean;
  readonly tokens: TokenTotals;
  readonly models: readonly string[];
  /** The last usage folded, so a message whose lines span two incremental reads is replaced, not added. */
  readonly lastUsage: UsageFact | null;
}

export const NO_TOKENS: TokenTotals = { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };

export function emptySummary(sessionId: string): ConversationSummary {
  return {
    sessionId,
    homeCwd: null,
    startedFrom: null,
    firstCommand: null,
    ccVersion: null,
    branch: null,
    customTitle: null,
    aiTitle: null,
    legacySummary: null,
    firstPrompt: null,
    lastPrompt: null,
    startedAt: null,
    lastActivityAt: null,
    prompts: 0,
    hasReply: false,
    tokens: NO_TOKENS,
    models: [],
    lastUsage: null,
  };
}
