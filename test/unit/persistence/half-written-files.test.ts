// What a killed write leaves next to a file (src/infrastructure/persistence/half-written-files.ts): removed once its process is
// gone, never while it may still be put in place, and nothing else in the folder is touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { removeHalfWritten } from '../../../src/infrastructure/persistence/half-written-files.ts';

const TOKEN = '.credentials.json';

function folder(...names: string[]) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-half-'));
  for (const name of names) fs.writeFileSync(path.join(dir, name), 'x');
  return { dir, left: () => fs.readdirSync(dir).sort(), clean: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

test('T10: a dead process: its half-written copy goes; the file itself and what others wrote stay', () => {
  const t = folder(TOKEN, `${TOKEN}.77.tmp`, 'settings.json.77.tmp', `${TOKEN}.tmp.77`, 'notes.tmp');
  assert.deepEqual(removeHalfWritten(t.dir, [TOKEN], { isAlive: () => false }), [`${TOKEN}.77.tmp`]);
  assert.deepEqual(t.left(), [TOKEN, `${TOKEN}.tmp.77`, 'notes.tmp', 'settings.json.77.tmp'].sort());
  t.clean();
});

test('T10: its process still runs: left alone, until it is too old to be a write', () => {
  const t = folder('a.json.77.tmp');
  assert.deepEqual(removeHalfWritten(t.dir, null, { isAlive: () => true }), []);
  assert.deepEqual(removeHalfWritten(t.dir, null, { isAlive: () => true, now: () => Date.now() + 3600_000 }), ['a.json.77.tmp']);
  t.clean();
});

test('a folder that is not there: nothing to do', () => {
  assert.deepEqual(removeHalfWritten(path.join(os.tmpdir(), 'cad-not-there-at-all')), []);
});
