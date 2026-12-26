// Which accounts Claude Code sessions are using right now. An account can run in terminals of its own next to the
// machine's account (plans/16), so logging it out or removing it must not pull the token away under a running session.
import { DomainError } from '../../domain/shared/domain-error.ts';
import { CHROME_BRIDGE, type ClaudeSessionManager } from '../ports/claude-session-manager.ts';
import type { ConfigOwner } from '../ports/project-memory.ts';

export interface RunningAccountsDeps {
  /** The machine itself: what signing out and removing decide on. */
  readonly sessions: Pick<ClaudeSessionManager, 'list'>;
  /** What the pages show; may be a few seconds old. */
  readonly shown: Pick<ClaudeSessionManager, 'list'>;
  /** Who ~/.claude belongs to: the account of every session without one of its own. */
  readonly owner: () => ConfigOwner;
}

export class RunningAccounts {
  readonly #deps: RunningAccountsDeps;

  constructor(deps: RunningAccountsDeps) {
    this.#deps = deps;
  }

  /** Account id → conversations open with it (processes without one, like the Chrome bridge, do not count). */
  async counts(): Promise<Record<string, number>> {
    const machine = this.#deps.owner().id;
    const counts: Record<string, number> = {};
    for (const s of (await this.#deps.shown.list()).sessions) {
      if (!s.sessionId) continue;
      const id = s.account?.id ?? machine;
      counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  }

  /**
   * ACCOUNT_IN_USE when a terminal of its own runs with this account; SESSIONS_UNKNOWN when that cannot be told: its sessions
   * could not be read and a Claude Code runs that nobody named. No such process = nothing can be running with it.
   */
  async assertIdle(accountId: string): Promise<void> {
    const { sessions, unread } = await this.#deps.sessions.list();
    const count = sessions.filter((s) => s.account?.id === accountId).length;
    if (count) throw new DomainError('ACCOUNT_IN_USE', { count });
    const unnamed = sessions.some((s) => !s.sessionId && s.kind !== CHROME_BRIDGE);
    if (unread.includes(accountId) && unnamed) throw new DomainError('SESSIONS_UNKNOWN');
  }

  /**
   * Claude Code processes that would lose the machine's account: every one without an account of its own. Counted from the
   * processes, so the number is there even when Claude Code cannot name them.
   */
  async onMachineAccount(): Promise<number> {
    const { sessions } = await this.#deps.sessions.list();
    return sessions.filter((s) => s.account === null && s.kind !== CHROME_BRIDGE).length;
  }
}
