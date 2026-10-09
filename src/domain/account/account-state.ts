// An account's state is COMPUTED from facts, never stored (plan 02 §3.3): "active" = its Claude
// account is the one logged in to ~/.claude, so the dashboard and the CLI always agree.
//
//   draft ──commit──► ready ◄──switch away── active
//                      │  ──switch to──────►  │
//                 logout / token gone       logout
//                      ▼                      ▼
//                 disconnected ──reconnect (same uuid)──► ready
//   mismatch: the vault is logged in as ANOTHER Claude account (wrong pick at login): reconnect or remove
import type { Account } from './account.ts';

export type AccountState = 'draft' | 'active' | 'ready' | 'disconnected' | 'mismatch';

/** What Claude Code's files say about the account's config (vault, or ~/.claude when active). */
export interface ConfigFacts {
  readonly loggedIn: boolean;
  /** The Claude account the config's cached profile names, if any. */
  readonly profileUuid: string | null;
}

/**
 * @param liveUuid  account logged in to ~/.claude (null when logged out / unknown)
 * @param facts     login facts of the account's OWN config: ~/.claude when active, else its vault
 */
export function deriveAccountState(account: Account, liveUuid: string | null, facts: ConfigFacts): AccountState {
  if (account.draft) return 'draft';
  const uuid = account.accountUuid;
  if (uuid && liveUuid === uuid) return 'active';
  if (!facts.loggedIn || !facts.profileUuid) return 'disconnected';
  // A draft's or never-connected account's vault has no expected identity yet: whatever is there is "its"
  if (uuid && facts.profileUuid !== uuid) return 'mismatch';
  return 'ready';
}

export const isConnected = (state: AccountState): boolean => state === 'active' || state === 'ready';
