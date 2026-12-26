// How the opening begins (plan 20): the reader comes to the island from the sea. It is far away and dark; on the way the light comes up, and
// the lamp is lit. Only the numbers: tested in Node. Drawn by approach-painter.ts.
export interface Approach {
  /** How much further away than its stand the camera begins. */
  readonly far: number;
  /** Until the island stands in full light. */
  readonly comeMs: number;
  /** Until the camera is at its stand, and when the lamp is lit on the way. */
  readonly travelMs: number;
  readonly lampMs: number;
}

/** The whole way, and a shorter one for who has just seen it (a reload, the other language). */
export const WAYS = {
  first: { far: 23, comeMs: 4400, travelMs: 4500, lampMs: 1000 },
  again: { far: 9, comeMs: 2500, travelMs: 2800, lampMs: 350 },
} as const satisfies Record<string, Approach>;
export type Way = keyof typeof WAYS;

/** On a narrow window the picture is as wide as the island: from further away the moon would be cut by the side. */
const NARROW_FAR = 4.5;

export const approachOf = (way: Way, narrow: boolean): Approach =>
  narrow ? { ...WAYS[way], far: Math.min(WAYS[way].far, NARROW_FAR) } : WAYS[way];

/** A distance on its way, at the pace the eye sees: a thing twice as near is twice as big, so it grows evenly from the first moment. */
export const byEye = (from: number, to: number, share: number): number => 1 / (1 / from + (1 / to - 1 / from) * share);

/** Slow start, slow end, softer than a journey of the camera. */
export const gently = (x: number): number => x * x * (3 - 2 * x);

/** The dark before the light comes up: a colour times itself and once more plain, by channel. By day it is the haze of the morning. */
export const NIGHT = { deep: [0.5, 0.55, 0.8], plain: [0.1, 0.12, 0.2] } as const;
export const HAZE = { colour: [0.95, 0.95, 0.93], share: 0.72 } as const;
