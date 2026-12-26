// The runner of the UI tests (scripts/checks/run-ui-tests.mjs, plan 19 UIRUN): which files a change can affect, and in which order they go.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

type Runner = {
  affectedTests: (changed: readonly string[], tests: readonly string[]) => string[];
  inOrder: (tests: readonly string[], times: Readonly<Record<string, number>>) => string[];
};
const file = path.resolve(import.meta.dirname, '..', '..', '..', 'scripts', 'checks', 'run-ui-tests.mjs');
const { affectedTests, inOrder } = (await import(pathToFileURL(file).href)) as Runner;

const TESTS = ['accounts.ui.js', 'home.ui.js', 'landing.ui.js', 'scenery.ui.js', 'scenery-music.ui.js'];

test('a change that can only touch one part runs its tests; when it is not sure, every test', () => {
  assert.deepEqual(affectedTests(['web/landing/main.ts'], TESTS), ['landing.ui.js']);
  assert.deepEqual(affectedTests(['web/scenery/music/room.ts', 'docs/x.md'], TESTS), ['scenery-music.ui.js']);
  assert.deepEqual(affectedTests(['test/ui/home.ui.js'], TESTS), ['home.ui.js']);
  assert.deepEqual(affectedTests(['docs/x.md', 'plans/a.md'], TESTS), []);
  for (const unsure of [
    'web/shared/store.ts',
    'src/domain/x.ts',
    'public/styles/tokens.css',
    'test/ui/support/seed.js',
    'brand-new/thing.ts',
  ])
    assert.deepEqual(affectedTests(['docs/x.md', unsure], TESTS), TESTS, unsure);
});

test('the longest file goes first; one that never ran counts as long', () => {
  assert.deepEqual(inOrder(['a', 'b', 'new'], { a: 1000, b: 90_000 }), ['b', 'new', 'a']);
});
