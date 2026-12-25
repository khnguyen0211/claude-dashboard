// Plan 08 row 5: how a colour mode becomes the light / dark the CSS reads, and which values a page accepts from its address.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isColorMode, isLanguage, themeFor } from '../../../web/shared/appearance-modes.ts';

test('themeFor: "system" follows Windows, light / dark force it', () => {
  assert.equal(themeFor('system', true), 'dark');
  assert.equal(themeFor('system', false), 'light');
  assert.equal(themeFor('light', true), 'light');
  assert.equal(themeFor('dark', false), 'dark');
});

test('themeFor: no mode (page served without the server, old page) follows Windows', () => {
  assert.equal(themeFor(undefined, true), 'dark');
  assert.equal(themeFor('bogus', false), 'light');
});

test('only the known modes and languages are accepted', () => {
  assert.ok(isColorMode('system') && !isColorMode('auto') && !isColorMode(null));
  assert.ok(isLanguage('en') && isLanguage('vi') && !isLanguage('fr'));
});
