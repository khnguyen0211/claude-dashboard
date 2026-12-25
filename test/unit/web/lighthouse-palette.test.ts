// Plan 12 row 6: the colours of the sky and the sea follow the hour, round midnight without a jump; the dark theme is dark all day.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linear, skyAt } from '../../../web/admin/scene/lighthouse-palette.ts';

const luminance = (hex: string): number => {
  const [r = 0, g = 0, b = 0] = linear(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const HOURS = Array.from({ length: 24 * 12 }, (_, i) => i / 12);

test('a row of the table is its own colour; between two rows the colours are mixed', () => {
  assert.equal(skyAt('light', 10).top, '#4fadd0');
  assert.equal(skyAt('dark', 0).night, 1);
  const between = skyAt('light', 12.5); // half way between 10 h and 15 h
  assert.ok(Math.abs(between.sun - (skyAt('light', 10).sun + skyAt('light', 15).sun) / 2) < 1e-9);
});

test('the day goes round: no jump at midnight, nor anywhere else, and every colour is a colour', () => {
  for (const theme of ['light', 'dark'] as const) {
    HOURS.forEach((h) => {
      const now = skyAt(theme, h);
      const next = skyAt(theme, (h + 1 / 12) % 24);
      for (const key of ['top', 'low', 'glow', 'sea'] as const) {
        assert.match(now[key], /^#[0-9a-f]{6}$/, `${theme} ${h} ${key}`);
        assert.ok(Math.abs(luminance(now[key]) - luminance(next[key])) < 0.05, `${theme} ${h} ${key}: a jump`);
      }
      assert.ok(now.night >= 0 && now.night <= 1);
    });
  }
});

test('the dark theme is dark at every hour (white text on its sky); the light one is bright by day', () => {
  for (const h of HOURS) assert.ok(luminance(skyAt('dark', h).top) < 0.06, `dark at ${h}`);
  for (const h of [8, 10, 12, 15]) assert.ok(luminance(skyAt('light', h).top) > 0.25, `light at ${h}`);
});
