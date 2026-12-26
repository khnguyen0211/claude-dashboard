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
/** A vault under the name a removal gave it. */
export interface SetAside {
  /** Its own place. */
  readonly dir: string;
  readonly aside: string;
}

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
  /** What removals set aside and never finished; one still going on in another process is left out. */
  interrupted(): SetAside[];
  /** Undo of `setAside`; nothing happens when there is a vault at its place again. */
  putBack(vault: SetAside): void;
  /** After a login into the vault: Claude Code must not show its onboarding again. */
  markOnboarded(dir: string): void;
}
