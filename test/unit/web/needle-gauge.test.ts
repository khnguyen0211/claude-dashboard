// Plan 08 row 12: the analog gauge of "Bàn điều khiển" — needle angle, ticks, warning zones at the same thresholds as
// every other limit view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CRITICAL_AT, WARN_AT, limitLevel } from '../../../web/shared/account-format.ts';
import { CRITICAL_ZONE, TICKS, WARN_ZONE, arcPath, needleAngle } from '../../../web/dashboard/needle-gauge-view.ts';

test('needle: 0 % points to -120°, 50 % straight up, 100 % to +120°; out-of-range figures stay on the dial', () => {
  assert.deepEqual([0, 50, 100].map(needleAngle), [-120, 0, 120]);
  assert.equal(needleAngle(48), -4.8);
  assert.equal(needleAngle(-5), -120);
  assert.equal(needleAngle(130), 120);
});

test('ticks: one every 10 %, long at 0 / 50 / 100', () => {
  assert.equal(TICKS.length, 11);
  assert.deepEqual(
    TICKS.flatMap((t, i) => (t.major ? [i * 10] : [])),
    [0, 50, 100],
  );
  const middle = TICKS[5];
  assert.ok(middle && middle.x1 === 100 && middle.x2 === 100 && middle.y2 < middle.y1, '50 % tick is vertical, pointing up');
});

test('zones start where the level classes do (amber 80-95, red 95-100)', () => {
  assert.deepEqual([WARN_AT, CRITICAL_AT], [80, 95]);
  assert.equal(limitLevel(WARN_AT).cls, 'lv-warn');
  assert.equal(limitLevel(CRITICAL_AT).cls, 'lv-critical');
  assert.equal(WARN_ZONE, arcPath(75, 80, 95));
  assert.equal(CRITICAL_ZONE, arcPath(75, 95, 100));
});

test('arcs: the full track uses the large-arc flag (240° > 180°), a short zone does not', () => {
  assert.match(arcPath(66, 0, 100), /^M[\d.]+ [\d.]+ A66 66 0 1 1 /);
  assert.match(arcPath(75, 80, 95), / 0 0 1 /);
});
