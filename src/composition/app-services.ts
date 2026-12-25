// Part of the composition root: the application graph shared by the dashboard server and the
// `claude-switch` CLI (same use cases, same lock, same journal). Each object is created once per process.
import path from 'node:path';
import { AccountQueries } from '../application/accounts/account-queries.ts';
import { AccountReader } from '../application/accounts/account-reader.ts';
import { AccountSessionActions } from '../application/accounts/account-session-actions.ts';
import { AccountUsage } from '../application/accounts/account-usage.ts';
import { ConnectAccount } from '../application/accounts/connect-account.ts';
import { RemoveAccount } from '../application/accounts/remove-account.ts';
import { StartUsageWindow } from '../application/accounts/start-usage-window.ts';
import { RecoverPendingSwitch } from '../application/accounts/switch/recover-pending-switch.ts';
import { SwitchAccount } from '../application/accounts/switch/switch-account.ts';
import { InProcessEventBus } from '../application/events/in-process-event-bus.ts';
import { ProjectMemory } from '../application/memory/project-memory.ts';
import { AddProject } from '../application/projects/add-project.ts';
import { ProjectQueries } from '../application/projects/project-queries.ts';
import { RemoveProject } from '../application/projects/remove-project.ts';
import { PickProjectFolder } from '../application/projects/pick-project-folder.ts';
import { BrowseProject } from '../application/projects/browse-project.ts';
import { EntryFilter } from '../domain/project/entry-filter.ts';
import { fsProjectFiles, loadExcludedEntries } from '../infrastructure/project-files/fs-project-files.ts';
import { windowsFileOpener } from '../infrastructure/os/open-in-apps.ts';
import { UpdateProject } from '../application/projects/update-project.ts';
import { ManageSettings } from '../application/settings/manage-settings.ts';
import type { ClaudeSessionManager } from '../application/ports/claude-session-manager.ts';
import type { StepUpVerifier } from '../application/ports/step-up.ts';
import type { TerminalLauncher } from '../application/ports/terminal-launcher.ts';
import type { FolderPicker } from '../application/ports/folder-picker.ts';
import type { FileOpener } from '../application/ports/project-files.ts';
import { AclClaudeConfigs } from '../infrastructure/claude-code/acl-claude-configs.ts';
import { ClaudeCliRunner } from '../infrastructure/claude-code/claude-cli-runner.ts';
import { ClaudeCodeCommands } from '../infrastructure/claude-code/claude-code-commands.ts';
import { currentLayout } from '../infrastructure/claude-code/claude-config-layout.ts';
import { formatError } from '../i18n/format-error.ts';
import { ClaudeLoginSessions } from '../infrastructure/claude-code/claude-login-sessions.ts';
import { defaultClaudeSessionManager } from '../infrastructure/claude-code/claude-session-manager.ts';
import { powerShellTerminalLauncher } from '../infrastructure/claude-code/claude-terminal-launcher.ts';
import { windowsFolderPicker } from '../infrastructure/os/windows-folder-picker.ts';
import { CompatibilityProbe, assertSwitchSupported } from '../infrastructure/claude-code/compatibility-probe.ts';
import { SdkTurnBrancher } from '../infrastructure/claude-code/turn-branching/sdk-turn-brancher.ts';
import { FileTokenVault } from '../infrastructure/claude-code/file-token-vault.ts';
import { FsVaultStorage } from '../infrastructure/claude-code/fs-vault-storage.ts';
import { FsLegacyConfigMerge } from '../infrastructure/claude-code/legacy-config-merge.ts';
import { FsProjectFolders } from '../infrastructure/claude-code/fs-project-folders.ts';
import { FsProjectMemoryFiles } from '../infrastructure/claude-code/project-memory-files.ts';
import { TranscriptUsageReader } from '../infrastructure/claude-code/transcript-usage-reader.ts';
import { UsageLimitsReader } from '../infrastructure/claude-code/usage-limits-reader.ts';
import { VaultIdentityGuard } from '../infrastructure/claude-code/vault-identity-guard.ts';
import { JsonOperationJournal } from '../infrastructure/persistence/json-operation-journal.ts';
import { importJsonState } from '../infrastructure/persistence/sqlite/json-to-sqlite-import.ts';
import { MIGRATIONS } from '../infrastructure/persistence/sqlite/migrations.ts';
import { SqliteAccountRepository } from '../infrastructure/persistence/sqlite/sqlite-account-repository.ts';
import { SqliteActivationRepository } from '../infrastructure/persistence/sqlite/sqlite-activation-repository.ts';
import { SqliteAppSettings } from '../infrastructure/persistence/sqlite/sqlite-app-settings.ts';
import { SqliteAuditLog } from '../infrastructure/persistence/sqlite/sqlite-audit-log.ts';
import { SqliteDatabase } from '../infrastructure/persistence/sqlite/sqlite-database.ts';
import { SqliteLaunchLog } from '../infrastructure/persistence/sqlite/sqlite-launch-log.ts';
import { SqliteProjectRepository } from '../infrastructure/persistence/sqlite/sqlite-project-repository.ts';
import { SqliteMemoryShareRegistry } from '../infrastructure/persistence/sqlite/sqlite-memory-share-registry.ts';
import { SqliteUsageLimitHistory } from '../infrastructure/persistence/sqlite/sqlite-usage-limit-history.ts';
import type { AppPaths } from '../infrastructure/system/app-paths.ts';
import { composeConversationServices } from './conversation-services.ts';
import { SwitchLock } from '../infrastructure/system/switch-lock.ts';

