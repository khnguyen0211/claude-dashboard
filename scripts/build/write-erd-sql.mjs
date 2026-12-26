// Writes database/erd.sql: every CREATE statement of app.db, generated from the app's own migrations
// (src/infrastructure/persistence/sqlite/migrations.ts), so the file the owner reviews is the real schema.
//   npm run db:erd        rewrite database/erd.sql
// A test (test/unit/project/database-erd.test.ts) fails when the file is out of date.
// The live database stays in <data>/app.db (%LOCALAPPDATA%\claude-account-dashboard), never in the repo.
import fs from 'node:fs';
import path from 'node:path';
import { MIGRATIONS } from '../../src/infrastructure/persistence/sqlite/migrations.ts';

export const ERD_SQL_FILE = path.join(import.meta.dirname, '..', '..', 'database', 'erd.sql');

export function renderErdSql(migrations = MIGRATIONS) {
  const header = [
    '-- Schema of app.db (Claude Account Dashboard). GENERATED from the migrations: do not edit, run `npm run db:erd`.',
    '-- Source: src/infrastructure/persistence/sqlite/migrations.ts · Diagram: database/erd.html',
    '-- Live file: %LOCALAPPDATA%\\claude-account-dashboard\\app.db (never in the repo; tokens are never stored).',
    `-- Schema version: ${migrations.length} (PRAGMA user_version)`,
  ];
  const steps = migrations.map((m) => `-- ===== v${m.version}: ${m.name} =====\n${m.sql.trim()}\n`);
  return `${header.join('\n')}\n\n${steps.join('\n')}`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  fs.mkdirSync(path.dirname(ERD_SQL_FILE), { recursive: true });
  fs.writeFileSync(ERD_SQL_FILE, renderErdSql());
  console.log(`wrote ${path.relative(process.cwd(), ERD_SQL_FILE)}`);
}
