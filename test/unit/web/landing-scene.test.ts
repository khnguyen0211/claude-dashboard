// Plan 17 rows 3-5: the landing page's pictures are the app's own sea with another camera. The changes to the app's shader still fit it,
// the tower and the island are whole in every picture that shows them whole, the moon is never cut, and the clock tells the chapter's time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fullLook } from '../../../web/admin/scene/scenery-look.ts';
import { CLOSE, NIGHT, OPENING, SEASON, clockOf, type Stand } from '../../../web/landing/scene/stands.ts';
import { WATCH_SHADER, withChanges } from '../../../web/landing/scene/watch-shader.ts';
import { cameraOf, horizonOf, placeInFrame, watchUniforms, type TallFit } from '../../../web/landing/scene/watch-uniforms.ts';
import { midAutumn } from '../../../web/scenery/packs/mid-autumn.ts';

/** The ball on the roof and both ends of the shore, as the shader draws them. */
const TIP = [0, 6.115, 0] as const;
const SHORE = [
  [-3.9, 0, 0.7],
  [4.4, 0, 0.4],
] as const;
/** [name, stand, tall fit, shapes of the picture from a phone to a wide screen] as the page uses them (web/landing/main.ts). */
const WHOLE: ReadonlyArray<readonly [string, Stand, TallFit, readonly number[]]> = [
  ['opening', OPENING, { shore: 0.27, roof: 0.57 }, [0.3, 0.36, 0.46, 0.62, 0.8, 1.5, 1.6, 1.78, 2.1]],
  ['seasons', SEASON, { shore: 0.24, roof: 0.57 }, [0.46, 0.56, 0.75, 1.5, 1.6, 1.78, 2.1]],
  ['close', CLOSE, { shore: 0.2, roof: 0.6 }, [0.46, 0.56, 0.75, 1.7, 2, 2.4]],
];

test('the changes fit the shader of the app, and a piece that is gone is said, not skipped', () => {
  assert.match(WATCH_SHADER, /uniform vec3 uEye/);
  assert.match(WATCH_SHADER, /vec3 ro=uEye;/);
  assert.throws(() => withChanges('void main(){}', [['vec3 ro=', 'x']]), /has changed/);
  assert.throws(() => withChanges('a a', [['a', 'b']]), /has changed/, 'twice there: which one?');
});

test('the tower and the island are whole in every picture that shows them, whatever its shape', () => {
  for (const [name, stand, tall, aspects] of WHOLE)
    for (const aspect of aspects) {
      const at = { stand, aspect, tall };
      const [, top] = placeInFrame(at, TIP);
      assert.ok(top <= 0.95, `${name} ${aspect}: the roof is at ${(top * 100).toFixed(1)}% of the height`);
      if (aspect < 0.95) assert.ok(top <= tall.roof + 0.001, `${name} ${aspect}: the roof reaches into the words`);
      for (const end of SHORE) {
        const [x, y] = placeInFrame(at, end);
        assert.ok(x >= 0 && x <= 1.005, `${name} ${aspect}: a shore is at ${(x * 100).toFixed(1)}% of the width`);
        assert.ok(y >= 0.03, `${name} ${aspect}: the shore is at ${(y * 100).toFixed(1)}% of the height`);
      }
      assert.ok(horizonOf(at) > 0.1 && horizonOf(at) < 0.9);
    }
});

test('on a tall picture the shore stands where the page leaves room for it', () => {
  const at = { stand: OPENING, aspect: 0.4, tall: { shore: 0.23, roof: 0.55 } };
  const [, y] = placeInFrame(at, [0, 0, 2.1]);
  assert.ok(Math.abs(y - 0.23) < 0.01, String(y));
  assert.deepEqual(cameraOf({ ...at, aspect: 1.6 }), { shift: OPENING.shift, zoom: OPENING.zoom, tilt: OPENING.tilt });
});

test('the moon is never cut by the upper edge, also the big one of Mid-Autumn', () => {
  for (const [name, stand, tall, aspects] of WHOLE)
    for (const aspect of aspects)
      for (const scene of [null, midAutumn.scene])
        for (const hour of [0, 5.7, 20, 20.4, 23]) {
          const { discTop } = watchUniforms({ stand: { ...stand, hour }, aspect, tall, theme: 'dark', look: fullLook(scene) });
          assert.ok(discTop <= 0.975, `${name} ${aspect} ${hour}h: its top is at ${(discTop * 100).toFixed(1)}%`);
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
