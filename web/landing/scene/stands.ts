// Where the camera stands in each part of the landing page (plan 17), and at what hour. Pure: tested in Node.
import { twoDigits } from '../../shared/date-parts.ts';

/** Everything that can move in a frame. A frame sends these numbers to another stand once, then rests. */
export interface Stand {
  /** The eye. The tower stands at 0, 0; z runs towards the reader. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Turned to the side, radians. */
  readonly pan: number;
  /** Where the tower is in the picture, how much is seen, and how high the horizon lies. */
  readonly shift: number;
  readonly zoom: number;
  readonly tilt: number;
  /** 0..24, and on: 30.5 is half past six the next morning, so that the hour never runs backwards. */
  readonly hour: number;
  /** How far the lamp is lit, 0..1. */
  readonly open: number;
  /** Turns of the beam. */
  readonly turn: number;
  /** From the look of the season before to the one now, 0..1. */
  readonly wear: number;
}

/** Where the beam comes to rest: on the side without words. */
export const REST = 0.3;

const FRONT = { x: 0, y: 1.75, z: 12.5, pan: 0, open: 1, turn: REST, wear: 1 };

export const OPENING: Stand = { ...FRONT, shift: 0.33, zoom: 1.6, tilt: 0.02, hour: 20 };
export const SEASON: Stand = { ...FRONT, shift: 0.34, zoom: 1.5, tilt: 0.02, hour: 20.4 };
export const CLOSE: Stand = { ...FRONT, x: -3.4, y: 2.2, z: 14.8, pan: -0.2, shift: 0.32, zoom: 1.35, tilt: -0.02, hour: 5.7 };

/** The light theme shows the morning of the same places. */
export const MORNING = { opening: 7.6, season: 9.6 };
/** The opening begins this many hours earlier. */
export const BEFORE = 0.5;

/** One place for each chapter of the night; the hour runs on from one to the next. */
export const NIGHT: readonly Stand[] = [
  { ...FRONT, y: 1.9, z: 12.6, shift: 0.16, zoom: 1.42, tilt: -0.05, hour: 19.5, turn: 0 },
  { ...FRONT, x: 1.5, y: 5.2, z: 5.4, pan: 0.31, shift: 0.05, zoom: 1.28, tilt: -0.24, hour: 21 + 5 / 60, turn: 1.4 },
  { ...FRONT, x: -5.6, y: 0.9, z: 10.4, pan: -0.62, shift: 0.16, zoom: 1.8, tilt: -0.04, hour: 21.1, turn: 2 },
  { ...FRONT, x: 3.7, y: 1.7, z: 5.4, pan: 0.16, shift: 0.05, zoom: 1.3, tilt: -0.24, hour: 23.5, turn: 2.55 },
  { ...FRONT, x: 1.4, y: 2.6, z: 15.5, pan: 0.06, shift: 0.1, zoom: 1.3, tilt: -0.02, hour: 30 + 20 / 60, open: 0, turn: 3 },
];

/** "19:30" */
export function clockOf(hour: number): string {
  const minutes = ((Math.round(hour * 60) % 1440) + 1440) % 1440;
  return `${twoDigits(Math.floor(minutes / 60))}:${twoDigits(minutes % 60)}`;
}
