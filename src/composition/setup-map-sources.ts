// Part of the composition root: feeds the setup map reader from the account registry and the
// project memory service (until Phase 4 turns those into repositories / use cases).
import { getAccounts, getLiveConfigAccount } from '../../lib/accounts/account-registry.js';
import { readAccountStatus } from '../../lib/accounts/account-status-reader.js';
import { getProjectMemoryStatus } from '../../lib/memory/project-memory-service.js';
import { currentLayout } from '../infrastructure/claude-code/claude-config-layout.ts';
import type { SetupMapMemory, SetupMapSources } from '../infrastructure/claude-code/setup-map/setup-map-sources.ts';

function projectMemory(dir: string): SetupMapMemory | null {
  try {
    const s = getProjectMemoryStatus(dir);
    return {
      root: s.root,
      shared: s.enabled,
      sharedDir: s.sharedMemoryDir,
      sharedFiles: s.sharedMemoryFiles,
      accounts: s.accounts.map((a: { id: string; email: string | null; privateMemoryFiles: number }) => ({
        id: a.id,
        email: a.email,
        files: a.privateMemoryFiles,
      })),
    };
  } catch {
    return null; // not a usable project folder (home, drive root, gone)
  }
}

export function composeSetupMapSources(): SetupMapSources {
  const layout = currentLayout();
  return {
    home: layout.home,
    live: layout.live(),
    accounts: () =>
      getAccounts()
        .filter((a) => !a.draft)
        .map((account) => ({ account, status: readAccountStatus(account) }))
        .filter(({ status }) => status.everConnected)
        .map(({ account, status }) => ({
          id: account.id,
          isActive: account.isActive,
          configDir: account.configDir,
          vaultDir: account.vaultDir,
          stateFile: account.stateFile,
          email: status.email,
          displayName: status.displayName,
          subscriptionType: status.subscriptionType,
          rateLimitTier: status.rateLimitTier,
          connected: status.connected,
        })),
    liveOwnerId: () => getLiveConfigAccount().id,
    projectMemory,
  };
}
