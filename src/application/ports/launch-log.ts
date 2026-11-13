// Every time the dashboard opens Claude Code for a project (app.db). Real facts recorded at launch time:
// which account was the machine's, which conversation was opened (its id is always known up front).

/** `continue` (Claude Code's latest conversation) is no longer launched (decision 53): only rows recorded before 21/10/2026. */
export type LaunchMode = 'new' | 'continue' | 'resume' | 'fork' | 'turn-branch';

export interface Launch {
  readonly projectId: string | null;
  readonly accountId: string | null;
  readonly sessionId: string;
  readonly mode: LaunchMode;
  readonly cwd: string;
  /** ISO time. */
  readonly launchedAt: string;
}

export interface LaunchLog {
  record(launch: Launch): void;
  /** The latest launch of every project that has one. */
  lastByProject(): Map<string, Launch>;
  /** The latest launch of each of these conversations that the dashboard opened. */
  lastBySession(sessionIds: readonly string[]): Map<string, Launch>;
}
