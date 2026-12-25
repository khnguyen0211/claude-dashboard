// The whole lighthouse is in the picture, in every place it is shown: from the ball on its roof (with some sky above it) to
// the shore of the island (with some water below). Seen by the owner on 26/12/2026: beside the account in use the roof was
// cut off, in every scenery. The heights are read from the shader itself, so a taller tower fails here too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIGHTHOUSE_SHADER } from '../../../web/admin/scene/lighthouse-shader.ts';
import { fullLook } from '../../../web/admin/scene/scenery-look.ts';
import { heightInFrame, sceneUniforms } from '../../../web/admin/scene/scene-uniforms.ts';
import { midAutumn } from '../../../web/scenery/packs/mid-autumn.ts';

/** The ball on the roof: its centre above the foot of the tower, its radius, and the foot of the tower. */
const ball = /length\(t-vec3\(0\.,([\d.]+),0\.\)\)-([\d.]+),3\.\)/.exec(LIGHTHOUSE_SHADER);
const foot = /vec3 t=p-vec3\(0\.,([\d.]+),0\.\)/.exec(LIGHTHOUSE_SHADER);
const TIP = Number(ball?.[1]) + Number(ball?.[2]) + Number(foot?.[1]);
/** The nearest shore: at the water, in front of the tower. */
const SHORE = { up: 0, forward: 2.1 };

const VIEWS = [
  ...[1.4, 1.9, 2.4, 2.7, 4].map((aspect) => ['band', aspect] as const),
  ...[0.46, 0.75, 1.1, 1.2, 1.6, 1.78, 2.4].map((aspect) => ['page', aspect] as const),
];

test('the roof has sky above it and the shore has water below it, whatever the shape of the picture', () => {
  assert.ok(TIP > 6 && TIP < 6.3, `read from the shader: ${TIP}`);
  for (const [view, aspect] of VIEWS)
    for (const open of [0, 0.5, 1]) {
      const at = { view, aspect, open };
      const top = heightInFrame(at, { up: TIP, forward: 0 });
      const shore = heightInFrame(at, SHORE);
      assert.ok(top <= 0.95, `${view} ${aspect} lit ${open}: the roof is at ${(top * 100).toFixed(1)}% of the height`);
      assert.ok(shore >= 0.03, `${view} ${aspect} lit ${open}: the shore is at ${(shore * 100).toFixed(1)}%`);
    }
});

test('the moon is never cut by the upper edge: at night, and at any hour in the dark theme, also the big one of Mid-Autumn', () => {
  const HOURS = Array.from({ length: 48 }, (_, i) => i / 2);
  for (const [view, aspect] of VIEWS)
    for (const scene of [null, midAutumn.scene])
      for (const [theme, hours] of [
        ['dark', HOURS],
        ['light', [21, 22, 23, 0]],
      ] as const)
        for (const hour of hours) {
          const values = { hour, open: 1, beat: 1, wear: 1 };
          const u = sceneUniforms({ view, aspect, theme, look: fullLook(scene), values }) as Record<string, number> & { uSunDir: number[] };
          const [, up = 0, away = 1] = u.uSunDir;
          const zoom = u['uZoom'] ?? 1;
          const centre = 0.5 + ((up / -away) * 1.72 - (u['uTilt'] ?? 0)) / zoom;
          const top = centre + (0.07 * (u['uDisc'] ?? 1)) / zoom;
          assert.ok(top <= 0.975, `${view} ${aspect} ${theme} ${hour}h: its top is at ${(top * 100).toFixed(1)}%`);
        }
});
