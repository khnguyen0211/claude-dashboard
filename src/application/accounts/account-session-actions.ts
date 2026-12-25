// Logging an account in or out, and opening Claude Code for it. Each asserts the account policy:
// e.g. the active account's token (THE token of the machine) is never re-logged in from here, and
// Claude is only opened for the active account (login windows excepted).
import { assertAllowed, type AccountAction } from '../../domain/account/account-policy.ts';
import type { ClaudeCli } from '../ports/claude-cli.ts';
import type { ClaudeLogins, LoginView } from '../ports/claude-logins.ts';
import type { EventPublisher } from '../ports/event-bus.ts';
import type { MachineLockPort } from '../ports/machine-lock.ts';
import type { TerminalLaunch, TerminalLauncher, TerminalMode } from '../ports/terminal-launcher.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { AccountEntry, AccountReader } from './account-reader.ts';
import type { RunningAccounts } from './running-accounts.ts';

const TERMINAL_ACTIONS: Readonly<Record<TerminalMode, AccountAction>> = {
  run: 'openTerminal',
  continue: 'continueSession',
  login: 'login',
};

const isTerminalMode = (mode: unknown): mode is TerminalMode => typeof mode === 'string' && Object.hasOwn(TERMINAL_ACTIONS, mode);

/** What the login and terminal adapters need to know about an account. */
function targetOf({ account, state, location }: AccountEntry) {
  return {
    id: account.id,
    isActive: state === 'active',
    draft: account.draft,
    vaultDir: account.vaultDir,
    envConfigDir: location.envConfigDir,
    profile: account.profile,
  };
}

export interface AccountSessionDeps {
  readonly reader: AccountReader;
  readonly logins: ClaudeLogins;
  readonly cli: Pick<ClaudeCli, 'logout'>;
  readonly terminal: TerminalLauncher;
  readonly events: EventPublisher;
  /** Refuses to log out an account whose own terminals are running (plans/16). */
  readonly running: Pick<RunningAccounts, 'assertIdle'>;
  /** A terminal starts a token-using claude: not while a switch holds the lock (rule 1). */
  readonly lock: Pick<MachineLockPort, 'holder'>;
}

export class AccountSessionActions {
  readonly #deps: AccountSessionDeps;

  constructor(deps: AccountSessionDeps) {
    this.#deps = deps;
  }

  startLogin(accountId: string, email: string | undefined): LoginView {
    const entry = this.#deps.reader.entry(accountId);
    assertAllowed(entry.state, 'login');
    return this.#deps.logins.start(targetOf(entry), email);
  }

  submitLoginCode(accountId: string, code: string | undefined): LoginView {
    this.#deps.reader.entry(accountId); // ACCOUNT_NOT_FOUND for an unknown id
    return this.#deps.logins.submitCode(accountId, code);
  }

  loginStatus(accountId: string): LoginView {
    this.#deps.reader.entry(accountId);
    return this.#deps.logins.status(accountId);
  }

  cancelLogin(accountId: string): void {
    this.#deps.reader.entry(accountId);
    this.#deps.logins.cancel(accountId);
  }

  /** `claude auth logout` in the account's config; resolves with the CLI's message. */
  async logout(accountId: string): Promise<string> {
    const entry = this.#deps.reader.entry(accountId);
    assertAllowed(entry.state, 'logout');
    await this.#deps.running.assertIdle(accountId);
    const message = await this.#deps.cli.logout(entry.location);
    this.#deps.events.publish({ type: 'AccountLoggedOut', accountId });
    return message;
  }

  openTerminal(accountId: string, mode: unknown, cwd: string | undefined): TerminalLaunch {
    if (!isTerminalMode(mode)) throw new DomainError('UNKNOWN_TERMINAL_MODE', { mode: String(mode) });
    const entry = this.#deps.reader.entry(accountId);
    assertAllowed(entry.state, TERMINAL_ACTIONS[mode]);
    if (this.#deps.lock.holder()) throw new DomainError('SWITCH_IN_PROGRESS');
    return this.#deps.terminal.launch(targetOf(entry), mode, cwd);
  }
}
