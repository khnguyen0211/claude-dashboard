// EntryFilter with the real list (src/infrastructure/project-files/excluded-entries.json): every pattern the
// owner approved on 20/10/2026 hides what it should, and only that.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EntryFilter, pathSegments } from '../../../src/domain/project/entry-filter.ts';
import { loadExcludedEntries } from '../../../src/infrastructure/project-files/fs-project-files.ts';

const filter = new EntryFilter(loadExcludedEntries());

test('sensitive files are hidden, by name, case-insensitive; templates stay visible', () => {
  for (const name of [
    '.env',
    '.ENV',
    '.env.local',
    '.env.production',
    'server.pem',
    'tls.KEY',
    'cert.p12',
    'a.pfx',
    'release.jks',
    'app.keystore',
  ])
    assert.ok(filter.excludes(name), name);
  for (const name of ['id_rsa', 'id_rsa.pub', 'id_ed25519', '.credentials.json', 'credentials.json', 'api.secret', 'secrets.yml'])
    assert.ok(filter.excludes(name), name);
  for (const name of ['.npmrc', '.pypirc', '.netrc', '.git-credentials']) assert.ok(filter.excludes(name), name);
  for (const name of ['.env.example', '.env.sample', '.env.template', 'environment.ts', 'keys.md', 'monkey.ts', 'secret-santa.md'])
    assert.equal(filter.excludes(name), false, name);
});

test('noise folders are hidden; similar names are not', () => {
  for (const name of [
    '.git',
    'node_modules',
    'vendor',
    '.venv',
    '__pycache__',
    'dist',
    'build',
    'bin',
    'obj',
    '.next',
    'coverage',
    'target',
  ])
    assert.ok(filter.excludes(name), name);
  for (const name of ['.vs', '.idea', 'Thumbs.db', 'desktop.ini', '.DS_Store']) assert.ok(filter.excludes(name), name);
  for (const name of ['.github', '.gitignore', 'distribution', 'builder.ts', 'src', 'docs', '.claude', 'CLAUDE.md'])
    assert.equal(filter.excludes(name), false, name);
});

test('paths: an excluded part anywhere hides the whole path; traversal, drives and absolute paths are refused', () => {
  assert.deepEqual(filter.visiblePath(''), []);
  assert.deepEqual(filter.visiblePath('src/app/main.ts'), ['src', 'app', 'main.ts']);
  assert.deepEqual(filter.visiblePath(String.raw`src\app`), ['src', 'app']);
  for (const rel of [
    'node_modules/lit/index.js',
    'config/.env',
    'a/.git/config',
    '../outside',
    'a/../../b',
    './a',
    'C:/x',
    '/etc',
    String.raw`\\server\share`,
    'a//b',
  ])
    assert.equal(filter.visiblePath(rel), null, rel);
  assert.equal(pathSegments('a/./b'), null);
});
