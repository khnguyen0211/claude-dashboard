// Plan 13 row 4: the snow on a ledge grows to a limit, is round at its ends, takes a flake, and is swept off by the pointer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEP, SnowPile, shoulder } from '../../../web/scenery/weather/snow-pile.ts';

const top = (p: SnowPile) => Math.max(...p.heights);
function pile(width = 300, most = 20): SnowPile {
  const p = new SnowPile(3);
  p.fit(width, most);
  return p;
}

test('some snow lies there at once, it grows slowly and never over the limit', () => {
  const p = pile();
  const first = top(p);
  assert.ok(first > 4 && first < 12, `first ${first}`);
  for (let i = 0; i < 600; i++) p.grow(1);
  assert.ok(top(p) > first * 1.7 && top(p) <= 20.5, `after ten minutes ${top(p)}`);
  for (let i = 0; i < 500; i++) p.land(150, 5);
  assert.ok(top(p) <= 20 * 1.15, 'a long snowfall at one place does not make a tower');
});

test('its ends are round: nothing hangs over the corners', () => {
  assert.deepEqual([shoulder(0, 300), shoulder(300, 300), shoulder(150, 300)], [0, 0, 1]);
  const p = pile();
  assert.deepEqual([p.heights[0], p.heights.at(-1)], [0, 0]);
});

test('the pointer sweeps what is under it, not the rest', () => {
  const p = pile();
  const [here, far] = [p.at(150), p.at(40)];
  assert.ok(p.brush(150, 24) > here);
  assert.ok(p.at(150) < here * 0.4);
  assert.equal(p.at(40), far);
});

test('another width keeps the snow; less room above makes it lower at once', () => {
  const p = pile();
  for (let i = 0; i < 100; i++) p.grow(1);
  p.fit(420, 20);
  assert.equal(p.heights.length, 420 / STEP + 1);
  assert.ok(top(p) > 8);
  p.fit(420, 5);
  assert.ok(top(p) <= 5);
});
