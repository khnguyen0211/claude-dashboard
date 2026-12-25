// Wording of a crashed-switch recovery (printed at startup by the server and the CLI; console text is English only).
import type { RecoveryReport } from '../application/accounts/switch/recover-pending-switch.ts';

export function describeRecovery(report: RecoveryReport): string {
  if (report.outcome === 'unresolved')
    return `[switch] The switch ${report.id} was interrupted and could not be recovered automatically. Check ~/.claude and the vault ${report.targetVaultDir}; ~/.claude.json from before the switch: ${report.backupFile}`;
  return `[switch] An interrupted switch (${report.id}) was ${report.outcome === 'completed' ? 'completed' : 'undone, everything is as before'}.`;
}
