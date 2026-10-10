// Vietnamese wording of a crashed-switch recovery (printed at startup by the server and the CLI).
import type { RecoveryReport } from '../application/accounts/switch/recover-pending-switch.ts';

export function describeRecoveryVi(report: RecoveryReport): string {
  if (report.outcome === 'unresolved')
    return `[switch] Lần switch ${report.id} bị dừng giữa chừng và không tự khôi phục được. Kiểm tra ~/.claude và kho ${report.targetVaultDir}; bản ~/.claude.json trước switch: ${report.backupFile}`;
  return `[switch] Lần switch bị dừng giữa chừng (${report.id}) đã được ${report.outcome === 'completed' ? 'hoàn tất' : 'huỷ, trả về như trước'}.`;
}
