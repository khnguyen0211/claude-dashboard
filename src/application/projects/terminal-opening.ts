// Opening Claude Code in a terminal, the one chain of steps for a project, a conversation and any folder (plan 18, C5):
//   `check` before anything slow: the account may open one, no switch running (rule 1)
//   `open`: still no switch, and the account as it is NOW (finding a conversation or branching it takes seconds, T7)
//     -> another account than the machine's: its config folder shares the owner's setup -> the terminal
//     -> recorded (project, account, conversation) -> ProjectLaunched
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { TerminalApp } from '../../domain/settings/app-settings.ts';
import type { AppSettings } from '../ports/app-settings.ts';
import type { EventPublisher } from '../ports/event-bus.ts';
import type { LaunchLog, LaunchMode } from '../ports/launch-log.ts';
import type { MachineLockPort } from '../ports/machine-lock.ts';
import type { ClaudeSessionSpec, TerminalLauncher } from '../ports/terminal-launcher.ts';
import type { LaunchAccount, LaunchAccounts } from './launch-account.ts';

export interface TerminalOpeningDeps {
  readonly accounts: Pick<LaunchAccounts, 'resolve' | 'prepare'>;
  readonly lock: Pick<MachineLockPort, 'holder'>;
  readonly launcher: Pick<TerminalLauncher, 'open'>;
  readonly launches: Pick<LaunchLog, 'record'>;
  readonly settings: Pick<AppSettings, 'all'>;
  readonly events: EventPublisher;
  readonly now?: () => Date;
}

export interface Opening {
  /** null = the machine's account. */
  readonly accountId: string | null;
  /** null = a folder that is not a project. */
  readonly projectId: string | null;
  /** In the window's title. */
  readonly name: string;
  readonly cwd: string;
  readonly session: ClaudeSessionSpec;
  /** How it is recorded, when that is not the session's own kind. */
  readonly mode?: LaunchMode;
  /** The conversation it was copied from, whole or up to a turn. */
  readonly copyOf?: string | null;
}

export interface Opened {
  /** The conversation that was opened; null = the owner picks one in Claude Code's own list. */
  readonly sessionId: string | null;
  readonly accountEmail: string;
  readonly terminal: TerminalApp;
}

export class TerminalOpening {
  readonly #deps: TerminalOpeningDeps;

  constructor(deps: TerminalOpeningDeps) {
    this.#deps = deps;
  }

  /** The account a terminal would open with; throws what `open` would refuse for. */
  check(accountId: string | null): LaunchAccount {
    const account = this.#deps.accounts.resolve(accountId);
    if (this.#deps.lock.holder()) throw new DomainError('SWITCH_IN_PROGRESS');
    return account;
  }

  async open({ accountId, projectId, name, cwd, session, mode, copyOf = null }: Opening): Promise<Opened> {
    const { accounts, launcher, launches, settings, events } = this.#deps;
    const account = this.check(accountId);
    const { terminal } = settings.all();
    accounts.prepare(account);
    const title = account.ownConfig ? `${name} · ${account.email}` : name; // which tab is which account
    await launcher.open({ target: account.target, session, cwd, title, terminal });

    const sessionId = session.kind === 'choose' ? null : session.kind === 'fork' ? session.copyId : session.sessionId;
    // Which conversation the owner picks in Claude Code's list is not known here: only a known one is recorded
    if (session.kind !== 'choose' && sessionId) {
      const launchedAt = (this.#deps.now?.() ?? new Date()).toISOString();
      launches.record({ projectId, accountId: account.accountId, sessionId, mode: mode ?? session.kind, cwd, launchedAt });
    }
    events.publish({ type: 'ProjectLaunched', projectId, sessionId, mode: mode ?? session.kind, copyOf });
    return { sessionId, accountEmail: account.email, terminal };
  }
}
