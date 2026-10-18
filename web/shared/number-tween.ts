// Where a number that runs from one real figure to the next is, `progress` (0..1) of the way.
// Pure (no DOM) so it is unit-tested in Node; the animation itself is web/shared/count-up.ts.

/** Fast start, gentle stop: close to the cubic-bezier(.2, .8, .2, 1) the gauges and meters use. */
export function easeOut(progress: number): number {
  const p = Math.min(1, Math.max(0, progress));
  return 1 - (1 - p) ** 4;
}

/** The value shown `progress` of the way from `from` to `to`; exactly `to` once the run is over. */
export function tweenedValue(from: number, to: number, progress: number): number {
  return progress >= 1 ? to : from + (to - from) * easeOut(progress);
}
