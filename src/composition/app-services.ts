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
import { ManageSettings } from '../application/settings/manage-settings.ts';
import type { ClaudeSessionManager } from '../application/ports/claude-session-manager.ts';
import type { StepUpVerifier } from '../application/ports/step-up.ts';
import type { TerminalLauncher } from '../application/ports/terminal-launcher.ts';
import { AclClaudeConfigs } from '../infrastructure/claude-code/acl-claude-configs.ts';
import { ClaudeCliRunner } from '../infrastructure/claude-code/claude-cli-runner.ts';
import { ClaudeCodeCommands } from '../infrastructure/claude-code/claude-code-commands.ts';
import { currentLayout } from '../infrastructure/claude-code/claude-config-layout.ts';
import { ClaudeLoginSessions } from '../infrastructure/claude-code/claude-login-sessions.ts';
import { defaultClaudeSessionManager } from '../infrastructure/claude-code/claude-session-manager.ts';
import { powerShellTerminalLauncher } from '../infrastructure/claude-code/claude-terminal-launcher.ts';
import { CompatibilityProbe, assertSwitchSupported } from '../infrastructure/claude-code/compatibility-probe.ts';
import { FileTokenVault } from '../infrastructure/claude-code/file-token-vault.ts';
import { FsVaultStorage } from '../infrastructure/claude-code/fs-vault-storage.ts';
import { FsLegacyConfigMerge } from '../infrastructure/claude-code/legacy-config-merge.ts';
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
import { SqliteMemoryShareRegistry } from '../infrastructure/persistence/sqlite/sqlite-memory-share-registry.ts';
import { SqliteUsageLimitHistory } from '../infrastructure/persistence/sqlite/sqlite-usage-limit-history.ts';
import type { AppPaths } from '../infrastructure/system/app-paths.ts';
import { SwitchLock } from '../infrastructure/system/switch-lock.ts';

/** How long `/usage` readings are kept (decision 36). */
const USAGE_HISTORY_DAYS = 30;

export interface AppServiceOptions {
  readonly paths: AppPaths;
  readonly stepUp: StepUpVerifier;
  /** Tests: running Claude Code sessions; default = the real OS (or the CLI test fixture). */
  readonly sessionManager?: ClaudeSessionManager;
  readonly terminal?: TerminalLauncher;
}

export function composeAppServices({ paths, stepUp, sessionManager, terminal = powerShellTerminalLauncher }: AppServiceOptions) {
  const file = (name: string) => path.join(paths.dataDir, name);
  // app.db: account list, activations, /usage history, audit, settings (journal + lock + passkeys stay files)
  const db = SqliteDatabase.open(file('app.db'), MIGRATIONS);
  const configs = new AclClaudeConfigs();
  const accounts = new SqliteAccountRepository(db, currentLayout);
  const activations = new SqliteActivationRepository(db);
  const history = new SqliteUsageLimitHistory(db);
  const vaults = new FsVaultStorage();
  const lock = new SwitchLock(paths.dataDir);
  // Any `claude` that may refresh a token is refused while a switch holds the lock (B1)
  const cli = new ClaudeCliRunner({ beforeTokenUse: () => lock.assertFree() });
  const logins = new ClaudeLoginSessions({
    cli,
    protectVault: (account) => VaultIdentityGuard.forAccount(account),
    afterLogin: (account) => vaults.markOnboarded(account.vaultDir),
  });
  const commands = new ClaudeCodeCommands({ cli, logins });
  const limits = new UsageLimitsReader({ readUsageText: (account) => commands.readUsageText(account) });
  const transcripts = new TranscriptUsageReader(); // caches parsed files by (mtime, size)
  const events = new InProcessEventBus();
  const reader = new AccountReader({ accounts, configs, activations });
  const legacy = new FsLegacyConfigMerge({ live: () => configs.live() });
  const vault = new FileTokenVault({ live: () => configs.live() });
  const journal = new JsonOperationJournal(file('operations'));
  const vaultLocations = () => [configs.live(), ...accounts.findAll().map((a) => configs.vault(a.vaultDir))];

  // Reactions to what happened (Observer): cached limits are stale, sensitive operations are audited
  const audit = new SqliteAuditLog(db);
  events.subscribe('AccountSwitched', () => accounts.findAll().forEach((a) => limits.invalidate(a.id)));
  for (const type of ['UsageWindowStarted', 'AccountLoggedOut', 'AccountRemoved'] as const)
    events.subscribe(type, (e) => limits.invalidate(e.accountId));
  events.subscribeAll((e) => (e.type === 'UsageWindowStarted' ? undefined : audit.record(e)));

  return {
    queries: new AccountQueries({ reader, accounts }),
    connect: new ConnectAccount({ accounts, reader, configs, vaults, logins, events }),
    sessions: new AccountSessionActions({ reader, logins, cli: commands, terminal, events }),
    usage: new AccountUsage({ reader, limits, transcripts, history }),
    remove: new RemoveAccount({ reader, accounts, activations, vaults, logins, cli: commands, legacy, stepUp, events }),
    startUsageWindow: new StartUsageWindow({ reader, cli: commands, activations, events }),
    switching: new SwitchAccount({
      reader,
      configs,
      vault,
      journal,
      lock,
      sessions: sessionManager ?? defaultClaudeSessionManager(process.env, cli),
      legacy,
      assertTokensMovable: () => assertSwitchSupported(vaultLocations()),
      events,
    }),
    recoverSwitch: new RecoverPendingSwitch({ configs, vault, journal, lock }),
    projectMemory: new ProjectMemory({
      files: new FsProjectMemoryFiles(currentLayout),
      registry: new SqliteMemoryShareRegistry(db),
      owner: () => reader.configOwner(),
      stepUp,
      events,
    }),
    compatibility: new CompatibilityProbe({ cli, locations: vaultLocations }),
    settings: new ManageSettings({ settings: new SqliteAppSettings(db) }),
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
