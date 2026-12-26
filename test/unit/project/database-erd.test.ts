// database/erd.sql and database/erd.html are what the owner reviews: they must never drift from the real
// schema. erd.sql is generated from the migrations; erd.html describes every live table/column/foreign key
// (its #schema JSON) and only lists planned tables that do not exist yet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ERD_SQL_FILE, renderErdSql } from '../../../scripts/build/write-erd-sql.mjs';
import { MIGRATIONS } from '../../../src/infrastructure/persistence/sqlite/migrations.ts';
import { SqliteDatabase } from '../../../src/infrastructure/persistence/sqlite/sqlite-database.ts';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

interface SqlTable {
  readonly columns: string[];
  readonly fks: Map<string, string>; // column -> "table.column"
}

/**
 * Tables, columns (in order) and foreign keys of the schema the migrations really build (every step applied to a
 * throwaway database, ALTER TABLE included): the source of truth, not a reading of the SQL text.
 */
function schemaFromMigrations(): Map<string, SqlTable> {
  const db = SqliteDatabase.open(':memory:', MIGRATIONS);
  try {
    const tables = new Map<string, SqlTable>();
    const names = db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'");
    for (const { name } of names) {
      const columns = db.all<{ name: string }>(`PRAGMA table_info("${name}")`).map((c) => c.name);
      const fks = db.all<{ from: string; table: string; to: string }>(`PRAGMA foreign_key_list("${name}")`);
      tables.set(name, { columns, fks: new Map(fks.map((k) => [k.from, `${k.table}.${k.to}`])) });
    }
    return tables;
  } finally {
    db.close();
  }
}

interface ErdColumn {
  readonly name: string;
  readonly desc: string;
  readonly fk?: string;
}
interface ErdTable {
  readonly name: string;
  readonly since: number;
  readonly purpose: string;
  readonly columns: ErdColumn[];
}

function erdSchema(): { version: number; tables: ErdTable[]; columns: Array<{ tables: string[] }> } {
  const html = fs.readFileSync(path.join(ROOT, 'database', 'erd.html'), 'utf8');
  const json = /<script type="application\/json" id="schema">([\s\S]*?)<\/script>/.exec(html);
  assert.ok(json, 'erd.html has its #schema block');
  return JSON.parse(json[1] as string);
}

test('database/erd.sql is the generated schema (run `npm run db:erd` after changing a migration)', () => {
  assert.equal(fs.readFileSync(ERD_SQL_FILE, 'utf8'), renderErdSql());
});

test('database/erd.html describes every live table, column and foreign key, and nothing that does not exist', () => {
  const sql = schemaFromMigrations();
  const erd = erdSchema();
  assert.equal(erd.version, MIGRATIONS.length, 'schema version');
  const live = erd.tables.filter((t) => t.since <= erd.version);
  assert.deepEqual(live.map((t) => t.name).sort(), [...sql.keys()].sort(), 'live tables');
  for (const t of live) {
    const real = sql.get(t.name) as SqlTable;
    assert.deepEqual(
      t.columns.map((c) => c.name),
      real.columns,
      `${t.name}: same columns, same order`,
    );
    const fks = new Map(t.columns.filter((c) => c.fk).map((c) => [c.name, c.fk as string]));
    assert.deepEqual(fks, real.fks, `${t.name}: same foreign keys`);
    assert.ok(t.purpose && t.columns.every((c) => c.desc), `${t.name}: every column has a meaning`);
  }
  for (const t of erd.tables.filter((x) => x.since > erd.version))
    assert.equal(sql.has(t.name), false, `${t.name} is planned, not created yet`);
  const placed = erd.columns.flatMap((c) => c.tables).sort();
  assert.deepEqual(placed, erd.tables.map((t) => t.name).sort(), 'every table is placed on the diagram once');
});
