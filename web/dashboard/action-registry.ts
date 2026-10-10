// Command registry of the account buttons (plan 02 §3.5): each button names a registered command, each
// command names the policy action it needs (the button only renders when the API lists it in
// `allowedActions`). A new account action = one `register` call; an unknown command is a bug, never a
// silent fallback (the old page opened a terminal for anything it did not know).
import type { AccountAction, AccountView } from '../shared/api-types.ts';
import { can } from './account-row-view.ts';

export type AccountCommandId = 'switch' | 'activate' | 'logout' | 'delete' | 'run' | 'continue' | 'login-web' | 'login-terminal';

export interface AccountCommand {
  /** What AccountPolicy must allow for the account. */
  readonly requires: AccountAction;
  /** Button text while the request runs (default: unchanged). */
  readonly busyLabel?: string;
  run(account: AccountView): Promise<void>;
}

export class ActionRegistry {
  readonly #commands = new Map<AccountCommandId, AccountCommand>();

  register(id: AccountCommandId, command: AccountCommand): this {
    if (this.#commands.has(id)) throw new Error(`account command registered twice: ${id}`);
    this.#commands.set(id, command);
    return this;
  }

  /** Whether the button of `id` is shown for this account. */
  isAvailable(id: AccountCommandId, account: AccountView): boolean {
    const command = this.#commands.get(id);
    return Boolean(command && can(account, command.requires));
  }

  busyLabel(id: AccountCommandId): string | undefined {
    return this.#commands.get(id)?.busyLabel;
  }

  run(id: AccountCommandId, account: AccountView): Promise<void> {
    const command = this.#commands.get(id);
    if (!command) throw new Error(`unknown account command: ${id}`);
    return command.run(account);
  }
}
