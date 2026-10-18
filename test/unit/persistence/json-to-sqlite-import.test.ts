// One-time JSON → app.db import (plan 04 T0.9): everything moves in one transaction and is read back,
// files are renamed (never deleted), a second run does nothing, a non-empty table is never merged into,
// a broken accounts.json stops the startup with nothing written.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ClaudeConfigLayout } from '../../../src/infrastructure/claude-code/claude-config-layout.ts';
import { importJsonState, importedName } from '../../../src/infrastructure/persistence/sqlite/json-to-sqlite-import.ts';
import { readLegacyAccounts } from '../../../src/infrastructure/persistence/sqlite/legacy-json-state.ts';
import { MIGRATIONS } from '../../../src/infrastructure/persistence/sqlite/migrations.ts';
import { SqliteAccountRepository } from '../../../src/infrastructure/persistence/sqlite/sqlite-account-repository.ts';
import { SqliteActivationRepository } from '../../../src/infrastructure/persistence/sqlite/sqlite-activation-repository.ts';
import { SqliteDatabase } from '../../../src/infrastructure/persistence/sqlite/sqlite-database.ts';
import { SqliteMemoryShareRegistry } from '../../../src/infrastructure/persistence/sqlite/sqlite-memory-share-registry.ts';

function setup(t: { after: (fn: () => void) => void }) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-import-'));
  const dataDir = path.join(home, 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const db = SqliteDatabase.open(path.join(dataDir, 'app.db'), MIGRATIONS);
  t.after(() => {
    db.close();
    fs.rmSync(home, { recursive: true, force: true });
  });
  const layout = new ClaudeConfigLayout(home);
  const files = { accountsFile: path.join(dataDir, 'accounts.json'), dataDir };
  const write = (name: string, text: string) => fs.writeFileSync(path.join(dataDir, name), text);
  return { home, dataDir, db, layout, files, write, run: () => importJsonState(db, files, () => layout) };
}

// As found on real machines: a legacy slot without configDir, profile keys in another order / missing,
// a draft, an activation of an account that no longer exists, a broken audit line.
const ACCOUNTS = JSON.stringify([
  { id: 'a', configDir: null },
  { id: 'b', configDir: '~/.claude-b', profile: { email: 'b@x.com', accountUuid: 'u-b', subscriptionType: 'max' } },
  { id: 'acc-2', configDir: '~/.claude-acc-2', draft: true },
]);
const ACTIVATIONS = JSON.stringify({
  b: { at: '2026-10-17T08:00:00.000Z', model: 'haiku', reply: 'Hi' },
  gone: { at: 'x', model: 'y', reply: 'z' },
});
const AUDIT = [
  '{"at":"2026-10-17T09:00:00.000Z","pid":42,"type":"AccountSwitched","from":"a","to":"b","stoppedSessions":1}',
  '{broken',
  '',
].join('\n');

test('imports every file in one go, reads it back, renames the files', (t) => {
  const s = setup(t);
  fs.writeFileSync(s.files.accountsFile, ACCOUNTS);
  s.write('session-activations.json', ACTIVATIONS);
  s.write('shared-memory-projects.json', JSON.stringify(['C:\\work\\p']));
  s.write('audit.jsonl', AUDIT);

  const report = s.run();
  assert.equal(report.imported.length, 4);
  assert.deepEqual([report.skipped, report.notRenamed], [[], []]);

  const accounts = new SqliteAccountRepository(s.db, () => s.layout).findAll();
  assert.deepEqual(
    accounts.map((a) => [a.id, a.vaultDir, a.draft]),
    [
      ['a', path.join(s.home, '.claude-a'), false],
      ['b', path.join(s.home, '.claude-b'), false],
      ['acc-2', path.join(s.home, '.claude-acc-2'), true],
    ],
  );
  assert.deepEqual(accounts[1]?.profile, {
    accountUuid: 'u-b',
    email: 'b@x.com',
    displayName: null,
    organizationName: null,
    subscriptionType: 'max',
    rateLimitTier: null,
  });
  assert.equal(new SqliteActivationRepository(s.db).get('b')?.reply, 'Hi');
  assert.deepEqual(new SqliteMemoryShareRegistry(s.db).list(), ['C:\\work\\p']);
  assert.deepEqual(s.db.all('SELECT at, pid, type, account_id FROM audit_events'), [
    { at: '2026-10-17T09:00:00.000Z', pid: 42, type: 'AccountSwitched', account_id: 'b' },
  ]);

  for (const file of report.imported) {
    assert.equal(fs.existsSync(file), false, `${file} moved aside`);
    assert.equal(fs.existsSync(importedName(file)), true, `${file} kept as *.imported-into-app-db.*`);
  }
  assert.ok(importedName(path.join(s.dataDir, 'audit.jsonl')).endsWith('audit.imported-into-app-db.jsonl'));
  assert.deepEqual(s.run(), { imported: [], skipped: [], notRenamed: [] }, 'a second run has nothing to do');
});

test('a table that already holds data is never merged into; its file is left untouched', (t) => {
  const s = setup(t);
  fs.writeFileSync(s.files.accountsFile, ACCOUNTS);
  s.write('shared-memory-projects.json', JSON.stringify(['C:\\work\\p']));
  s.db.run("INSERT INTO accounts (id, vault_dir, position) VALUES ('z', '~/.claude-z', 1)");

  const report = s.run();
  assert.deepEqual(report.skipped, [s.files.accountsFile]);
  assert.deepEqual(report.imported, [path.join(s.dataDir, 'shared-memory-projects.json')]);
  assert.equal(fs.readFileSync(s.files.accountsFile, 'utf8'), ACCOUNTS);
  assert.deepEqual(
    new SqliteAccountRepository(s.db, () => s.layout).findAll().map((a) => a.id),
    ['z'],
  );
});

test('a broken accounts.json stops everything: nothing written, no file renamed', (t) => {
  const s = setup(t);
  fs.writeFileSync(s.files.accountsFile, '[{"id": "a",');
  s.write('shared-memory-projects.json', JSON.stringify(['C:\\work\\p']));
  assert.throws(() => s.run(), { code: 'APP_DATA_FILE_INVALID', params: { file: s.files.accountsFile } });
  assert.equal(fs.readFileSync(s.files.accountsFile, 'utf8'), '[{"id": "a",');
  assert.equal(fs.existsSync(path.join(s.dataDir, 'shared-memory-projects.json')), true);
  assert.deepEqual(s.db.all('SELECT * FROM memory_shares'), []);
});

test('a malformed accounts.json (not a list, unsafe id) is APP_DATA_FILE_INVALID too, file untouched', (t) => {
  const s = setup(t);
  for (const content of [JSON.stringify({ id: 'a' }), JSON.stringify([{ id: '../evil', configDir: null }])]) {
    fs.writeFileSync(s.files.accountsFile, content);
    assert.throws(() => readLegacyAccounts(s.files.accountsFile, s.layout), { code: 'APP_DATA_FILE_INVALID' });
    assert.throws(() => s.run(), { code: 'APP_DATA_FILE_INVALID' });
    assert.equal(fs.readFileSync(s.files.accountsFile, 'utf8'), content);
  }
});

test('no JSON files: nothing happens', (t) => {
  const s = setup(t);
  assert.deepEqual(s.run(), { imported: [], skipped: [], notRenamed: [] });
});
