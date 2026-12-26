// Plan 20: the way to the island. On all of it the tower, the island and the moon are whole in the free part of the picture; it grows evenly to
// the eye; and what stands behind the picture until the sea is drawn has nothing in it that could be seen twice.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fullLook } from '../../../web/scene/scenery-look.ts';
import { WAYS, approachOf, byEye, gently, type Way } from '../../../web/landing/scene/approach.ts';
import { APPROACH_SHADER, SEA_SHADER } from '../../../web/landing/scene/approach-shaders.ts';
import { plainSeaRules } from '../../../web/landing/scene/plain-sea.ts';
import { BEFORE, MORNING, OPENING } from '../../../web/landing/scene/stands.ts';
import { WATCH_SHADER } from '../../../web/landing/scene/watch-shader.ts';
import { horizonOf, placeInFrame, watchUniforms, type Room } from '../../../web/landing/scene/watch-uniforms.ts';

const ALL = Object.keys(WAYS) as Way[];
/** Windows beside and under the words, from a phone to an ultra-wide screen, with what is free in them (web/landing/rooms.ts). */
const WINDOWS: readonly { readonly aspect: number; readonly room: Room }[] = [
  ...[1.02, 1.33, 1.6, 1.78, 2.17, 2.7].flatMap((aspect) =>
    [0.25, 0.33].map((bottom) => ({ aspect, room: { top: 0.14, bottom, centred: false } })),
  ),
  ...[0.3, 0.46, 0.62, 0.8].map((aspect) => ({ aspect, room: { top: 0.44, bottom: 0.2, centred: true } })),
];
const STEPS = Array.from({ length: 21 }, (_, i) => i / 20);

test('on the whole way the tower, both shores and the moon are in the picture, and the horizon does not jump', () => {
  for (const way of ALL)
    for (const { aspect, room } of WINDOWS) {
      const { far } = approachOf(way, room.centred);
      let last: number | null = null;
      for (const share of STEPS) {
        const stand = { ...OPENING, z: byEye(OPENING.z + far, OPENING.z, share), hour: OPENING.hour - BEFORE * (1 - share), open: 0 };
        const at = { stand, aspect, room };
        const where = `${way}, ${aspect}, ${Math.round(share * 100)}% of the way`;
        assert.ok(placeInFrame(at, [0, 6.115, 0])[1] <= 1 - room.top + 0.001, `${where}: the roof`);
        assert.ok(placeInFrame(at, [0, 0, 2.1])[1] >= room.bottom - 0.001, `${where}: the shore`);
        for (const end of [
          [-3.9, 0, 0.7],
          [4.4, 0, 0.4],
        ] as const) {
          const [x] = placeInFrame(at, end);
          assert.ok(x >= 0 && x <= 1, `${where}: a shore at ${x.toFixed(2)}`);
        }
        const { discTop, discSides } = watchUniforms({ ...at, theme: 'dark', look: fullLook(null) });
        assert.ok(discSides[0] >= 0 && discSides[1] <= 1, `${where}: the moon at ${discSides.map((v) => v.toFixed(2)).join('..')}`);
        assert.ok(discTop <= 1 - room.top + 0.001, `${where}: the top of the moon`);
        const horizon = horizonOf(at);
        if (last !== null) assert.ok(Math.abs(horizon - last) < 0.05, `${where}: the horizon jumps`);
        last = horizon;
      }
    }
});

test('the tower grows evenly to the eye: no step is much bigger than another', () => {
  const tall = STEPS.map((share) => 1 / byEye(OPENING.z + WAYS.first.far, OPENING.z, share));
  const grown = tall.slice(1).map((v, i) => v - (tall[i] ?? 0));
  assert.ok(Math.max(...grown) - Math.min(...grown) < 1e-9);
  assert.equal(byEye(35.5, 12.5, 0), 35.5);
  assert.equal(byEye(35.5, 12.5, 1), 12.5);
  assert.deepEqual([0, 0.5, 1].map(gently), [0, 0.5, 1]);
});

test('who has just seen it gets the short way; a narrow window begins nearer', () => {
  for (const key of ['far', 'comeMs', 'travelMs', 'lampMs'] as const) assert.ok(WAYS.again[key] < WAYS.first[key], key);
  for (const way of ALL) {
    assert.ok(approachOf(way, true).far < approachOf(way, false).far);
    assert.equal(approachOf(way, true).comeMs, WAYS[way].comeMs);
    // The lamp is lit on the way, not after it
    assert.ok(WAYS[way].lampMs < WAYS[way].travelMs / 2);
  }
});

test('the sea shader is the scene without what takes long: no island is searched for or coloured', () => {
  const main = (shader: string): string => shader.slice(shader.indexOf('void main()'));
  for (const part of ['shadeObj(', 'map(']) {
    assert.ok(main(WATCH_SHADER).includes(part), part);
    assert.ok(!main(SEA_SHADER).includes(part), part);
  }
  assert.match(SEA_SHADER, /vec2 march\([^)]*\)\{return vec2\(-1\.\);\}/);
  assert.doesNotMatch(APPROACH_SHADER, /NaN|undefined/);
});

test('behind a picture that waits: sky and water only, for light and dark, and dark before the light comes up', () => {
  const rules = plainSeaRules();
  assert.doesNotMatch(rules, /url\(|NaN|undefined/);
  assert.equal(rules.match(/:not\(\.no-webgl\)/g)?.length, 4, 'never for a page without WebGL');
  const light = (selector: string): number => {
    const rule = rules.split('\n').find((line) => line.startsWith(selector)) ?? '';
    const colours = [...rule.matchAll(/rgb\((\d+) (\d+) (\d+)\)/g)].map((m) => Number(m[1]) + Number(m[2]) + Number(m[3]));
    assert.equal(colours.length, 4, selector);
    return colours.reduce((a, b) => a + b);
  };
  const [day, night] = ['.js:not(.no-webgl)', '.js:not(.no-webgl)[data-theme="dark"]'];
  assert.ok(light(`${night} .opening`) < light(`${night} .scene`) * 0.6);
  assert.ok(light(`${day} .opening`) > light(`${day} .scene`));
  assert.ok(MORNING.opening < 12);
});
