// SqliteDatabase on a temp folder: migrations run once, a newer or broken file is refused (never replaced),
// transactions are all-or-nothing, foreign keys are enforced, the file is released on close (Windows).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MIGRATIONS } from '../../../src/infrastructure/persistence/sqlite/migrations.ts';
import { SqliteDatabase, type Migration } from '../../../src/infrastructure/persistence/sqlite/sqlite-database.ts';

type TestContext = { after: (fn: () => void) => void };

function tempDb(t: TestContext): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-sqlite-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'nested', 'app.db');
}

/** Windows locks an open database file: close it BEFORE the temp folder is removed. */
function openTemp(t: TestContext, steps: readonly Migration[]): SqliteDatabase {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-sqlite-'));
  const db = SqliteDatabase.open(path.join(dir, 'app.db'), steps);
  t.after(() => {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return db;
}

const STEPS: Migration[] = [
  { version: 1, name: 'one', sql: 'CREATE TABLE a (id TEXT PRIMARY KEY);' },
  { version: 2, name: 'two', sql: 'CREATE TABLE b (id TEXT PRIMARY KEY, a_id TEXT NOT NULL REFERENCES a(id) ON DELETE CASCADE);' },
];

test('creates the folder and the file, runs each migration once, keeps data across reopen', (t) => {
  const file = tempDb(t);
  const db = SqliteDatabase.open(file, STEPS.slice(0, 1));
  assert.equal(db.schemaVersion, 1);
  db.run('INSERT INTO a (id) VALUES ($id)', { id: 'x' });
  db.close();

  const again = SqliteDatabase.open(file, STEPS); // v2 added later: only v2 runs
  assert.equal(again.schemaVersion, 2);
  assert.deepEqual(again.all('SELECT id FROM a'), [{ id: 'x' }]);
  again.close();
  again.close(); // twice is fine
});

test('a database from a newer dashboard is refused, never migrated down or replaced', (t) => {
  const file = tempDb(t);
  SqliteDatabase.open(file, STEPS).close();
  assert.throws(() => SqliteDatabase.open(file, STEPS.slice(0, 1)), {
    code: 'APP_DB_UNAVAILABLE',
    params: { file, problem: 'newer-schema' },
  });
  const db = SqliteDatabase.open(file, STEPS);
  assert.equal(db.schemaVersion, 2, 'still the newer schema');
  db.close();
});

test('a file that is not a database is refused and left as it was', (t) => {
  const file = tempDb(t);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'this is not sqlite '.repeat(200));
  assert.throws(() => SqliteDatabase.open(file, STEPS), { code: 'APP_DB_UNAVAILABLE', params: { file, problem: 'cannot-open' } });
  assert.match(fs.readFileSync(file, 'utf8'), /^this is not sqlite/);
});

test('transactions are all-or-nothing; nested calls join the outer one', (t) => {
  const db = openTemp(t, STEPS);
  assert.throws(() =>
    db.transaction(() => {
      db.run('INSERT INTO a (id) VALUES (?)', ['1']);
      db.transaction(() => db.run('INSERT INTO a (id) VALUES (?)', ['2']));
      throw new Error('boom');
    }),
  );
  assert.deepEqual(db.all('SELECT id FROM a'), []);
  db.transaction(() => {
    db.run('INSERT INTO a (id) VALUES (?)', ['1']);
    db.transaction(() => db.run('INSERT INTO a (id) VALUES (?)', ['2']));
  });
  assert.equal(db.all('SELECT id FROM a').length, 2);
});

test('foreign keys are enforced (cascade on delete, unknown parent refused)', (t) => {
  const db = openTemp(t, STEPS);
  db.run("INSERT INTO a (id) VALUES ('p')");
  db.run("INSERT INTO b (id, a_id) VALUES ('c', 'p')");
  assert.throws(() => db.run("INSERT INTO b (id, a_id) VALUES ('d', 'missing')"), /FOREIGN KEY/);
  db.run("DELETE FROM a WHERE id = 'p'");
  assert.deepEqual(db.all('SELECT * FROM b'), []);
});

test('the app schema applies on an empty file and its partial unique index ignores drafts', (t) => {
  const db = openTemp(t, MIGRATIONS);
  const tables = db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").map((r) => r.name);
  assert.deepEqual(tables, [
    'accounts',
    'activations',
    'app_settings',
    'audit_events',
    'conversation_marks',
    'conversations',
    'launches',
    'projects',
    'turn_branches',
    'usage_limit_readings',
  ]);
  const insert = 'INSERT INTO accounts (id, vault_dir, draft, account_uuid, position) VALUES (?, ?, ?, ?, ?)';
  db.run(insert, ['a', '~/.claude-a', 0, 'u-1', 1]);
  db.run(insert, ['acc-1', '~/.claude-acc-1', 1, 'u-1', 2]); // a draft logged in as an existing account: allowed
  assert.throws(() => db.run(insert, ['b', '~/.claude-b', 0, 'u-1', 3]), /UNIQUE/);
});

/** Opens `file` in `count` processes at the same moment; the exit code of each (0 = it could). */
async function openTogether(file: string, count: number): Promise<(number | null)[]> {
  const from = (rel: string) => JSON.stringify(new URL(`../../../src/infrastructure/persistence/sqlite/${rel}`, import.meta.url).href);
  const at = Date.now() + 1200;
  const program = `
    const [{ SqliteDatabase }, { MIGRATIONS }] = await Promise.all([import(${from('sqlite-database.ts')}), import(${from('migrations.ts')})]);
    while (Date.now() < ${at});
    const db = SqliteDatabase.open(${JSON.stringify(file)}, MIGRATIONS);
    if (db.schemaVersion !== MIGRATIONS.length) process.exit(3);
    db.close();`;
  const run = () =>
    new Promise<number | null>((resolve) =>
      spawn(process.execPath, ['--input-type=module', '-e', program], { stdio: 'ignore' }).on('exit', resolve),
    );
  return Promise.all(Array.from({ length: count }, run));
}

test('B11: the server and the CLI open the file at the same moment, new or just upgraded: both can', async (t) => {
  const old = tempDb(t);
  SqliteDatabase.open(old, MIGRATIONS.slice(0, 3)).close();
  const [created, upgraded] = await Promise.all([openTogether(tempDb(t), 6), openTogether(old, 6)]);
  assert.deepEqual([created, upgraded], [Array(6).fill(0), Array(6).fill(0)]);
  const copies = fs.readdirSync(path.dirname(old)).filter((n) => n.includes('.before-') || n.endsWith('.copy'));
  assert.deepEqual(copies, [`app.db.before-v${MIGRATIONS.length}`], 'one copy, however many upgraded at once');
  const copy = SqliteDatabase.open(path.join(path.dirname(old), copies[0] as string), MIGRATIONS.slice(0, 3));
  assert.equal(copy.schemaVersion, 3, 'the copy is the old one');
  copy.close();
});

test('MEM: the upgrade that drops a table first copies the file next to it, with everything in it', (t) => {
  const file = tempDb(t);
  const old = SqliteDatabase.open(file, MIGRATIONS.slice(0, 6));
  assert.equal(fs.existsSync(`${file}.before-v6`), false, 'a new file has nothing to copy');
  old.run("INSERT INTO memory_shares (path_key, path, enabled_at) VALUES ('c:/p', 'C:/p', 'x')");
  old.run("INSERT INTO accounts (id, vault_dir, position) VALUES ('a', '~/.claude-a', 1)");
  old.close();

  const db = SqliteDatabase.open(file, MIGRATIONS);
  assert.deepEqual(db.all('SELECT id FROM accounts'), [{ id: 'a' }]);
  assert.equal(db.get("SELECT 1 AS x FROM sqlite_master WHERE name = 'memory_shares'"), undefined);
  db.close();
  const copy = SqliteDatabase.open(`${file}.before-v7`, MIGRATIONS.slice(0, 6));
  assert.deepEqual([copy.schemaVersion, copy.all('SELECT path FROM memory_shares')], [6, [{ path: 'C:/p' }]]);
  copy.close();
  SqliteDatabase.open(file, MIGRATIONS).close();
  assert.deepEqual(fs.readdirSync(path.dirname(file)).sort(), ['app.db', 'app.db.before-v7'], 'nothing else left, no second copy');
});

test('MEM: the copy cannot be made: no upgrade, the file stays as it was', (t) => {
  const file = tempDb(t);
  SqliteDatabase.open(file, MIGRATIONS.slice(0, 6)).close();
  fs.mkdirSync(`${file}.before-v7`); // its name is taken by a folder
  fs.writeFileSync(path.join(`${file}.before-v7`, 'x'), '');
  assert.throws(() => SqliteDatabase.open(file, MIGRATIONS), { code: 'APP_DB_UNAVAILABLE', params: { file, problem: 'no-backup' } });
  const db = SqliteDatabase.open(file, MIGRATIONS.slice(0, 6));
  assert.equal(db.schemaVersion, 6);
  db.close();
});
