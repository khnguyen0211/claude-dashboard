// The one answer to "what runs right now?" for everything the pages show (plan 18, C4): the dots of the projects, the counts of
// the accounts, the marks of the conversations. Listing costs a PowerShell and a `claude agents --json` per account (1-3 s), so
// one answer is kept a few seconds and shared by whoever asks meanwhile. `forget` = something was just opened or closed.
// Only for showing: a switch, a sign-out and a removal ask the machine itself (ClaudeSessionManager), never this.
import type { ClaudeSessionList, ClaudeSessionManager } from '../../application/ports/claude-session-manager.ts';
import type { RunningSessions } from '../../application/ports/running-sessions.ts';
import type { RunningKind } from '../../domain/conversation/conversation-policy.ts';

const KEPT_MS = 5000;

export class SharedSessionList implements Pick<ClaudeSessionManager, 'list'>, RunningSessions {
  readonly #sessions: Pick<ClaudeSessionManager, 'list'>;
  readonly #now: () => number;
  /** `at`: when the answer came; null = still being read, shared by whoever asks. */
  #kept: { at: number | null; readonly list: Promise<ClaudeSessionList> } | null = null;

  constructor(sessions: Pick<ClaudeSessionManager, 'list'>, now: () => number = Date.now) {
    this.#sessions = sessions;
    this.#now = now;
  }

  list(): Promise<ClaudeSessionList> {
    if (this.#kept && (this.#kept.at === null || this.#now() - this.#kept.at < KEPT_MS)) return this.#kept.list;
    const kept: { at: number | null; readonly list: Promise<ClaudeSessionList> } = { at: null, list: this.#sessions.list() };
    this.#kept = kept;
    kept.list.then(
      () => (kept.at = this.#now()),
      () => {
        if (this.#kept === kept) this.#kept = null; // a failed read is not kept
      },
    );
    return kept.list;
  }

  forget(): void {
    this.#kept = null;
  }

  /**
   * Session id -> how it runs. `kind` is what `claude agents --json` prints ("interactive", "background"; checked with 2.1.304);
   * processes it does not describe have no session id and belong to no conversation.
   */
  async bySessionId(): Promise<ReadonlyMap<string, Exclude<RunningKind, null>>> {
    const { sessions } = await this.list();
    return new Map(
      sessions.flatMap((s) =>
        s.sessionId ? [[s.sessionId.toLowerCase(), s.kind === 'background' ? 'background' : 'interactive'] as const] : [],
      ),
    );
  }
}
