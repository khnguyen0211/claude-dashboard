// Plan 08 row 3: the server writes the chosen UI and colour mode into <html> and keeps only the chosen UI's stylesheets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAppearance } from '../../../src/interfaces/http/appearance-html.ts';

const PAGE = [
  '<!doctype html>',
  '<html lang="vi">',
  '<head>',
  '  <link rel="icon" href="/icons/x.svg">',
  '  <link rel="stylesheet" href="/theme.css" data-ui="sky">',
  '  <link rel="stylesheet" href="/console/console-tokens.css" data-ui="console">',
  '</head>',
  '<body></body>',
  '</html>',
].join('\n');

test('applyAppearance: <html> carries the UI and the colour mode', () => {
  const out = applyAppearance(PAGE, { ui: 'console', mode: 'dark' });
  assert.match(out, /<html lang="vi" data-ui="console" data-mode="dark">/);
});

test('applyAppearance: only the chosen UI keeps its stylesheets; untagged links stay', () => {
  const sky = applyAppearance(PAGE, { ui: 'sky', mode: 'system' });
  assert.match(sky, /href="\/theme\.css"/);
  assert.doesNotMatch(sky, /console-tokens/);
  const console = applyAppearance(PAGE, { ui: 'console', mode: 'light' });
  assert.match(console, /console-tokens/);
  assert.doesNotMatch(console, /theme\.css/);
  for (const out of [sky, console]) assert.match(out, /icons\/x\.svg/, 'the icon link has no data-ui');
  assert.doesNotMatch(console, /\n\n/, 'a removed link leaves no blank line');
});

test('applyAppearance: applying twice replaces, never duplicates, the attributes', () => {
  const once = applyAppearance(PAGE, { ui: 'sky', mode: 'light' });
  const twice = applyAppearance(once, { ui: 'sky', mode: 'dark' });
  assert.match(twice, /<html lang="vi" data-ui="sky" data-mode="dark">/);
  assert.equal(twice.match(/data-mode=/g)?.length, 1);
});
