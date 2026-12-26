// Logging an account in or out. Each asserts the account policy: e.g. the active account's token (THE token of the
// machine) is never re-logged in from here.
import { assertAllowed } from '../../domain/account/account-policy.ts';
import type { ClaudeCli } from '../ports/claude-cli.ts';
import type { ClaudeLogins, LoginView } from '../ports/claude-logins.ts';
import type { EventPublisher } from '../ports/event-bus.ts';
import type { MachineLockPort } from '../ports/machine-lock.ts';
import type { TerminalLauncher } from '../ports/terminal-launcher.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { AccountEntry, AccountReader } from './account-reader.ts';
import type { RunningAccounts } from './running-accounts.ts';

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
  readonly terminal: Pick<TerminalLauncher, 'openLogin'>;
  readonly events: EventPublisher;
  /** Refuses to log out an account whose own terminals are running (plans/16). */
  readonly running: Pick<RunningAccounts, 'assertIdle' | 'onMachineAccount'>;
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

  /**
   * `claude auth logout` in the account's config; resolves with the CLI's message. The machine's account with sessions running:
   * ACTIVE_SESSIONS_RUNNING until the owner said yes to that number (`confirmedSessions`, decision 96).
   */
  async logout(accountId: string, { confirmedSessions = 0 }: { confirmedSessions?: number } = {}): Promise<string> {
    const entry = this.#deps.reader.entry(accountId);
    assertAllowed(entry.state, 'logout');
    if (entry.state === 'active') {
      const count = await this.#deps.running.onMachineAccount();
      if (count > confirmedSessions) throw new DomainError('ACTIVE_SESSIONS_RUNNING', { count }, { details: { count } });
    } else await this.#deps.running.assertIdle(accountId);
    // Counting takes seconds: a switch may have ended meanwhile, and the config looked at first may hold another account by now
    if (this.#deps.reader.entry(accountId).location.dir !== entry.location.dir) return this.logout(accountId, { confirmedSessions });
    const message = await this.#deps.cli.logout(entry.location);
    this.#deps.events.publish({ type: 'AccountLoggedOut', accountId });
    return message;
  }

  /** A window to type /login in, for an account that needs it. Working in a folder: OpenFolder / LaunchProject. */
  openLoginTerminal(accountId: string): void {
    const entry = this.#deps.reader.entry(accountId);
    assertAllowed(entry.state, 'login');
    if (this.#deps.lock.holder()) throw new DomainError('SWITCH_IN_PROGRESS');
    this.#deps.terminal.openLogin(targetOf(entry));
  }
}
