// Vietnamese wording of the one-time JSON → app.db import (printed at startup by the server and the CLI).
import type { ImportReport } from '../infrastructure/persistence/sqlite/json-to-sqlite-import.ts';

export function describeImportVi(report: ImportReport): string[] {
  const lines: string[] = [];
  if (report.imported.length) {
    lines.push(`[db] Đã chuyển vào app.db: ${report.imported.join(', ')} (file cũ đổi tên thành *.imported-into-app-db.*, không xoá).`);
  }
  for (const file of report.skipped) {
    lines.push(`[db] Bỏ qua ${file}: app.db đã có dữ liệu này, không gộp. Kiểm tra rồi tự xoá file nếu không cần.`);
  }
  for (const file of report.notRenamed) {
    lines.push(`[db] Đã chuyển ${file} nhưng không đổi tên được (file đang bị khoá?). Lần sau sẽ tự bỏ qua.`);
  }
  return lines;
}
