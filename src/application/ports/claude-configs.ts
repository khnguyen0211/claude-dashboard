// Read side of Claude Code's configs for the account use cases: where configs live and what their
// files say. Never a token. Implemented by the anti-corruption layer (infrastructure/claude-code).
import type { ClaudeConfigLocation, ClaudeIdentity } from './claude-config-location.ts';

/** Non-secret profile Claude Code caches for the account logged in to a config. */
export interface ClaudeProfile {
  readonly accountUuid: string;
  readonly email: string | null;
  readonly displayName: string | null;
  readonly organizationName: string | null;
}

/** What one config's files say. */
export interface ConfigReport {
  readonly loggedIn: boolean;
  /** The cached profile, only when logged in (a logged-out config's leftover profile is ignored). */
  readonly profile: ClaudeProfile | null;
  readonly subscriptionType: string | null;
  readonly rateLimitTier: string | null;
}

export interface ClaudeConfigs {
  live(): ClaudeConfigLocation;
  vault(dir: string): ClaudeConfigLocation;
  /** ~/.claude-<id> */
  defaultVaultDir(accountId: string): string;
  /** Account logged in to ~/.claude, or null. */
  liveIdentity(): ClaudeIdentity | null;
  report(location: ClaudeConfigLocation): ConfigReport;
}

/** Creating and deleting vault folders (write side). */
export interface VaultStorage {
  exists(dir: string): boolean;
  /** New, empty vault for a draft (already marked as "nothing to merge", B7). */
  create(dir: string): void;
  /** Deletes a vault (only ~/.claude-* folders, links unlinked first); no-op when missing. */
  delete(dir: string): void;
  /**
   * First half of a removal: the vault gets another name, which Windows refuses while a program uses it (VAULT_IN_USE, nothing
   * changed). Returns the new place, to be given to `delete`. No-op (null) when there is no such folder.
   */
  setAside(dir: string): string | null;
  /** The vaults a removal set aside and never finished (their original places). */
  interrupted(): string[];
  /** Undo of `setAside`. */
  putBack(dir: string): void;
  /** Second half for `dir`, as `interrupted` names it. */
  finishRemoval(dir: string): void;
  /** After a login into the vault: Claude Code must not show its onboarding again. */
  markOnboarded(dir: string): void;
}
