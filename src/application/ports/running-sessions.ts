// Which conversations a Claude Code process has open right now, by session id. Only Claude Code's own
// report counts (`claude agents --json`): /clear, /resume and /branch switch a process to another session,
// so a command line says which session a process STARTED with, not which one it writes now.
import type { RunningKind } from '../../domain/conversation/conversation-policy.ts';

export interface RunningSessions {
  /** Session id → how it runs; a conversation that is not running is absent. */
  bySessionId(): Promise<ReadonlyMap<string, Exclude<RunningKind, null>>>;
}
