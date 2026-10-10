// TokenVault over Claude Code's files: a token is the whole .credentials.json, moved as opaque JSON
// (never parsed into the app, never logged); the account-scoped keys of .claude.json travel with it
// (AccountScopedKeyPolicy), everything else in ~/.claude.json stays shared.
// Writes go through an injectable `io` so tests can make any single write fail.
import fs from 'node:fs';
import path from 'node:path';
import type { ClaudeConfigLocation, ClaudeIdentity } from '../../application/ports/claude-config-location.ts';
import type { FilesSnapshot, TokenVault } from '../../application/ports/token-vault.ts';
import { FileSnapshot } from '../persistence/file-snapshot.ts';
import { readJsonOrNull, writeJsonAtomic } from '../persistence/json-file.ts';
import { AccountScopedKeyPolicy, type ClaudeState } from './account-scoped-key-policy.ts';
import { hasOauthToken, tokenFingerprint } from './credentials-file.ts';
import { identityOf, profileFromState } from './state-file.ts';

export interface TokenVaultIo {
  writeJson(file: string, data: unknown): void;
  removeFile(file: string): void;
}

const defaultIo: TokenVaultIo = {
  writeJson: (file, data) => writeJsonAtomic(file, data, { trailingNewline: false }),
  removeFile: (file) => fs.rmSync(file, { force: true }),
};

const stateOf = (location: ClaudeConfigLocation): ClaudeState => {
  const state = readJsonOrNull(location.stateFile);
  return state && typeof state === 'object' && !Array.isArray(state) ? (state as ClaudeState) : {};
};

export class FileTokenVault implements TokenVault {
  readonly #live: () => ClaudeConfigLocation;
  readonly #policy: AccountScopedKeyPolicy;
  readonly #io: TokenVaultIo;

  constructor({
    live,
    policy = AccountScopedKeyPolicy.load(),
    io = defaultIo,
  }: {
    live: () => ClaudeConfigLocation;
    policy?: AccountScopedKeyPolicy;
    io?: TokenVaultIo;
  }) {
    this.#live = live;
    this.#policy = policy;
    this.#io = io;
  }

  holdsToken(location: ClaudeConfigLocation): boolean {
    return hasOauthToken(readJsonOrNull(location.credentialsFile));
  }

  fingerprint(location: ClaudeConfigLocation): string | null {
    return tokenFingerprint(location);
  }

  owner(location: ClaudeConfigLocation): ClaudeIdentity | null {
    return identityOf(profileFromState(stateOf(location)));
  }

  stateReadable(location: ClaudeConfigLocation): boolean {
    return !fs.existsSync(location.stateFile) || readJsonOrNull(location.stateFile) !== null;
  }

  liveStateBackupFile(): string {
    return path.join(this.#live().dir, 'backups', '.claude.json.before-switch');
  }

  backupLiveState(): void {
    const { stateFile } = this.#live();
    if (!fs.existsSync(stateFile)) return;
    fs.mkdirSync(path.dirname(this.liveStateBackupFile()), { recursive: true });
    fs.copyFileSync(stateFile, this.liveStateBackupFile());
  }

  snapshot(locations: readonly ClaudeConfigLocation[]): FilesSnapshot {
    const files = [...new Set(locations.flatMap((l) => [l.credentialsFile, l.stateFile]))];
    return FileSnapshot.capture(files);
  }

  parkLiveToken(vault: ClaudeConfigLocation): void {
    const live = this.#live();
    this.#io.writeJson(vault.credentialsFile, readJsonOrNull(live.credentialsFile));
    const vaultState = stateOf(vault);
    vaultState.hasCompletedOnboarding = true; // lets `claude -p` (usage, "Bắt đầu phiên") run in the vault
    this.#io.writeJson(vault.stateFile, this.#policy.carry(stateOf(live), vaultState));
  }

  bringToLive(vault: ClaudeConfigLocation): void {
    this.#io.writeJson(this.#live().credentialsFile, readJsonOrNull(vault.credentialsFile));
    this.bringProfileToLive(vault);
  }

  bringProfileToLive(vault: ClaudeConfigLocation): void {
    const live = this.#live();
    this.#io.writeJson(live.stateFile, this.#policy.carry(stateOf(vault), { ...stateOf(live) }));
  }

  removeToken(location: ClaudeConfigLocation): void {
    this.#io.removeFile(location.credentialsFile);
  }
}
