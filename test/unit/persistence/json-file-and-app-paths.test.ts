import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  InvalidJsonFileError,
  readJsonIfExists,
  readJsonOrNull,
  writeFileAtomic,
  writeJsonAtomic,
} from '../../../src/infrastructure/persistence/json-file.ts';
import { readAppDataFile } from '../../../src/infrastructure/persistence/app-data-file.ts';
import { defaultDataDir, legacyStateLocations, resolveAppPaths } from '../../../src/infrastructure/system/app-paths.ts';

function tempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'cad-json-'));
}

test('reads: tolerant (null) vs strict (undefined when missing, error when broken)', () => {
  const dir = tempDir();
  try {
    const good = path.join(dir, 'good.json');
    const bad = path.join(dir, 'bad.json');
    fs.writeFileSync(good, '{"a":1}');
    fs.writeFileSync(bad, '{broken');
    assert.deepEqual(readJsonOrNull(good), { a: 1 });
    assert.equal(readJsonOrNull(bad), null);
    assert.equal(readJsonOrNull(path.join(dir, 'missing.json')), null);
    assert.deepEqual(readJsonIfExists(good), { a: 1 });
    assert.equal(readJsonIfExists(path.join(dir, 'missing.json')), undefined);
    assert.throws(
      () => readJsonIfExists(bad),
      (err) => err instanceof InvalidJsonFileError && err.file === bad,
    );
    assert.throws(() => readAppDataFile(bad), { code: 'APP_DATA_FILE_INVALID', params: { file: bad } });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('atomic writes: folders created, content replaced, no temp file left, trailing newline by default', () => {
  const dir = tempDir();
  try {
    const file = path.join(dir, 'nested', 'state.json');
    writeJsonAtomic(file, { a: 1 });
    assert.equal(fs.readFileSync(file, 'utf8'), '{\n  "a": 1\n}\n');
    writeJsonAtomic(file, { a: 2 }, { trailingNewline: false });
    assert.equal(fs.readFileSync(file, 'utf8'), '{\n  "a": 2\n}');
    writeFileAtomic(file, Buffer.from([0, 1, 2]));
    assert.deepEqual([...fs.readFileSync(file)], [0, 1, 2]);
    assert.deepEqual(fs.readdirSync(path.dirname(file)), ['state.json']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('app paths: state outside the app folder, per OS; CAD_* overrides', () => {
  const home = path.join('C:', 'Users', 'u');
  assert.equal(
    defaultDataDir({ LOCALAPPDATA: 'D:\\AppData\\Local' }, 'win32', home),
    path.join('D:\\AppData\\Local', 'claude-account-dashboard'),
  );
  assert.equal(defaultDataDir({}, 'win32', home), path.join(home, 'AppData', 'Local', 'claude-account-dashboard'));
  assert.equal(
    defaultDataDir({}, 'darwin', '/Users/u'),
    path.join('/Users/u', 'Library', 'Application Support', 'claude-account-dashboard'),
  );
  assert.equal(defaultDataDir({ XDG_STATE_HOME: '/x' }, 'linux', '/home/u'), path.join('/x', 'claude-account-dashboard'));

  const defaults = resolveAppPaths({ LOCALAPPDATA: 'L' }, 'win32', home, 'APP');
  assert.deepEqual(
    [defaults.dataDir, defaults.accountsFile, defaults.overridden],
    [path.join('L', 'claude-account-dashboard'), path.join('L', 'claude-account-dashboard', 'accounts.json'), false],
  );
  assert.equal(defaults.publicDir, path.join('APP', 'public'));

  const copy = resolveAppPaths({ CAD_DATA_DIR: 'T' }, 'win32', home, 'APP');
  assert.deepEqual([copy.dataDir, copy.accountsFile, copy.overridden], ['T', path.join('T', 'accounts.json'), true]);
  assert.equal(resolveAppPaths({ CAD_ACCOUNTS_FILE: 'acc.json' }, 'win32', home, 'APP').accountsFile, 'acc.json');
  assert.deepEqual(legacyStateLocations('APP'), { dataDir: path.join('APP', 'data'), accountsFile: path.join('APP', 'accounts.json') });
});

test('T8: the content is flushed to the disk before the file gets its name; a failed write leaves the old file', (t) => {
  const dir = tempDir();
  const order: string[] = [];
  const file = path.join(dir, 'token.json');
  fs.writeFileSync(file, 'old');
  const [fsync, rename] = [fs.fsyncSync, fs.renameSync];
  t.mock.method(fs, 'fsyncSync', (fd: number) => (order.push('flush'), fsync(fd)));
  t.mock.method(fs, 'renameSync', (a: string, b: string) => (order.push('rename'), rename(a, b)));
  writeFileAtomic(file, 'new');
  assert.deepEqual([order, fs.readFileSync(file, 'utf8')], [['flush', 'rename'], 'new']);
  t.mock.method(fs, 'fsyncSync', () => {
    throw new Error('disk gone');
  });
  assert.throws(() => writeFileAtomic(file, 'half'), /disk gone/);
  assert.equal(fs.readFileSync(file, 'utf8'), 'new');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('R7: a write that fails leaves no half-written copy next to the file (it may hold a token)', (t) => {
  const dir = tempDir();
  const file = path.join(dir, '.credentials.json');
  fs.writeFileSync(file, 'old');
  t.mock.method(fs, 'fsyncSync', () => {
    throw new Error('disk gone');
  });
  assert.throws(() => writeFileAtomic(file, 'new token'), /disk gone/);
  assert.deepEqual([fs.readdirSync(dir), fs.readFileSync(file, 'utf8')], [['.credentials.json'], 'old']);
  fs.rmSync(dir, { recursive: true, force: true });
});
