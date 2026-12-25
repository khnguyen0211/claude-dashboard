// Plan 12 row 12: the water moves at a steady speed, never jumps, and its place never grows without end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seaDrift } from '../../../web/admin/scene/sea-drift.ts';

const HOUR = 3600;
const step = (a: readonly [number, number], b: readonly [number, number]) => Math.hypot(b[0] - a[0], b[1] - a[1]);

test('at the start both layers are where the still picture has them', () => {
  assert.deepEqual(
    Object.values(seaDrift(0)).map((v) => v.map(Math.abs)),
    [
      [0, 0],
      [0, 0],
    ],
  );
});

test('a day long: the same small step every frame, and never far away', () => {
  for (const t of [0, 7, 90, HOUR, 5 * HOUR, 24 * HOUR]) {
    const [now, next] = [seaDrift(t), seaDrift(t + 1 / 30)];
    assert.ok(Math.abs(step(now.uWindA, next.uWindA) - 0.2 / 30) < 1e-4, `broad ripples at ${t}`);
    assert.ok(Math.abs(step(now.uWindB, next.uWindB) - 0.34 / 30) < 1e-4, `fine ripples at ${t}`);
    for (const place of [now.uWindA, now.uWindB]) assert.ok(Math.hypot(...place) <= 121, `bounded at ${t}`);
  }
});
