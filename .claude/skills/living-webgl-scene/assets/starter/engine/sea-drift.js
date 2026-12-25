// How the water moves: each layer of ripples drifts at a steady speed along a very wide circle, so its place never grows
// without end (the shader's noise needs small numbers), and the two layers cross each other: ripples rise and fade
// instead of a texture sliding by. Pure.

const RADIUS = 60;

function along(seconds, speed, heading) {
  const turn = (seconds * speed) / RADIUS;
  const at = (angle) => [Math.sin(angle), -Math.cos(angle)];
  const [from, to] = [at(heading), at(heading + turn)];
  return [(to[0] - from[0]) * RADIUS, (to[1] - from[1]) * RADIUS];
}

/** Where the two layers are after `seconds` of movement; both at 0 at the start. */
export const seaDrift = (seconds) => ({
  uWindA: along(seconds, 0.2, -1.1), // broad ripples, towards the shore
  uWindB: along(-seconds, 0.34, 0.5), // fine ones, across them
});
