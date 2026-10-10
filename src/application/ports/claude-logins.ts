// Background `claude auth login` runs (web login into an account's vault). The browser opens itself;
// a pasted code is forwarded. A re-login must end on the same Claude account (checked by the adapter).
import type { ClaudeConfigTarget } from './claude-cli.ts';

export type LoginStatus = 'idle' | 'waiting' | 'success' | 'failed' | 'cancelled';

/** Token-free view of a login. */
export interface LoginView {
  readonly status: LoginStatus;
  readonly url?: string | null;
  readonly error?: string | null;
  readonly startedAt?: number;
}

export interface LoginTarget extends ClaudeConfigTarget {
  readonly id: string;
  readonly isActive: boolean;
  readonly vaultDir: string;
  readonly draft: boolean;
  readonly profile: { readonly accountUuid: string; readonly email: string | null } | null;
}

export interface ClaudeLogins {
  start(account: LoginTarget, email?: string): LoginView;
  submitCode(accountId: string, code: string | undefined): LoginView;
  status(accountId: string): LoginView;
  cancel(accountId: string): void;
}
