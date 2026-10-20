// Every time the dashboard opens Claude Code for a project (app.db). Real facts recorded at launch time:
// which account was the machine's, which conversation was opened (its id is always known up front).

export type LaunchMode = 'new' | 'continue' | 'resume' | 'fork';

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
