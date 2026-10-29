// Plan 08 row 5: how a colour mode becomes the light / dark the CSS reads, and the pickers' tables.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COLOR_MODES, UI_THEMES, isColorMode, isUiTheme, themeFor, uiName } from '../../../web/shared/appearance-modes.ts';

test('themeFor: "Theo máy" follows Windows, Sáng / Tối force it', () => {
  assert.equal(themeFor('system', true), 'dark');
  assert.equal(themeFor('system', false), 'light');
  assert.equal(themeFor('light', true), 'light');
  assert.equal(themeFor('dark', false), 'dark');
});

test('themeFor: no mode (page served without the server, old page) follows Windows', () => {
  assert.equal(themeFor(undefined, true), 'dark');
  assert.equal(themeFor('bogus', false), 'light');
});

test('pickers list both UIs and the three modes, in order, with their Vietnamese names', () => {
  assert.deepEqual(
    UI_THEMES.map((t) => [t.value, t.name]),
    [
      ['sky', 'Bầu trời'],
      ['console', 'Bàn điều khiển'],
    ],
  );
  assert.deepEqual(
    COLOR_MODES.map((m) => m.name),
    ['Theo máy', 'Sáng', 'Tối'],
  );
  assert.ok(isUiTheme('console') && !isUiTheme('neon'));
  assert.ok(isColorMode('system') && !isColorMode('auto'));
  assert.equal(uiName('console'), 'Bàn điều khiển');
});
