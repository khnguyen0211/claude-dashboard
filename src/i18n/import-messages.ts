// Wording of the one-time JSON → app.db import (printed at startup by the server and the CLI; console text is English only).
import type { ImportReport } from '../infrastructure/persistence/sqlite/json-to-sqlite-import.ts';

export function describeImport(report: ImportReport): string[] {
  const lines: string[] = [];
  if (report.imported.length) {
    lines.push(
      `[db] Moved into app.db: ${report.imported.join(', ')} (the old files are renamed to *.imported-into-app-db.*, not deleted).`,
    );
  }
  for (const file of report.skipped) {
    lines.push(
      `[db] Skipped ${file}: app.db already has this data, nothing was merged. Check it, then delete the file if it is not needed.`,
    );
  }
  for (const file of report.notRenamed) {
    lines.push(`[db] Moved ${file} but could not rename it (is the file locked?). It will be skipped next time.`);
  }
  return lines;
}
