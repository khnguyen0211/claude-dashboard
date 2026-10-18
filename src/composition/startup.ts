// Startup steps shared by the server and the CLI, before anything reads state:
//   1. move the app's state out of the app folder once (plan 02 D3)
//   2. move the JSON state into app.db once (plan 04 T0.9); a broken accounts.json stops here
//   3. finish or undo a switch whose process died mid-way (journal, still a file)
//   4. drop `/usage` readings older than the kept period
import type { RecoverPendingSwitch } from '../application/accounts/switch/recover-pending-switch.ts';
import { describeImportVi } from '../i18n/import-messages-vi.ts';
import { describeRecoveryVi } from '../i18n/recovery-messages-vi.ts';
import { ensureStateMigrated } from '../infrastructure/persistence/legacy-app-data-migration.ts';
import type { ImportReport } from '../infrastructure/persistence/sqlite/json-to-sqlite-import.ts';
import { legacyStateLocations, type AppPaths } from '../infrastructure/system/app-paths.ts';

export interface StartupServices {
  readonly importJsonState: () => ImportReport;
  readonly recoverSwitch: Pick<RecoverPendingSwitch, 'execute'>;
  readonly pruneUsageHistory: () => number;
}

export function startupRecovery(paths: AppPaths, app: StartupServices, log: (line: string) => void): void {
  ensureStateMigrated(paths, legacyStateLocations(paths.appRoot), log);
  for (const line of describeImportVi(app.importJsonState())) log(line);
  for (const report of app.recoverSwitch.execute()) log(describeRecoveryVi(report));
  app.pruneUsageHistory();
}
