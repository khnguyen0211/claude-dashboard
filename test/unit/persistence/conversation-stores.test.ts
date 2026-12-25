// The conversation stores on a real app.db in a temp folder: the index round-trips a summary, finds a folder's
// conversations (sub-folders too, never a sibling with the same prefix), searches literally; marks are
// partial updates that outlive the index (a rebuilt index keeps ★) and are removed with a transcript.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { IndexedConversation } from '../../../src/application/ports/conversation-index.ts';
import { emptySummary } from '../../../src/domain/conversation/conversation-summary.ts';
import { foldFacts } from '../../../src/domain/conversation/fold-facts.ts';
import { MIGRATIONS } from '../../../src/infrastructure/persistence/sqlite/migrations.ts';
import { SqliteConversationIndex } from '../../../src/infrastructure/persistence/sqlite/sqlite-conversation-index.ts';
import { SqliteConversationMarks } from '../../../src/infrastructure/persistence/sqlite/sqlite-conversation-marks.ts';
import { SqliteDatabase } from '../../../src/infrastructure/persistence/sqlite/sqlite-database.ts';

function openDb(t: { after: (fn: () => void) => void }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-conversations-'));
  const db = SqliteDatabase.open(path.join(dir, 'app.db'), MIGRATIONS);
  t.after(() => {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return db;
}

function conversation(sid: string, cwdKey: string, at: string, prompt: string): IndexedConversation {
  const summary = foldFacts(emptySummary(sid), [
    { kind: 'meta', at, cwd: cwdKey.replace(/\//g, '\\'), branch: 'main', version: '2.1.304', startedFrom: 'terminal' },
    { kind: 'prompt', at, text: prompt },
    { kind: 'usage', key: 'm:r', model: 'claude-haiku', input: 1, output: 2, cacheWrite: 3, cacheRead: 4 },
    { kind: 'reply', at, messageId: 'm', text: 'ok' },
  ]);
  return {
    summary,
    homeCwdKey: cwdKey,
    file: `C:\\p\\${sid}.jsonl`,
    size: 100,
    mtimeMs: 1.5,
    indexedBytes: 100,
    readable: true,
    readerVersion: 1,
  };
}

test('migration v3 adds the two tables once; launches_by_session (v2) is not recreated', (t) => {
  const db = openDb(t);
  assert.equal(db.schemaVersion, 6); // v6: season setting renamed (plans/13)
  const tables = db.all<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'conversation%' ORDER BY name`,
  );
  assert.deepEqual(
    tables.map((r) => r.name),
    ['conversation_marks', 'conversations'],
  );
});

test('migration v4 on a v3 file: rows keep their data, the origin column is renamed, reader_version 0 (= read again)', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-v4-'));
  const file = path.join(dir, 'app.db');
  const v3 = SqliteDatabase.open(file, MIGRATIONS.slice(0, 3));
  v3.run(
    `INSERT INTO conversations (session_id, file_path, entrypoint, file_size, file_mtime, indexed_bytes, format) VALUES ('a', 'f', 'cli', 1, 1, 1, 'known')`,
  );
  v3.close();
  const v4 = SqliteDatabase.open(file, MIGRATIONS);
  t.after(() => {
    v4.close(); // before the folder goes (Windows keeps an open file locked)
    fs.rmSync(dir, { recursive: true, force: true });
  });
  assert.deepEqual(v4.get('SELECT session_id, started_from, reader_version FROM conversations'), {
    session_id: 'a',
    started_from: 'cli',
    reader_version: 0,
  });
});

test('migration v6 on a v5 file: the season the owner chose is the scenery now (plans/13)', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-v6-'));
  const file = path.join(dir, 'app.db');
  const v5 = SqliteDatabase.open(file, MIGRATIONS.slice(0, 5));
  v5.run(`INSERT INTO app_settings (key, value, updated_at) VALUES ('season', '"autumn"', '2026-12-25')`);
  v5.close();
  const v6 = SqliteDatabase.open(file, MIGRATIONS);
  t.after(() => {
    v6.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  assert.deepEqual(v6.all('SELECT key, value FROM app_settings'), [{ key: 'scenery', value: '"autumn"' }]);
});

test('index: a summary round-trips; a folder lists itself and its sub-folders, newest first, never a sibling', (t) => {
  const index = new SqliteConversationIndex(openDb(t));
  const a = conversation('a', 'c:/work/app', '2026-10-20T10:00:00Z', 'Sửa đăng nhập');
  index.save(a);
  index.save(conversation('b', 'c:/work/app/sub', '2026-10-20T11:00:00Z', 'tests'));
  index.save(conversation('c', 'c:/work/app-old', '2026-10-20T12:00:00Z', 'sibling'));
  assert.deepEqual(index.get('a'), a);
  assert.equal(index.get('nope'), null);
  assert.deepEqual(
    index.under('c:/work/app').map((c) => c.summary.sessionId),
    ['b', 'a'],
  );
  assert.deepEqual(
    index.under('c:/work/app/sub').map((c) => c.summary.sessionId),
    ['b'],
  );
});

test('index: search is literal (no LIKE wildcards) on titles + prompts without diacritics; save updates; remove', (t) => {
  const index = new SqliteConversationIndex(openDb(t));
  index.save(conversation('a', 'c:/w', '2026-10-20T10:00:00Z', 'Sửa đăng nhập 100%'));
  index.save(conversation('b', 'c:/w', '2026-10-20T11:00:00Z', 'tests_only'));
  assert.deepEqual(
    index.under('c:/w', 'dang nhap').map((c) => c.summary.sessionId),
    ['a'],
  );
  assert.deepEqual(
    index.under('c:/w', '100%').map((c) => c.summary.sessionId),
    ['a'],
  );
  assert.deepEqual(
    index.under('c:/w', 's_o').map((c) => c.summary.sessionId),
    ['b'],
  );
  assert.deepEqual(
    index.under('c:/w', '%').map((c) => c.summary.sessionId),
    ['a'],
  );
  index.save({ ...conversation('a', 'c:/w', '2026-10-20T12:00:00Z', 'moved'), file: 'C:\\q\\a.jsonl', readable: false });
  assert.equal(index.get('a')?.file, 'C:\\q\\a.jsonl');
  assert.equal(index.get('a')?.readable, false);
  index.remove(['a', 'b']);
  assert.deepEqual(index.under('c:/w'), []);
});

test('marks: partial updates; unknown ids absent; kept when the index is rebuilt; removed with the transcript', (t) => {
  const db = openDb(t);
  const marks = new SqliteConversationMarks(db);
  assert.deepEqual(marks.set('a', { starred: true }, '2026-10-20T10:00:00Z'), { starred: true, hidden: false });
  assert.deepEqual(marks.set('a', { hidden: true }, '2026-10-20T10:01:00Z'), { starred: true, hidden: true });
  marks.set('b', { starred: true }, '2026-10-20T10:02:00Z');
  db.run('DELETE FROM conversations');
  assert.deepEqual(
    [...marks.of(['a', 'b', 'x']).entries()],
    [
      ['a', { starred: true, hidden: true }],
      ['b', { starred: true, hidden: false }],
    ],
  );
  assert.deepEqual(marks.of([]), new Map());
  marks.remove(['a']);
  assert.deepEqual([...marks.of(['a', 'b']).keys()], ['b']);
});
