// Geometry of the analog limit gauge of the "Bàn điều khiển" UI (plan 08, removed mockup redesign-v3): a 240° sweep
// from -120° (0 %) to +120° (100 %), centre (100, 100) in a 200 × 158 viewBox, a tick every 10 % (long at 0 / 50 / 100),
// an amber zone from the warning threshold and a red one from the critical threshold (the same thresholds as every
// other limit view: account-format.ts limitLevel). Pure: unit-tested in Node.
import { CRITICAL_AT, WARN_AT } from '../shared/account-format.ts';

export const CENTER = 100;
const SWEEP = 240;

const clamp = (v: number) => Math.max(0, Math.min(100, v));

/** Needle angle in degrees (0 = straight up) for a percent. */
export const needleAngle = (percent: number): number => Number((-SWEEP / 2 + (SWEEP / 100) * clamp(percent)).toFixed(2));

function point(r: number, percent: number): [number, number] {
  const a = (needleAngle(percent) * Math.PI) / 180;
  return [CENTER + r * Math.sin(a), CENTER - r * Math.cos(a)];
}

const fixed = (n: number) => Number(n.toFixed(2));

/** SVG path of the arc of radius `r` between two percents. */
export function arcPath(r: number, from: number, to: number): string {
  const [x0, y0] = point(r, from).map(fixed);
  const [x1, y1] = point(r, to).map(fixed);
  const large = needleAngle(to) - needleAngle(from) > 180 ? 1 : 0;
  return `M${x0} ${y0} A${r} ${r} 0 ${large} 1 ${x1} ${y1}`;
}

export interface Tick {
  readonly major: boolean;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

/** A tick every 10 %; 0, 50 and 100 are longer. */
export const TICKS: readonly Tick[] = Array.from({ length: 11 }, (_, i) => {
  const v = i * 10;
  const major = v % 50 === 0;
  const [x1, y1] = point(major ? 79 : 83, v).map(fixed) as [number, number];
  const [x2, y2] = point(90, v).map(fixed) as [number, number];
  return { major, x1, y1, x2, y2 };
});

export const TRACK = arcPath(66, 0, 100);
export const WARN_ZONE = arcPath(75, WARN_AT, CRITICAL_AT);
export const CRITICAL_ZONE = arcPath(75, CRITICAL_AT, 100);
