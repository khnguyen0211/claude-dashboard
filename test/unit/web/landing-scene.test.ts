// Plan 17 rows 3-5: the landing page's pictures are the app's own sea with another camera. The changes to the app's shader still fit it,
// the tower and the island are whole in every picture that shows them whole, the moon is never cut, and the clock tells the chapter's time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fullLook } from '../../../web/admin/scene/scenery-look.ts';
import { CLOSE, NIGHT, OPENING, SEASON, clockOf } from '../../../web/landing/scene/stands.ts';
import { WATCH_SHADER, withChanges } from '../../../web/landing/scene/watch-shader.ts';
import { cameraOf, horizonOf, placeInFrame, watchUniforms, type Room } from '../../../web/landing/scene/watch-uniforms.ts';
import { midAutumn } from '../../../web/scenery/packs/mid-autumn.ts';

/** The ball on the roof and both ends of the shore, as the shader draws them. */
const TIP = [0, 6.115, 0] as const;
const SHORE = [
  [-3.9, 0, 0.7],
  [4.4, 0, 0.4],
] as const;
/** Shapes of the picture, from a phone to an ultra-wide screen, and what words, bars and cards leave free in it (web/landing/rooms.ts). */
const BESIDE: readonly Room[] = [
  { top: 0.09, bottom: 0.25, centred: false },
  { top: 0.14, bottom: 0.3, centred: false },
  { top: 0.15, bottom: 0.33, centred: false },
];
const UNDER: readonly Room[] = [
  { top: 0.44, bottom: 0.2, centred: true },
  { top: 0.36, bottom: 0.3, centred: true },
];
const STANDS = { opening: OPENING, seasons: SEASON, close: CLOSE };
const WHOLE = Object.entries(STANDS).flatMap(([name, stand]) => [
  ...[0.75, 0.95, 1.02, 1.33, 1.6, 1.78, 2.17, 2.7].flatMap((aspect) => BESIDE.map((room) => ({ name, stand, aspect, room }))),
  ...[0.3, 0.36, 0.46, 0.62, 0.8, 1.1].flatMap((aspect) => UNDER.map((room) => ({ name, stand, aspect, room }))),
]);

test('the changes fit the shader of the app, and a piece that is gone is said, not skipped', () => {
  assert.match(WATCH_SHADER, /uniform vec3 uEye/);
  assert.match(WATCH_SHADER, /vec3 ro=uEye;/);
  assert.throws(() => withChanges('void main(){}', [['vec3 ro=', 'x']]), /has changed/);
  assert.throws(() => withChanges('a a', [['a', 'b']]), /has changed/, 'twice there: which one?');
});

test('the tower and the island stand whole in the free part of every picture: no edge, bar, word or card cuts them', () => {
  assert.ok(WHOLE.length > 100);
  for (const { name, ...at } of WHOLE) {
    const where = `${name} ${at.aspect} ${JSON.stringify(at.room)}`;
    const [tower, top] = placeInFrame(at, TIP);
    assert.ok(top <= 1 - at.room.top + 0.001, `${where}: the roof is at ${(top * 100).toFixed(1)}%`);
    assert.ok(placeInFrame(at, [0, 0, 2.1])[1] >= at.room.bottom - 0.001, `${where}: the shore`);
    for (const end of SHORE) {
      const [x] = placeInFrame(at, end);
      assert.ok(x >= 0 && x <= 1, `${where}: a shore is at ${(x * 100).toFixed(1)}% of the width`);
    }
    if (!at.room.centred) assert.ok(tower > 0.62 && tower < 0.76, `${where}: beside the words, at ${(tower * 100).toFixed(1)}%`);
    assert.ok(horizonOf(at) > 0 && horizonOf(at) < 1);
  }
});

test('with room enough the stand is shown as it was drawn', () => {
  const at = { stand: OPENING, aspect: 1.6, room: { top: 0.05, bottom: 0.1, centred: false } };
  assert.deepEqual(cameraOf(at), { shift: OPENING.shift, zoom: OPENING.zoom, tilt: OPENING.tilt });
  assert.deepEqual(cameraOf({ stand: OPENING, aspect: 1.6 }), cameraOf(at));
});

test('the moon and the sun are never cut by the upper edge nor behind the bar, also the big moon of Mid-Autumn', () => {
  for (const { name, ...at } of WHOLE)
    for (const scene of [null, midAutumn.scene])
      for (const [theme, hour] of [
        ...[0, 5.7, 20, 20.4, 23].map((h) => ['dark', h] as const),
        ...[5.7, 7.6, 9.6, 12].map((h) => ['light', h] as const),
      ]) {
        const { discTop } = watchUniforms({ ...at, stand: { ...at.stand, hour }, theme, look: fullLook(scene) });
        assert.ok(
          discTop <= Math.min(0.975, 1 - at.room.top + 0.001),
          `${name} ${at.aspect} ${theme} ${hour}h: its top is at ${(discTop * 100).toFixed(1)}%`,
        );
      }
});

test('in no chapter of the night does a side of the picture cut the moon: it is whole, or not there', () => {
  for (const [i, stand] of NIGHT.entries())
    for (const aspect of [0.55, 0.7, 0.85, 0.93, 1, 1.1, 1.2, 1.35, 1.5, 1.7, 2]) {
      const { discSides } = watchUniforms({ stand, aspect, theme: 'dark', look: fullLook(null) });
      const [left, right] = discSides;
      const whole = left >= 0 && right <= 1;
      assert.ok(whole || right <= 0 || left >= 1, `chapter ${i + 1}, ${aspect}: ${left.toFixed(2)}..${right.toFixed(2)} of the width`);
    }
});

test('the chapters that show the whole tower show its roof too', () => {
  for (const i of [0, 2, 4]) {
    const stand = NIGHT[i];
    assert.ok(stand);
    const [, top] = placeInFrame({ stand, aspect: 1.2 }, TIP);
    assert.ok(top <= 0.97, `chapter ${i + 1}: the roof is at ${(top * 100).toFixed(1)}%`);
  }
});

test('the night runs forwards and its clock tells the time of each chapter, past midnight too', () => {
  assert.deepEqual(
    NIGHT.map(({ hour }) => clockOf(hour)),
    ['19:30', '21:05', '21:06', '23:30', '06:20'],
  );
  assert.ok(NIGHT.every(({ hour }, i) => i === 0 || hour > (NIGHT[i - 1]?.hour ?? 0)));
  assert.equal(clockOf(24), '00:00');
});
