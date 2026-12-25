// THE one place that answers "what may be done with an account in this state" (plan 02 §3.3).
// The API returns the allowed actions with each account; the UI and the CLI render from them
// instead of re-deriving the rules, and every use case asserts its action here.
import { DomainError } from '../shared/domain-error.ts';
import type { AccountState } from './account-state.ts';

export type AccountAction =
  | 'login' // web login into the account's vault (connect a draft, reconnect)
  | 'commit'
  | 'discard'
  | 'switch'
  | 'startUsageWindow'
  | 'readLimits'
  | 'readTokenUsage'
  | 'openTerminal'
  | 'continueSession'
  | 'openProject' // a project's terminal: also side by side with the machine's account (plans/16)
  | 'logout'
  | 'remove';

const ALLOWED: { readonly [S in AccountState]: readonly AccountAction[] } = {
  draft: ['login', 'commit', 'discard'],
  // Its token is THE token of the machine: never removed or re-logged in from here
  active: ['readLimits', 'readTokenUsage', 'openTerminal', 'continueSession', 'openProject', 'logout'],
  ready: ['switch', 'startUsageWindow', 'readLimits', 'openProject', 'logout', 'remove'],
  disconnected: ['login', 'remove'],
  mismatch: ['login', 'remove'],
};

/** Why an action is refused, as a domain error the UI can explain. */
const REFUSAL: Partial<Record<AccountAction, (state: AccountState) => DomainError>> = {
  remove: (s) =>
    new DomainError(
      s === 'active' ? 'ACTIVE_ACCOUNT_CANNOT_BE_REMOVED' : 'ACTION_NOT_ALLOWED',
      s === 'active' ? {} : { action: 'remove', state: s },
    ),
  commit: (s) => new DomainError(s === 'draft' ? 'DRAFT_NOT_CONNECTED' : 'ACCOUNT_ALREADY_SAVED'),
  discard: () => new DomainError('NOT_A_DRAFT'),
  login: (s) =>
    new DomainError(s === 'active' ? 'ACTIVE_ACCOUNT_LOGIN' : 'ACTION_NOT_ALLOWED', s === 'active' ? {} : { action: 'login', state: s }),
  readTokenUsage: () => new DomainError('USAGE_ONLY_FOR_ACTIVE'),
  openTerminal: () => new DomainError('TERMINAL_ONLY_FOR_ACTIVE'),
  continueSession: () => new DomainError('TERMINAL_ONLY_FOR_ACTIVE'),
  openProject: () => new DomainError('ACCOUNT_NOT_CONNECTED'),
  startUsageWindow: () => new DomainError('ACCOUNT_NOT_CONNECTED'),
  readLimits: () => new DomainError('ACCOUNT_NOT_CONNECTED'),
  switch: () => new DomainError('ACCOUNT_NOT_CONNECTED'),
  logout: () => new DomainError('ACCOUNT_NOT_CONNECTED'),
};

export function allowedActions(state: AccountState): readonly AccountAction[] {
  return ALLOWED[state];
}

export function isAllowed(state: AccountState, action: AccountAction): boolean {
  return ALLOWED[state].includes(action);
}

/** Throws the matching domain error when `action` is not allowed in `state`. */
export function assertAllowed(state: AccountState, action: AccountAction): void {
  if (isAllowed(state, action)) return;
  throw REFUSAL[action]?.(state) ?? new DomainError('ACTION_NOT_ALLOWED', { action, state });
}
