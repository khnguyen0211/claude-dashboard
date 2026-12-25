// Which accounts Claude Code sessions are using right now. An account can run in terminals of its own next to the
// machine's account (plans/16), so logging it out or removing it must not pull the token away under a running session.
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { ClaudeSessionManager } from '../ports/claude-session-manager.ts';
import type { ConfigOwner } from '../ports/project-memory.ts';

export interface RunningAccountsDeps {
  readonly sessions: Pick<ClaudeSessionManager, 'list'>;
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
    for (const s of await this.#deps.sessions.list()) {
      if (!s.sessionId) continue;
      const id = s.account?.id ?? machine;
      counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  }

  /** ACCOUNT_IN_USE when a terminal of its own runs with this account. */
  async assertIdle(accountId: string): Promise<void> {
    const count = (await this.#deps.sessions.list()).filter((s) => s.account?.id === accountId).length;
    if (count) throw new DomainError('ACCOUNT_IN_USE', { count });
  }
}
