// After `claude auth login` into a vault (which never sets the onboarding flag), mark onboarding
// complete there; otherwise an interactive `claude` on that account asks to log in again.
// Only vaults of accounts that are NOT active and have a credentials file are touched; the live
// ~/.claude.json is only read (for `lastOnboardingVersion`).
import fs from 'node:fs';
import type { ClaudeConfigLocation } from '../../application/ports/claude-config-location.ts';
import { currentLayout, type ClaudeConfigLayout } from './claude-config-layout.ts';
import { markOnboardingComplete } from './state-file.ts';

export interface VaultOwner {
  readonly isActive: boolean;
  readonly vaultDir: string | null;
}

/** @returns true when the vault's state file changed. */
export function ensureVaultOnboarded(
  account: VaultOwner,
  layout: ClaudeConfigLayout = currentLayout(),
  live: Pick<ClaudeConfigLocation, 'stateFile'> = layout.live(),
): boolean {
  if (account.isActive || !account.vaultDir) return false;
  const vault = layout.vault(account.vaultDir);
  if (!fs.existsSync(vault.credentialsFile)) return false; // not logged in
  return markOnboardingComplete(vault, live);
}
