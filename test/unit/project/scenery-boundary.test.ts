// Plan 13 row 10: a season or a festival is known by name only in its pack and in the registry. Pages, CSS, the engine, the scene and the
// server work with whatever the registry holds, so a new one never means changing them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { FESTIVALS, SEASONS } from '../../../web/scenery/registry.ts';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const MAY_NAME_THEM = /^web\/scenery\/(packs\/|registry\.ts$)/;
const IDS = [...SEASONS, ...FESTIVALS].map((s) => s.id);

function files(dir: string): string[] {
  return fs
    .readdirSync(path.join(ROOT, dir), { recursive: true, encoding: 'utf8' })
    .map((f) => `${dir}/${f.replaceAll(path.sep, '/')}`)
    .filter((f) => /\.(ts|html|css)$/.test(f) && !f.includes('/dist/') && !MAY_NAME_THEM.test(f));
}

/** Names used as a value ('winter', data-scenery="winter", .winter), not a word of a comment. */
const namesIn = (text: string): string[] => IDS.filter((id) => new RegExp(`(['"\`.#])${id}(?![\\w-])`).test(text));

test('the check itself finds a name', () => {
  assert.deepEqual(namesIn("if (scenery === 'winter')"), ['winter']);
  assert.deepEqual(namesIn('[data-scenery="christmas"] .btn { }'), ['christmas']);
  assert.deepEqual(namesIn('// snow in winter'), []);
});

test('no page, style, engine or server file names a season or a festival', () => {
  const all = ['web', 'src', 'public', 'dashboard'].flatMap(files);
  assert.ok(all.length > 150);
  assert.deepEqual(
    all.flatMap((f) => namesIn(fs.readFileSync(path.join(ROOT, f), 'utf8')).map((id) => `${f}: ${id}`)),
    [],
  );
});
