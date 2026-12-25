// What falls: every piece has its own distance (far = small and slow), sways, and ends on the sea at the place that suits its distance,
// or on a ledge of the page when it comes down in front of one (plan 13). No drawing here.
import type { Air } from '../scenery.ts';

export interface Piece {
  x: number;
  y: number;
  /** 0 far .. 1 near. */
  readonly depth: number;
  readonly size: number;
  readonly colour: string;
  /** Own rhythm, radians. */
  phase: number;
  turn: number;
  readonly spin: number;
  /** A push that fades: thrown up by the pointer, or by a gull leaving. */
  pushX: number;
  pushY: number;
  /** 0..1; the end of its way fades out. */
  alpha: number;
}

export interface Sky {
  readonly width: number;
  readonly height: number;
  /** Where the sea begins, px. */
  readonly horizon: number;
}

const FADE = 26;
export const between = ([from, to]: readonly [number, number], share: number): number => from + (to - from) * share;

export const howMany = ({ each, most }: Air, width: number, height: number): number => Math.min(most, Math.round((width * height) / each));

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)] as T;

export function newPiece(air: Air, sky: Sky, anywhere: boolean): Piece {
  const depth = Math.pow(Math.random(), 1.4);
  const floats = air.fall[0] < 0;
  const reach = Math.abs(air.wind) * 6; // it comes in from upwind too, so that side is never empty
  return {
    x: Math.random() * (sky.width + reach),
    y: floats
      ? sky.horizon * 0.55 + Math.random() * sky.height * 0.5
      : anywhere
        ? Math.random() * landing(depth, sky)
        : -20 - Math.random() * 60,
    depth,
    size: between(air.size, depth),
    colour: pick(air.colours),
    phase: Math.random() * Math.PI * 2,
    turn: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 2.4,
    pushX: 0,
    pushY: 0,
    alpha: anywhere ? 1 : 0,
  };
}

/** How far down a piece goes: far ones touch the water near the horizon, near ones pass the bottom of the page. */
export const landing = (depth: number, { height, horizon }: Sky): number =>
  horizon + 14 + (height * 1.08 - horizon) * Math.pow(depth, 0.75);

/** One step; false = it is gone. `gust` = the wind now, about 0..1. */
export function step(p: Piece, air: Air, sky: Sky, seconds: number, gust: number): boolean {
  const near = 0.45 + 0.55 * p.depth;
  p.phase += seconds * (0.7 + p.depth * 0.7);
  p.turn += seconds * p.spin * (1 + gust);
  p.x += (air.wind * (0.6 + gust) * near + Math.cos(p.phase) * between(air.sway, p.depth) * 0.6 + p.pushX) * seconds;
  p.y += (between(air.fall, p.depth) * (1 - 0.25 * gust) + Math.sin(p.phase * 1.7) * 4 + p.pushY) * seconds;
  const calm = Math.exp(-seconds * 2.2);
  p.pushX *= calm;
  p.pushY *= calm;
  const left = landing(p.depth, sky) - p.y;
  const edge = air.fall[0] < 0 ? Math.min(p.y - sky.horizon * 0.35, sky.height - p.y, p.x + 20) : left;
  p.alpha += (Math.min(1, Math.max(0, edge / FADE)) - p.alpha) * Math.min(1, seconds * 6);
  return edge > 0 && p.x > -40 && p.x < sky.width + Math.abs(air.wind) * 6 + 60;
}
