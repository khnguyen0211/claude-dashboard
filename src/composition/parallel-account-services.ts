// Part of the composition root: accounts running side by side, each in terminals of its own (plans/16). Wiring only, kept
// apart from app-services.ts (size limit).
import type { AccountReader } from '../application/accounts/account-reader.ts';
import { RunningAccounts } from '../application/accounts/running-accounts.ts';
import type { ClaudeConfigs } from '../application/ports/claude-configs.ts';
import type { ClaudeSessionManager } from '../application/ports/claude-session-manager.ts';
import type { EventBus } from '../application/ports/event-bus.ts';
import type { LegacyConfigMerge } from '../application/ports/legacy-config-merge.ts';
import type { MachineLockPort } from '../application/ports/machine-lock.ts';
import { LaunchAccounts } from '../application/projects/launch-account.ts';
import { CacheGuardFiles } from '../infrastructure/cache-guard/cache-guard-files.ts';
import { FsAccountWorkspaces } from '../infrastructure/claude-code/account-workspace/fs-account-workspaces.ts';
import type { OtherAccountConfig } from '../infrastructure/claude-code/claude-session-inventory.ts';

/** The accounts that may run next to the machine's one: saved, and not the one in ~/.claude. */
export const otherAccountConfigs = (reader: AccountReader): OtherAccountConfig[] =>
  reader
    .entries()
    .filter((e) => !e.account.draft && e.state !== 'active')
    .map(({ account }) => ({ id: account.id, email: account.label, configDir: account.vaultDir }));

export interface ParallelAccountDeps {
  readonly reader: AccountReader;
  readonly configs: Pick<ClaudeConfigs, 'live'>;
  readonly claudeSessions: Pick<ClaudeSessionManager, 'list'>;
  readonly shownSessions: Pick<ClaudeSessionManager, 'list'>;
  readonly legacy: Pick<LegacyConfigMerge, 'hasUnmergedData' | 'settleEmpty'>;
  readonly lock: Pick<MachineLockPort, 'acquire'>;
  readonly events: EventBus;
}

export function composeParallelAccounts({ reader, configs, claudeSessions, shownSessions, legacy, lock, events }: ParallelAccountDeps) {
  const owner = () => reader.configOwner();
  const cacheGuard = new CacheGuardFiles(() => configs.live().dir);
  events.subscribe('ProjectLaunched', (e) => (e.copyOf && e.sessionId ? cacheGuard.copyState(e.copyOf, e.sessionId) : undefined));
  return {
    runningAccounts: new RunningAccounts({ sessions: claudeSessions, shown: shownSessions, owner }),
    launchAccounts: new LaunchAccounts({
      owner,
      reader,
      legacy,
      lock,
      workspaces: new FsAccountWorkspaces({ live: () => configs.live() }),
    }),
  };
}
