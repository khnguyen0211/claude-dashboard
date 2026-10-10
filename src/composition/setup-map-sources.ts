// Part of the composition root: feeds the setup map reader from the account and project-memory use
// cases (the reader itself stays a pure Claude Code file reader).
import type { AccountReader } from '../application/accounts/account-reader.ts';
import type { ProjectMemory } from '../application/memory/project-memory.ts';
import type { ConfigOwner } from '../application/ports/project-memory.ts';
import { currentLayout } from '../infrastructure/claude-code/claude-config-layout.ts';
import type { SetupMapMemory, SetupMapSources } from '../infrastructure/claude-code/setup-map/setup-map-sources.ts';

export interface SetupMapApp {
  readonly reader: AccountReader;
  readonly projectMemory: Pick<ProjectMemory, 'status'>;
  readonly owner: () => ConfigOwner;
}

function projectMemory(app: SetupMapApp, dir: string): SetupMapMemory | null {
  try {
    const s = app.projectMemory.status(dir);
    return {
      root: s.root,
      shared: s.enabled,
      sharedDir: s.sharedMemoryDir,
      sharedFiles: s.sharedMemoryFiles,
      accounts: s.accounts.map((a) => ({ id: a.id, email: a.email, files: a.privateMemoryFiles })),
    };
  } catch {
    return null; // not a usable project folder (home, drive root, gone)
  }
}

export function composeSetupMapSources(app: SetupMapApp): SetupMapSources {
  const layout = currentLayout();
  return {
    home: layout.home,
    live: layout.live(),
    accounts: () =>
      app.reader
        .entries()
        .filter((e) => !e.account.draft)
        .map((e) => ({ entry: e, view: app.reader.view(e) }))
        .filter(({ view }) => view.everConnected)
        .map(({ entry, view }) => ({
          id: view.id,
          isActive: view.isActive,
          configDir: view.configDir,
          vaultDir: view.vaultDir,
          stateFile: entry.location.stateFile,
          email: view.email,
          displayName: view.displayName,
          subscriptionType: view.subscriptionType,
          rateLimitTier: view.rateLimitTier,
          connected: view.connected,
        })),
    liveOwnerId: () => app.owner().id,
    projectMemory: (dir) => projectMemory(app, dir),
  };
}
