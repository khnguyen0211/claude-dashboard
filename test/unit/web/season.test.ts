// Plan 13 rows 1-3: which season is on screen, the lights at the end of the year, and what a season does to the picture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEASON_CHOICES, isFestive, isSeasonChoice, seasonOf } from '../../../web/shared/season.ts';
import { brightness, skyAt } from '../../../web/admin/scene/lighthouse-palette.ts';
import { seasonSky, seasonUniforms } from '../../../web/admin/scene/season-look.ts';
import { assertSettingValue } from '../../../src/domain/settings/app-settings.ts';
import { howMany, weatherOf } from '../../../web/home/weather/weather-kinds.ts';

const month = (m: number, day = 15) => new Date(2026, m - 1, day);

test('auto = the season of the date, by month; a choice wins; "off" = none', () => {
  const year = Array.from({ length: 12 }, (_, i) => seasonOf('auto', month(i + 1)));
  assert.deepEqual(year, [
    ...['winter', 'winter', 'spring', 'spring', 'spring', 'summer'],
    ...['summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'],
  ]);
  assert.equal(seasonOf('summer', month(12)), 'summer');
  assert.equal(seasonOf('off', month(12)), null);
});

test('the server and the page know the same choices', () => {
  for (const choice of SEASON_CHOICES) assert.doesNotThrow(() => assertSettingValue('season', choice));
  assert.throws(() => assertSettingValue('season', 'monsoon'), { code: 'SETTING_INVALID' });
  assert.ok(!isSeasonChoice('monsoon'));
});

test('coloured lights: 10 December to 6 January, and only in winter', () => {
  assert.deepEqual([month(12, 9), month(12, 10), month(1, 6), month(1, 7)].map(isFestive), [false, true, true, false]);
  assert.equal(seasonUniforms('winter', month(12, 25))['uFest'], 1);
  assert.equal(seasonUniforms('winter', month(2))['uFest'], 0);
  assert.equal(seasonUniforms('summer', month(12, 25))['uFest'], 0);
});

test('no season: the island as it was, no tree, the sky untouched', () => {
  assert.equal(seasonUniforms(null)['uTree'], 0);
  assert.deepEqual(seasonSky(skyAt('light', 10), null, 'light'), skyAt('light', 10));
});

test('the dark theme stays dark in every season, at every hour (white text on its sky)', () => {
  for (const season of ['spring', 'summer', 'autumn', 'winter'] as const)
    for (let h = 0; h < 24; h += 0.5) assert.ok(brightness(seasonSky(skyAt('dark', h), season, 'dark').top) < 0.07, `${season} ${h}`);
});

test('what falls: snow, petals, leaves; on a summer day seeds, at night fireflies; fewer on a phone, never too many', () => {
  assert.deepEqual(
    [
      weatherOf('winter', false),
      weatherOf('spring', true),
      weatherOf('autumn', false),
      weatherOf('summer', false),
      weatherOf('summer', true),
    ].map((w) => w.kind),
    ['snow', 'petal', 'leaf', 'seed', 'firefly'],
  );
  const snow = weatherOf('winter', false);
  assert.ok(howMany(snow, 390, 844) < 40);
  assert.equal(howMany(snow, 3840, 2160), snow.most);
});
