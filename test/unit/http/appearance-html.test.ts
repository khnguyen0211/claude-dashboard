// Plans 08 and 12: the server writes the colour mode and the language into <html> and into every fixed text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAppearance, withAskedLook } from '../../../src/interfaces/http/appearance-html.ts';

const PAGE = [
  '<!doctype html>',
  '<html lang="vi">',
  '<head><link rel="stylesheet" href="/styles/tokens.css"></head>',
  '<body><button title="{{Lock|Khoá}}">{{Open a project|Mở project}}</button></body>',
  '</html>',
].join('\n');

test('applyAppearance: <html> carries the language and the colour mode; the rest of the page is untouched', () => {
  const out = applyAppearance(PAGE, { mode: 'dark', language: 'en', season: 'auto' });
  assert.match(out, /<html lang="en" data-mode="dark" data-season="auto">/);
  assert.match(out, /href="\/styles\/tokens\.css"/);
});

test('applyAppearance: applying twice replaces, never duplicates, the attributes', () => {
  const twice = applyAppearance(applyAppearance(PAGE, { mode: 'light', language: 'en', season: 'auto' }), {
    mode: 'dark',
    language: 'vi',
    season: 'auto',
  });
  assert.match(twice, /<html lang="vi" data-mode="dark" data-season="auto">/);
  assert.equal(twice.match(/data-mode=/g)?.length, 1);
  assert.equal(twice.match(/ lang=/g)?.length, 1);
});

test('applyAppearance: every fixed text is in the chosen language (plan 12)', () => {
  assert.match(applyAppearance(PAGE, { mode: 'system', language: 'en', season: 'auto' }), /<button title="Lock">Open a project<\/button>/);
  assert.match(applyAppearance(PAGE, { mode: 'system', language: 'vi', season: 'auto' }), /<button title="Khoá">Mở project<\/button>/);
});

test('withAskedLook: the locked home page may ask for a language and light / dark; anything else is ignored', () => {
  const saved = { mode: 'system', language: 'en', season: 'auto' } as const;
  assert.deepEqual(withAskedLook(saved, '/'), saved);
  assert.deepEqual(withAskedLook(saved, '/?language=vi&mode=dark&season=autumn'), { mode: 'dark', language: 'vi', season: 'autumn' });
  assert.deepEqual(withAskedLook(saved, '/?language=fr&mode=blue&season=wet'), saved);
});
