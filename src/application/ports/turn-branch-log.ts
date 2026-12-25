// Every turn branch the dashboard made or tried (app.db, plans/09 §4.4): where from, which turn, which new conversation,
// how it ended, what made it and how long it took. Facts only: never a prompt or a reply.

export type TurnBranchStatus = 'created' | 'opened' | 'open-failed' | 'failed';

export interface TurnBranchAttempt {
  readonly projectId: string | null;
  readonly accountId: string | null;
  readonly sourceSessionId: string;
  readonly sourceTurn: number;
  readonly sourceTurns: number;
  readonly branchPoint: string;
  /** null when the branch could not be made. */
  readonly branchSessionId: string | null;
  readonly status: TurnBranchStatus;
  readonly errorCode: string | null;
  readonly engine: string;
  readonly engineVersion: string | null;
  readonly toolVersion: string | null;
  readonly durationMs: number | null;
  /** ISO time. */
  readonly createdAt: string;
}

/** What a branch says about where it came from ("⑂ Branched from … · turn N"). */
export interface TurnBranchOrigin {
  readonly sourceSessionId: string;
  readonly sourceTurn: number;
  readonly createdAt: string;
}

export interface TurnBranchLog {
  /** Records an attempt; returns its id (for `finish`). */
  record(attempt: TurnBranchAttempt): number;
  /** How a created branch ended: opened in a terminal, or not. */
  finish(id: number, status: Extract<TurnBranchStatus, 'opened' | 'open-failed'>, errorCode?: string | null): void;
  /** Where these conversations were branched from (only the ones the dashboard made). */
  originsOf(sessionIds: readonly string[]): Map<string, TurnBranchOrigin>;
}
