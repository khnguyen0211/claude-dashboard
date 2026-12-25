import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ensureStateMigrated, migrateLegacyAppData } from '../../../src/infrastructure/persistence/legacy-app-data-migration.ts';

function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-migrate-'));
  const legacy = { dataDir: path.join(root, 'app', 'data'), accountsFile: path.join(root, 'app', 'accounts.json') };
  const target = { dataDir: path.join(root, 'local'), accountsFile: path.join(root, 'local', 'accounts.json') };
  fs.mkdirSync(legacy.dataDir, { recursive: true });
  fs.writeFileSync(legacy.accountsFile, '[{"id":"a"}]');
  fs.writeFileSync(path.join(legacy.dataDir, 'passkeys.json'), '[{"id":"cred"}]');
  fs.writeFileSync(path.join(legacy.dataDir, 'session-activations.json'), '{}');
  fs.writeFileSync(path.join(legacy.dataDir, 'leftover.json.123.tmp'), 'x');
  return { root, legacy, target, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}

test('moves every state file once, verified; temp files are not state', () => {
  const t = setup();
  try {
    const result = migrateLegacyAppData(t.legacy, t.target);
    assert.equal(result.moved.length, 3);
    assert.deepEqual(result.conflicts, []);
    assert.equal(fs.readFileSync(t.target.accountsFile, 'utf8'), '[{"id":"a"}]');
    assert.equal(fs.readFileSync(path.join(t.target.dataDir, 'passkeys.json'), 'utf8'), '[{"id":"cred"}]');
    assert.equal(fs.existsSync(t.legacy.accountsFile), false);
    assert.deepEqual(fs.readdirSync(t.legacy.dataDir), ['leftover.json.123.tmp']);
    assert.equal(fs.existsSync(path.join(t.target.dataDir, 'leftover.json.123.tmp')), false);
    assert.equal(migrateLegacyAppData(t.legacy, t.target).skippedReason, 'nothing-to-move', 'second run: nothing left');
  } finally {
    t.cleanup();
  }
});

test('empty legacy data folder is removed', () => {
  const t = setup();
  try {
    fs.rmSync(path.join(t.legacy.dataDir, 'leftover.json.123.tmp'));
    migrateLegacyAppData(t.legacy, t.target);
    assert.equal(fs.existsSync(t.legacy.dataDir), false);
  } finally {
    t.cleanup();
  }
});

test('destination already holding a file: identical -> legacy removed; different -> both kept (conflict)', () => {
  const t = setup();
  try {
    fs.mkdirSync(t.target.dataDir, { recursive: true });
    fs.writeFileSync(path.join(t.target.dataDir, 'passkeys.json'), '[{"id":"cred"}]'); // identical
    fs.writeFileSync(t.target.accountsFile, '[{"id":"other"}]'); // different
    const result = migrateLegacyAppData(t.legacy, t.target);
    assert.deepEqual(result.conflicts, [t.legacy.accountsFile]);
    assert.equal(fs.readFileSync(t.legacy.accountsFile, 'utf8'), '[{"id":"a"}]', 'legacy copy kept');
    assert.equal(fs.readFileSync(t.target.accountsFile, 'utf8'), '[{"id":"other"}]', 'destination untouched');
    assert.equal(fs.existsSync(path.join(t.legacy.dataDir, 'passkeys.json')), false);
  } finally {
    t.cleanup();
  }
});

test('nothing moves while an old process holds the switch lock in the legacy folder', () => {
  const t = setup();
  try {
    fs.writeFileSync(path.join(t.legacy.dataDir, 'account-switch.lock'), '{}');
    assert.equal(migrateLegacyAppData(t.legacy, t.target).skippedReason, 'switch-in-progress');
    assert.equal(fs.existsSync(t.target.dataDir), false);
  } finally {
    t.cleanup();
  }
});

test('ensureStateMigrated: skipped for overridden locations (tests, copies); logs moves and conflicts', () => {
  const t = setup();
  try {
    const lines: string[] = [];
    ensureStateMigrated({ ...t.target, overridden: true }, t.legacy, (l) => lines.push(l));
    assert.equal(lines.length, 0); // (deepEqual with [] would narrow `lines` to never[])
    assert.equal(fs.existsSync(t.legacy.accountsFile), true);
    ensureStateMigrated({ ...t.target, overridden: false }, t.legacy, (l) => lines.push(l));
    assert.equal(lines.length, 1);
    assert.match(lines[0] ?? '', /Moved 3 data file/);
  } finally {
    t.cleanup();
  }
});
