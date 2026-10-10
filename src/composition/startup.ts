// Startup steps shared by the server and the CLI, before anything reads state:
//   1. move the app's state out of the app folder once (plan 02 D3)
//   2. finish or undo a switch whose process died mid-way (journal)
import type { RecoverPendingSwitch } from '../application/accounts/switch/recover-pending-switch.ts';
import { describeRecoveryVi } from '../i18n/recovery-messages-vi.ts';
import { ensureStateMigrated } from '../infrastructure/persistence/legacy-app-data-migration.ts';
import { legacyStateLocations, type AppPaths } from '../infrastructure/system/app-paths.ts';

export function startupRecovery(
  paths: AppPaths,
  app: { readonly recoverSwitch: Pick<RecoverPendingSwitch, 'execute'> },
  log: (line: string) => void,
): void {
  ensureStateMigrated(paths, legacyStateLocations(paths.appRoot), log);
  for (const report of app.recoverSwitch.execute()) log(describeRecoveryVi(report));
}
