// What the account hero and cards need from <account-list>: the state to render, the registered
// commands, and the callbacks of their buttons.
import type { AccountView } from '../../shared/api-types.ts';
import type { AccountCommandId, ActionRegistry } from '../action-registry.ts';
import type { DashboardState } from '../dashboard-store.ts';
import type { LoginPanelActions } from './login-panel.ts';

export interface AccountRowContext {
  readonly state: DashboardState;
  readonly commands: ActionRegistry;
  readonly login: LoginPanelActions;
  run(id: AccountCommandId, account: AccountView, event: Event): void;
  toggled(id: string, open: boolean): void;
  copy(text: string): void;
  /** Read the account's figures again now (limits past the server cache + token usage). */
  refreshFigures(account: AccountView): void;
}
