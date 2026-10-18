// The maths of a figure running from the last visit's value to the fresh one (web/shared/number-tween.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { easeOut, tweenedValue } from '../../../web/shared/number-tween.ts';

test('a run starts at the old figure and ends exactly on the new one (6% -> 60%)', () => {
  assert.equal(tweenedValue(6, 60, 0), 6);
  assert.equal(tweenedValue(6, 60, 1), 60);
  assert.equal(tweenedValue(6, 60, 1.7), 60); // a late frame never overshoots
  assert.equal(tweenedValue(2_200_000, 2_234_567, 1), 2_234_567); // the real figure, not a rounded one
});

test('frames in between stay between the two real figures, going one way only', () => {
  for (const [from, to] of [
    [6, 60],
    [60, 6],
  ] as const) {
    let last: number = from;
    for (let p = 0.05; p < 1; p += 0.05) {
      const v = tweenedValue(from, to, p);
      assert.ok(v >= Math.min(from, to) && v <= Math.max(from, to), `${v} outside ${from}..${to}`);
      assert.ok(from < to ? v >= last : v <= last, 'moves toward the new figure only');
      last = v;
    }
  }
});

test('fast start, gentle stop; out-of-range progress is clamped', () => {
  assert.ok(easeOut(0.5) > 0.9);
  assert.equal(easeOut(-1), 0);
  assert.equal(easeOut(2), 1);
});
