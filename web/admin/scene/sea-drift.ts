// How the water moves (plan 12): each layer of ripples drifts at a steady speed along a very wide circle, so its place never grows
// without end (the shader's noise needs small numbers), and the two layers cross each other: ripples rise and fade
// instead of a texture sliding by. Pure: test/unit/web/sea-drift.test.ts.
export interface SeaDrift {
  readonly uWindA: readonly [number, number];
  readonly uWindB: readonly [number, number];
}

const RADIUS = 60;

function along(seconds: number, speed: number, heading: number): readonly [number, number] {
  const turn = (seconds * speed) / RADIUS;
  const at = (angle: number) => [Math.sin(angle), -Math.cos(angle)] as const;
  const [from, to] = [at(heading), at(heading + turn)];
  return [(to[0] - from[0]) * RADIUS, (to[1] - from[1]) * RADIUS];
}

/** Where the two layers are after `seconds` of movement; both at 0 at the start. */
export const seaDrift = (seconds: number): SeaDrift => ({
  uWindA: along(seconds, 0.2, -1.1), // broad ripples, towards the shore
  uWindB: along(-seconds, 0.34, 0.5), // fine ones, across them
});
