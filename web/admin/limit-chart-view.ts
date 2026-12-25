// The limit chart of an account (plan 11): Claude's `/usage` figures at the moments they were read. Between two readings
// of the SAME window (session / week) the last figure is held as a step; where the window was reset meanwhile the line
// breaks: nothing is drawn that was not read (AGENTS.md rule 2). Coordinates: x 0..1000, y 0..100 (0 = 100% used).
// Pure: no DOM, no Lit, unit-tested in Node (test/unit/web/admin-limit-chart.test.ts).
import { tr } from '../shared/i18n.ts';
import type { LimitsReading, UsageLimit } from '../shared/api-types.ts';

export type ChartRange = 'day' | 'week';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const RANGE: { readonly [R in ChartRange]: { readonly ms: number; readonly kind: UsageLimit['kind'] } } = {
  day: { ms: DAY_MS, kind: 'session' },
  week: { ms: 7 * DAY_MS, kind: 'week' },
};

export interface ChartPoint {
  readonly at: number;
  readonly percent: number;
}
interface Reading extends ChartPoint {
  readonly resetsAt: number | null;
}
export interface LimitChart {
  readonly from: number;
  readonly to: number;
  /** One step line per window. */
  readonly lines: readonly string[];
  readonly dots: readonly (ChartPoint & { readonly x: number; readonly y: number })[];
}

/** The first limit of the range's kind in each reading (the one the bars show). */
function readingsOf(history: readonly LimitsReading[], range: ChartRange): Reading[] {
  return history.flatMap((r) => {
    const l = r.limits.find((x) => x.kind === RANGE[range].kind);
    return l ? [{ at: Date.parse(r.fetchedAt), percent: l.percent, resetsAt: l.resetsAt ? Date.parse(l.resetsAt) : null }] : [];
  });
}

/** Read in the same window: its reset had not passed, and usage never goes down inside a window. */
const sameWindow = (a: Reading, b: Reading): boolean => (a.resetsAt === null || b.at < a.resetsAt) && b.percent >= a.percent;

export function limitChart(history: readonly LimitsReading[], range: ChartRange, now = Date.now()): LimitChart {
  const from = now - RANGE[range].ms;
  const x = (t: number) => Math.round(((t - from) / (now - from)) * 10_000) / 10;
  const y = (p: number) => 100 - Math.max(0, Math.min(100, p));
  const readings = readingsOf(history, range).filter((r) => r.at >= from && r.at <= now);
  const lines: string[] = [];
  let line = '';
  readings.forEach((r, i) => {
    const next = readings[i + 1];
    line = line ? `${line}H${x(r.at)}V${y(r.percent)}` : `M${x(r.at)} ${y(r.percent)}`;
    if (next && sameWindow(r, next)) return;
    // The last reading of a window is held until its reset (or until now): usage does not go down before that
    if (r.resetsAt !== null) line += `H${x(Math.min(r.resetsAt, next?.at ?? now, now))}`;
    lines.push(line);
    line = '';
  });
  return { from, to: now, lines, dots: readings.map((r) => ({ at: r.at, percent: r.percent, x: x(r.at), y: y(r.percent) })) };
}

/** The reading closest to a place on the chart (0..1), for the pointer. */
export function nearestDot(chart: LimitChart, fraction: number): LimitChart['dots'][number] | null {
  const x = fraction * 1000;
  return chart.dots.reduce<LimitChart['dots'][number] | null>(
    (best, d) => (!best || Math.abs(d.x - x) < Math.abs(best.x - x) ? d : best),
    null,
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
const WEEKDAYS = tr('Sun Mon Tue Wed Thu Fri Sat', 'CN T2 T3 T4 T5 T6 T7').split(' ');

/** Labels under the axis: every 4 hours of a day ("08:00"), every day of a week ("T3 23"). */
export function chartTicks(
  { from, to }: Pick<LimitChart, 'from' | 'to'>,
  range: ChartRange,
): { readonly x: number; readonly label: string }[] {
  const ticks: { x: number; label: string }[] = [];
  const d = new Date(from);
  d.setMinutes(0, 0, 0);
  if (range === 'week') d.setHours(0);
  else d.setHours(Math.ceil(d.getHours() / 4) * 4);
  for (; d.getTime() < to; range === 'week' ? d.setDate(d.getDate() + 1) : d.setHours(d.getHours() + 4)) {
    const x = ((d.getTime() - from) / (to - from)) * 1000;
    if (x > 25 && x < 975)
      ticks.push({ x, label: range === 'week' ? `${WEEKDAYS[d.getDay()]} ${d.getDate()}` : `${pad(d.getHours())}:00` });
  }
  return ticks;
}
