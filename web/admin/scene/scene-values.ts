// The few numbers the picture is made from, and how one glides to the next. Apart from scene-timeline.ts because it needs no
// browser: what the camera sees is tested in Node.
export interface SceneValues {
  open: number;
  beat: number;
  hour: number;
  wear: number;
}

/** Slow start, slow end. */
export const glide = (x: number): number => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
