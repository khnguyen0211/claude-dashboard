// RunningSessions over the session inventory (`claude agents --json` + OS processes, ~0.3–1 s per call),
// cached a few seconds and shared by concurrent callers: the conversation list refreshes every 30 s per open
// tab. `kind` is what `claude agents --json` prints ("interactive", "background"; checked with 2.1.304);
// processes it does not describe have no session id and are not attached to any conversation.
import type { ClaudeSessionManager } from '../../application/ports/claude-session-manager.ts';
import type { RunningSessions } from '../../application/ports/running-sessions.ts';
import type { RunningKind } from '../../domain/conversation/conversation-policy.ts';

const CACHE_MS = 5000;

type Running = ReadonlyMap<string, Exclude<RunningKind, null>>;

export class CachedRunningSessions implements RunningSessions {
  readonly #sessions: Pick<ClaudeSessionManager, 'list'>;
  readonly #now: () => number;
  #cached: { at: number; value: Promise<Running> } | null = null;

  constructor(sessions: Pick<ClaudeSessionManager, 'list'>, now: () => number = Date.now) {
    this.#sessions = sessions;
    this.#now = now;
  }

  bySessionId(): Promise<Running> {
    const now = this.#now();
    if (this.#cached && now - this.#cached.at < CACHE_MS) return this.#cached.value;
    const value = this.#read();
    this.#cached = { at: now, value };
    value.catch(() => (this.#cached = null)); // a failed read is not cached
    return value;
  }

  async #read(): Promise<Running> {
    const running = new Map<string, Exclude<RunningKind, null>>();
    for (const s of (await this.#sessions.list()).sessions) {
      if (s.sessionId) running.set(s.sessionId.toLowerCase(), s.kind === 'background' ? 'background' : 'interactive');
    }
    return running;
  }
}
