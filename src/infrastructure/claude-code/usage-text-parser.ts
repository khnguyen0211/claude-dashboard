// Parses the text printed by Claude Code's `/usage` into structured limits. Pure, no I/O.
// Only reshapes what Claude reports (percent used + reset time); nothing is estimated.
// Example input lines (Claude Code 2.1.341–2.1.346, 12/12/2026; 2.1.290 had no middle part):
//   Current session: 2% used · 11m of 5h · resets Dec 12, 8:40pm (Asia/Ho_Chi_Minh)
//   Current week (all models): 93% used · day 7 of 7 · resets Dec 13, 7am (Asia/Ho_Chi_Minh)
// After the percent come "·"-separated parts: how far the window is, when it resets; unknown ones are skipped.
// Unknown lines are ignored; the raw text is always returned so the UI can fall back to it.

const LIMIT_RE = /^([A-Z][^:]{2,80}?)\s*:\s*(\d+(?:\.\d+)?)%\s*used(?:\s*·\s*(.+?))?\s*$/;
const RESETS_PART_RE = /^resets\s+(.+)$/;
const TIME_PART_RE = /^(?:(\d+)h)?\s*(?:(\d+)m)?\s+of\s+(\d+)h$/;
const DAY_PART_RE = /^day (\d+) of (\d+)$/;
const RESET_RE = /^(?:([A-Z][a-z]{2})\w*\.? (\d{1,2}),?\s+)?(\d{1,2})(?::(\d{2}))?\s*([ap]m)\s*(?:\(([^)]+)\))?$/i;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAY = 86_400_000;

import type { UsageLimit, UsageLimitKind, WindowProgress } from '../../application/ports/usage-sources.ts';

export type { UsageLimit, UsageLimitKind };

export interface ParsedUsageText {
  readonly limits: UsageLimit[];
  /** First non-empty line (shown when nothing could be parsed). */
  readonly note: string;
}

/** Offset (ms) of an IANA time zone at a UTC instant, via Intl (no library needed). */
function tzOffsetMs(utcMs: number, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
      .formatToParts(new Date(utcMs))
      .map((p) => [p.type, Number(p.value)]),
  ) as Record<string, number>;
  return Date.UTC(parts.year ?? 0, (parts.month ?? 1) - 1, parts.day, parts.hour, parts.minute, parts.second) - utcMs;
}

/** Wall-clock time in `timeZone` -> UTC ms (second pass handles DST edges). */
function zonedToUtc(y: number, mo: number, d: number, h: number, mi: number, timeZone: string | undefined): number {
  if (!timeZone) return new Date(y, mo, d, h, mi).getTime(); // no zone given: server local time
  const wall = Date.UTC(y, mo, d, h, mi);
  const first = wall - tzOffsetMs(wall, timeZone);
  return wall - tzOffsetMs(first, timeZone);
}

function isValidTimeZone(zone: string | undefined): zone is string {
  if (!zone) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/**
 * "Oct 6, 1:29pm (Asia/Ho_Chi_Minh)" -> ISO string. `/usage` prints no year (and maybe no date),
 * so pick the candidate closest to `now`: resets are always near the present.
 */
export function parseResetTime(text: string, now = Date.now()): string | null {
  const m = RESET_RE.exec(String(text).trim());
  if (!m) return null;
  const [, mon, day, hh = '0', mm = '0', ampm = 'am', zone] = m;
  const timeZone = isValidTimeZone(zone) ? zone : undefined;
  const hour = (Number(hh) % 12) + (ampm.toLowerCase() === 'pm' ? 12 : 0);
  const candidates: number[] = [];
  if (mon) {
    const month = MONTHS.indexOf(mon.toLowerCase());
    if (month < 0) return null;
    const year = new Date(now).getUTCFullYear();
    for (const y of [year - 1, year, year + 1]) candidates.push(zonedToUtc(y, month, Number(day), hour, Number(mm), timeZone));
  } else {
    for (const offset of [-1, 0, 1]) {
      const d = new Date(now + offset * DAY);
      candidates.push(zonedToUtc(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hour, Number(mm), timeZone));
    }
  }
  const best = candidates.sort((a, b) => Math.abs(a - now) - Math.abs(b - now))[0] as number;
  return new Date(best).toISOString();
}

/** "11m of 5h" -> 11 of 300 minutes, "day 7 of 7" -> day 7 of 7; null for any other part. */
function parseProgress(part: string): WindowProgress | null {
  const day = DAY_PART_RE.exec(part);
  if (day) return { unit: 'day', elapsed: Number(day[1]), total: Number(day[2]) };
  const time = TIME_PART_RE.exec(part);
  if (!time || (time[1] === undefined && time[2] === undefined)) return null;
  return { unit: 'minute', elapsed: Number(time[1] ?? 0) * 60 + Number(time[2] ?? 0), total: Number(time[3]) * 60 };
}

/** The parts after the percent: "11m of 5h · resets Dec 12, 8:40pm (…)". */
function parseDetails(details: string): { resetsText: string | null; progress: WindowProgress | null } {
  const parts = details.split('·').map((p) => p.trim());
  return {
    resetsText: parts.map((p) => RESETS_PART_RE.exec(p)?.[1]).find(Boolean) ?? null,
    progress: parts.map(parseProgress).find(Boolean) ?? null,
  };
}

/** "Current session" -> session, "Current week (all models)" -> week + scope "all models". */
function classify(label: string): { kind: UsageLimitKind; scope: string | null } {
  const scope = /\(([^)]+)\)/.exec(label)?.[1] ?? null;
  if (/session/i.test(label)) return { kind: 'session', scope };
  if (/week/i.test(label)) return { kind: 'week', scope };
  return { kind: 'other', scope };
}

export function parseUsageLimits(text: string | null | undefined, now = Date.now()): ParsedUsageText {
  const lines = String(text ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim());
  const limits: UsageLimit[] = [];
  for (const line of lines) {
    const m = LIMIT_RE.exec(line);
    if (!m) continue;
    const [, label = '', percent = '0', details = ''] = m;
    const { resetsText, progress } = parseDetails(details);
    limits.push({
      label,
      ...classify(label),
      percent: Number(percent),
      resetsText,
      resetsAt: resetsText ? parseResetTime(resetsText, now) : null,
      ...(progress ? { progress } : {}),
    });
  }
  return { limits, note: lines.find((l) => l) ?? '' };
}
