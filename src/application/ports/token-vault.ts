// Moving OAuth tokens between the live config and vaults. A token is MOVED, never copied: Claude
// rotates refresh tokens, so a second copy refreshed elsewhere would silently log the other one out.
// The vault never hands out a token; callers only learn facts (holds one? whose? fingerprint).
import type { ClaudeConfigLocation, ClaudeIdentity } from './claude-config-location.ts';

/** Restores the files captured before a change, byte for byte. */
export interface FilesSnapshot {
  restore(): void;
}

export interface TokenVault {
  holdsToken(location: ClaudeConfigLocation): boolean;
  /** One-way short fingerprint of the token (journals record WHERE a token is, never the token). */
  fingerprint(location: ClaudeConfigLocation): string | null;
  /** The Claude account named by a config's cached profile, logged in or not. */
  owner(location: ClaudeConfigLocation): ClaudeIdentity | null;
  /** False when the state file exists but is not valid JSON (never rewrite it then). */
  stateReadable(location: ClaudeConfigLocation): boolean;

  /** Keeps a copy of the live state file (~/.claude/backups) for manual recovery. */
  backupLiveState(): void;
  /** Where that copy is (named in messages when a restore fails). */
  liveStateBackupFile(): string;
  /** Captures the token and state files of these configs (in memory). */
  snapshot(locations: readonly ClaudeConfigLocation[]): FilesSnapshot;
  /** Live token + account-scoped state keys -> `vault` (also marks the vault's onboarding done). */
  parkLiveToken(vault: ClaudeConfigLocation): void;
  /** `vault`'s token + its account-scoped state keys -> the live config. */
  bringToLive(vault: ClaudeConfigLocation): void;
  /** Only the account-scoped state keys of `vault` -> live (recovery after a crash). */
  bringProfileToLive(vault: ClaudeConfigLocation): void;
  /** Deletes `location`'s token file (its token now lives elsewhere). */
  removeToken(location: ClaudeConfigLocation): void;
}
