// Plan 13 rows 1-3, 9: which scenery is on, that every pack keeps the contract of web/scenery/scenery.ts, and what a look does to the
// picture. The tests go over the registry: a new pack is checked without a line here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertSettingValue } from '../../../src/domain/settings/app-settings.ts';
import { brightness, skyAt } from '../../../web/admin/scene/lighthouse-palette.ts';
import { fullLook, lookUniforms, mixLooks, scenerySky } from '../../../web/admin/scene/scenery-look.ts';
import { betweenDays, inLunarMonth } from '../../../web/scenery/dates.ts';
import { AUTO, FESTIVALS, OFF, SEASONS, isSceneryChoice, sceneryOf } from '../../../web/scenery/registry.ts';
import type { Scenery } from '../../../web/scenery/scenery.ts';
import { howMany } from '../../../web/scenery/weather/falling.ts';

const ALL = [...SEASONS, ...FESTIVALS];
const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
const auto = (date: Date) => sceneryOf(AUTO, date)?.id;

test('auto: the season of the month, a festival on its days', () => {
  assert.deepEqual([day(2026, 2, 5), day(2026, 3, 1), day(2026, 6, 1), day(2026, 9, 1), day(2026, 12, 1)].map(auto), [
    'winter',
    'spring',
    'summer',
    'autumn',
    'winter',
  ]);
  assert.deepEqual([day(2026, 12, 9), day(2026, 12, 10), day(2027, 1, 6), day(2027, 1, 7)].map(auto), [
    'winter',
    'christmas',
    'christmas',
    'winter',
  ]);
  // the 15th of the 8th lunar month: 25/09/2026, 15/09/2027
  assert.deepEqual([day(2026, 9, 19), day(2026, 9, 25), day(2026, 9, 27), day(2027, 9, 15)].map(auto), [
    'autumn',
    'mid-autumn',
    'autumn',
    'mid-autumn',
  ]);
});

test('Tet by the lunar calendar, over Valentine when they share a day; Halloween', () => {
  // the first day of the lunar year: 17/02/2026, 06/02/2027, 13/02/2029
  assert.deepEqual([day(2026, 2, 14), day(2026, 2, 17), day(2026, 2, 21), day(2026, 2, 22)].map(auto), [
    'valentine',
    'tet',
    'tet',
    'winter',
  ]);
  assert.deepEqual([day(2027, 2, 1), day(2027, 2, 6), day(2027, 2, 14), day(2027, 2, 15)].map(auto), [
    'winter',
    'tet',
    'valentine',
    'winter',
  ]);
  assert.equal(auto(day(2029, 2, 14)), 'tet');
  assert.deepEqual([day(2026, 10, 24), day(2026, 10, 31), day(2026, 11, 1)].map(auto), ['autumn', 'halloween', 'autumn']);
});

test('a choice wins over the date; "off" = none; one that no longer exists = auto', () => {
  const christmas = day(2026, 12, 25);
  assert.equal(sceneryOf('summer', christmas)?.id, 'summer');
  assert.equal(sceneryOf(OFF, christmas), null);
  assert.equal(sceneryOf('monsoon', christmas)?.id, 'christmas');
  assert.ok(!isSceneryChoice('monsoon'));
});

test('dates: over New Year, and a leap lunar month is not the month itself', () => {
  assert.deepEqual([day(2026, 12, 31), day(2027, 1, 1), day(2026, 6, 1)].map(betweenDays('12-30', '01-02')), [true, true, false]);
  const inSixth = inLunarMonth(6, 1, 30); // 2025 had the sixth lunar month twice: 25/06 and 25/07
  assert.deepEqual([day(2025, 7, 1), day(2025, 8, 1)].map(inSixth), [true, false]);
});

test('every day of the next years has a scenery', () => {
  for (let d = day(2026, 1, 1); d.getFullYear() < 2030; d.setDate(d.getDate() + 1)) assert.ok(sceneryOf(AUTO, d), d.toDateString());
});

test('adding a scenery = one more object: it is chosen, saved and shown without another change', () => {
  const [base] = SEASONS as [Scenery];
  const harvest: Scenery = { ...base, id: 'harvest', when: betweenDays('07-01', '07-03') };
  const more = [harvest, ...ALL];
  assert.equal(sceneryOf(AUTO, day(2026, 7, 2), more)?.id, 'harvest');
  assert.ok(isSceneryChoice('harvest', more));
  assert.doesNotThrow(() => assertSettingValue('scenery', 'harvest'));
});

test('every pack: its own id the server accepts, a sign, real colours, numbers that make sense, never too many pieces', () => {
  assert.equal(new Set(ALL.map((s) => s.id)).size, ALL.length);
  const colour = /^#[0-9a-f]{6}$/;
  for (const { id, name, sign, scene, air } of ALL) {
    assert.doesNotThrow(() => assertSettingValue('scenery', id), id);
    assert.ok(name && id !== AUTO && id !== OFF);
    assert.match(sign, /^M[\d\s.,a-zA-Z-]+$/, id);
    for (const c of [scene.leaf, scene.leaf2, scene.grass, ...Object.values(scene.air), ...(scene.lights ?? [])])
      assert.match(c, colour, id);
    for (const share of [scene.flowers, scene.snow, scene.amount, scene.line]) assert.ok(share >= 0 && share <= 1, id);
    for (const a of [air.light, air.dark]) {
      assert.ok(a.colours.length && a.size[0] > 0 && a.size[0] <= a.size[1], id);
      assert.ok(howMany(a, 390, 844) < 40, `${id} on a phone`);
      assert.ok(howMany(a, 3840, 2160) <= 170, `${id} on a large screen`);
    }
  }
});

test('the dark theme stays dark in every scenery, at every hour (white text on its sky)', () => {
  for (const { id, scene } of ALL)
    for (let h = 0; h < 24; h += 0.5) assert.ok(brightness(scenerySky(skyAt('dark', h), fullLook(scene), 'dark').top) < 0.07, `${id} ${h}`);
});

test('no scenery: the island as it was, no tree, the sky untouched', () => {
  assert.equal(lookUniforms(fullLook(null), 1)['uTree'], 0);
  assert.deepEqual(scenerySky(skyAt('light', 10), fullLook(null), 'light'), skyAt('light', 10));
});

test('one look turns into the other: in between at half way, exactly the new one at the end', () => {
  const [a, b] = [
    fullLook(ALL.find((s) => s.id === 'autumn')?.scene ?? null),
    fullLook(ALL.find((s) => s.id === 'christmas')?.scene ?? null),
  ];
  const half = mixLooks(a, b, 0.5);
  assert.equal(half.snow, 0.5);
  assert.deepEqual(half.lights, b.lights, 'the bulbs grow brighter in their own colours');
  assert.equal(half.lit, 0.5);
  assert.deepEqual(mixLooks(a, b, 1), b);
});