/** How long `/usage` readings are kept (decision 36). */
const USAGE_HISTORY_DAYS = 30;

export interface AppServiceOptions {
  readonly paths: AppPaths;
  readonly stepUp: StepUpVerifier;
  /** Tests: running Claude Code sessions; default = the real OS (or the CLI test fixture). */
  readonly sessionManager?: ClaudeSessionManager;
  readonly terminal?: TerminalLauncher;
  readonly folderPicker?: FolderPicker;
  readonly fileOpener?: FileOpener;
}

export function composeAppServices({
  paths,
  stepUp,
  sessionManager,
  terminal = powerShellTerminalLauncher,
  folderPicker = windowsFolderPicker,
  fileOpener = windowsFileOpener,
}: AppServiceOptions) {
  const file = (name: string) => path.join(paths.dataDir, name);
  // app.db: account list, activations, /usage history, audit, settings (journal + lock + passkeys stay files)
  const db = SqliteDatabase.open(file('app.db'), MIGRATIONS);
  const configs = new AclClaudeConfigs();
  const accounts = new SqliteAccountRepository(db, currentLayout);
  const activations = new SqliteActivationRepository(db);
  const history = new SqliteUsageLimitHistory(db);
  const settings = new SqliteAppSettings(db);
  const projects = new SqliteProjectRepository(db);
  const launches = new SqliteLaunchLog(db);
  const folders = new FsProjectFolders(currentLayout);
  const vaults = new FsVaultStorage();
  const lock = new SwitchLock(paths.dataDir);
  // Any `claude` that may refresh a token is refused while a switch holds the lock (B1)
  const cli = new ClaudeCliRunner({ beforeTokenUse: () => lock.assertFree() });
  const claudeSessions = sessionManager ?? defaultClaudeSessionManager(process.env, cli);
  const describeError = (err: unknown) => formatError(err, settings.all().language);
  const logins = new ClaudeLoginSessions({
    cli,
    describeError,
    protectVault: (account) => VaultIdentityGuard.forAccount(account),
    afterLogin: (account) => vaults.markOnboarded(account.vaultDir),
  });
  const commands = new ClaudeCodeCommands({ cli, logins });
  const limits = new UsageLimitsReader({ readUsageText: (account) => commands.readUsageText(account), describeError });
  const transcripts = new TranscriptUsageReader(); // caches parsed files by (mtime, size)
  const events = new InProcessEventBus();
  const reader = new AccountReader({ accounts, configs, activations });
  const owner = () => reader.configOwner();
  const legacy = new FsLegacyConfigMerge({ live: () => configs.live() });
  const vault = new FileTokenVault({ live: () => configs.live() });
  const journal = new JsonOperationJournal(file('operations'));
  const vaultLocations = () => [configs.live(), ...accounts.findAll().map((a) => configs.vault(a.vaultDir))];

  // Reactions to what happened (Observer): cached limits are stale, sensitive operations are audited
  const audit = new SqliteAuditLog(db);
  events.subscribe('AccountSwitched', () => accounts.findAll().forEach((a) => limits.invalidate(a.id)));
  for (const type of ['UsageWindowStarted', 'AccountLoggedOut', 'AccountRemoved'] as const)
    events.subscribe(type, (e) => limits.invalidate(e.accountId));
  const NOT_AUDITED = new Set(['UsageWindowStarted', 'ProjectLaunched']); // frequent; launches has its own table
  events.subscribeAll((e) => (NOT_AUDITED.has(e.type) ? undefined : audit.record(e)));
  const turnBrancher = new SdkTurnBrancher(); // turn branches (plans/09): one instance, its probe runs at warm-up
  const projectArea = { db, projects, folders, launches, accounts, settings, events, owner }; // shared by the project wiring

  return {
    queries: new AccountQueries({ reader, accounts }),
    connect: new ConnectAccount({ accounts, reader, configs, vaults, logins, events }),
    sessions: new AccountSessionActions({ reader, logins, cli: commands, terminal, events, lock }),
    usage: new AccountUsage({ reader, limits, transcripts, history }),
    remove: new RemoveAccount({ reader, accounts, activations, vaults, logins, cli: commands, legacy, stepUp, events }),
    startUsageWindow: new StartUsageWindow({ reader, cli: commands, activations, events }),
    switching: new SwitchAccount({
      reader,
      configs,
      vault,
      journal,
      lock,
      sessions: claudeSessions,
      legacy,
      assertTokensMovable: () => assertSwitchSupported(vaultLocations()),
      events,
    }),
    recoverSwitch: new RecoverPendingSwitch({ configs, vault, journal, lock }),
    projectMemory: new ProjectMemory({
      files: new FsProjectMemoryFiles(currentLayout),
      registry: new SqliteMemoryShareRegistry(db),
      owner,
      stepUp,
      events,
    }),
    compatibility: new CompatibilityProbe({
      cli,
      locations: vaultLocations,
      projectsDir: () => configs.live().projectsDir,
      turnBranching: () => turnBrancher.available(),
    }),
    settings: new ManageSettings({ settings }),
    projectQueries: new ProjectQueries({ projects, folders, launches, accounts, sessions: claudeSessions }),
    addProject: new AddProject({ projects, folders, events }),
    updateProject: new UpdateProject({ projects, folders, events }),
    removeProject: new RemoveProject({ projects, folders, events }),
    pickProjectFolder: new PickProjectFolder({ picker: folderPicker, folders }),
    browseProject: new BrowseProject({
      projects,
      folders,
      files: fsProjectFiles,
      opener: fileOpener,
      filter: new EntryFilter(loadExcludedEntries()),
    }),
    // Conversations + launching Claude Code for a project (new / resume / fork)
    ...composeConversationServices({ ...projectArea, claudeSessions, configs, lock, terminal, turnBrancher }),
    /** Startup, before anything reads state: accounts.json & co. move into app.db once (plan 04 T0.9). */
    importJsonState: () => importJsonState(db, { accountsFile: paths.accountsFile, dataDir: paths.dataDir }, currentLayout),
    /** Startup: `/usage` readings older than 30 days are dropped. */
    pruneUsageHistory: () => history.prune(new Date(Date.now() - USAGE_HISTORY_DAYS * 24 * 3600 * 1000)),
    /** Releases app.db (tests; Windows keeps an open file locked). */
    dispose: () => db.close(),
    /**
     * Startup, in the background: parse the session logs once (~2s for 500 MB) so the first page load
     * gets token usage from the cache instead of waiting. Read-only; failures only mean no warm cache.
     */
    warmUpTokenUsage: (): Promise<void> =>
      transcripts.read(configs.live().projectsDir).then(
        () => undefined,
        () => undefined,
      ),
    /** Startup repair: vault logins made before onboarding was marked would ask to log in again. */
    markVaultsOnboarded: () =>
      reader
        .entries()
        .filter((e) => e.state !== 'active' && !e.account.draft)
        .forEach((e) => vaults.markOnboarded(e.account.vaultDir)),
  };
}
