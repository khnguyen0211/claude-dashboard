// Plan 08 row 3: the server writes the chosen UI and colour mode into <html> and keeps only the chosen UI's stylesheets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAppearance, withAskedLook } from '../../../src/interfaces/http/appearance-html.ts';

const PAGE = [
  '<!doctype html>',
  '<html lang="vi">',
  '<head>',
  '  <link rel="icon" href="/icons/x.svg">',
  '  <link rel="stylesheet" href="/theme.css" data-ui="sky">',
  '  <link rel="stylesheet" href="/console/console-tokens.css" data-ui="console">',
  '</head>',
  '<body><button title="{{Lock|Khoá}}">{{Open a project|Mở project}}</button></body>',
  '</html>',
].join('\n');

test('applyAppearance: <html> carries the UI and the colour mode', () => {
  const out = applyAppearance(PAGE, { ui: 'console', mode: 'dark', language: 'vi' });
  assert.match(out, /<html lang="vi" data-ui="console" data-mode="dark">/);
});

test('applyAppearance: only the chosen UI keeps its stylesheets; untagged links stay', () => {
  const sky = applyAppearance(PAGE, { ui: 'sky', mode: 'system', language: 'vi' });
  assert.match(sky, /href="\/theme\.css"/);
  assert.doesNotMatch(sky, /console-tokens/);
  const console = applyAppearance(PAGE, { ui: 'console', mode: 'light', language: 'vi' });
  assert.match(console, /console-tokens/);
  assert.doesNotMatch(console, /theme\.css/);
  for (const out of [sky, console]) assert.match(out, /icons\/x\.svg/, 'the icon link has no data-ui');
  assert.doesNotMatch(console, /\n\n/, 'a removed link leaves no blank line');
});

test('applyAppearance: applying twice replaces, never duplicates, the attributes', () => {
  const once = applyAppearance(PAGE, { ui: 'sky', mode: 'light', language: 'en' });
  const twice = applyAppearance(once, { ui: 'sky', mode: 'dark', language: 'vi' });
  assert.match(twice, /<html lang="vi" data-ui="sky" data-mode="dark">/);
  assert.equal(twice.match(/data-mode=/g)?.length, 1);
  assert.equal(twice.match(/ lang=/g)?.length, 1);
});

test('applyAppearance: the language is on <html> and in every fixed text of the page (plan 12)', () => {
  const look = { ui: 'admin', mode: 'system' } as const;
  const en = applyAppearance(PAGE, { ...look, language: 'en' });
  assert.match(en, /<html lang="en" data-ui="admin" data-mode="system">/);
  assert.match(en, /<button title="Lock">Open a project<\/button>/);
  assert.match(applyAppearance(PAGE, { ...look, language: 'vi' }), /<button title="Khoá">Mở project<\/button>/);
});

test('withAskedLook: the locked home page may ask for a language and light / dark; anything else is ignored', () => {
  const saved = { ui: 'admin', mode: 'system', language: 'en' } as const;
  assert.deepEqual(withAskedLook(saved, '/'), saved);
  assert.deepEqual(withAskedLook(saved, '/?language=vi&mode=dark'), { ui: 'admin', mode: 'dark', language: 'vi' });
  assert.deepEqual(withAskedLook(saved, '/?language=fr&mode=blue&ui=sky'), saved);
});
