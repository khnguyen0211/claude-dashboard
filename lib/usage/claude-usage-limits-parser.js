// Parses the text printed by Claude Code's `/usage` into structured limits. Pure, no I/O.
// Only reshapes what Claude reports (percent used + reset time); nothing is estimated.
// Example input lines:
//   Current session: 6% used · resets Oct 6, 1:29pm (Asia/Ho_Chi_Minh)
//   Current week (all models): 94% used · resets Oct 7, 8:59am (Asia/Ho_Chi_Minh)
// Unknown lines are ignored; the raw text is always returned so the UI can fall back to it.

const LIMIT_RE = /^([A-Z][^:]{2,80}?)\s*:\s*(\d+(?:\.\d+)?)%\s*used(?:\s*·\s*resets\s+(.+?))?\s*$/;
const RESET_RE = /^(?:([A-Z][a-z]{2})\w*\.? (\d{1,2}),?\s+)?(\d{1,2})(?::(\d{2}))?\s*([ap]m)\s*(?:\(([^)]+)\))?$/i;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAY = 86_400_000;

/** Offset (ms) of an IANA time zone at a UTC instant, via Intl (no library needed). */
function tzOffsetMs(utcMs, timeZone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(new Date(utcMs)).map((p) => [p.type, Number(p.value)]));
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - utcMs;
}

/** Wall-clock time in `timeZone` -> UTC ms (second pass handles DST edges). */
function zonedToUtc(y, mo, d, h, mi, timeZone) {
  const wall = Date.UTC(y, mo, d, h, mi);
  if (!timeZone) return new Date(y, mo, d, h, mi).getTime(); // no zone given: server local time
  let utc = wall - tzOffsetMs(wall, timeZone);
  utc = wall - tzOffsetMs(utc, timeZone);
  return utc;
}

/**
 * "Oct 6, 1:29pm (Asia/Ho_Chi_Minh)" -> ISO string. `/usage` prints no year (and maybe no date),
 * so pick the candidate closest to `now` — resets are always near the present.
 */
export function parseResetTime(text, now = Date.now()) {
  const m = RESET_RE.exec(String(text).trim());
  if (!m) return null;
  const [, mon, day, hh, mm = '0', ampm, zone] = m;
  let timeZone = zone;
  try { if (zone) new Intl.DateTimeFormat('en-US', { timeZone: zone }); } catch { timeZone = undefined; }
  const hour = (Number(hh) % 12) + (ampm.toLowerCase() === 'pm' ? 12 : 0);
  const candidates = [];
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
  const best = candidates.sort((a, b) => Math.abs(a - now) - Math.abs(b - now))[0];
  return new Date(best).toISOString();
}

/** "Current session" -> session, "Current week (all models)" -> week + scope "all models". */
function classify(label) {
  const scope = label.match(/\(([^)]+)\)/)?.[1] || null;
  if (/session/i.test(label)) return { kind: 'session', scope };
  if (/week/i.test(label)) return { kind: 'week', scope };
  return { kind: 'other', scope };
}

/** `/usage` text -> { limits: [{ label, kind, scope, percent, resetsText, resetsAt }], note } */
export function parseUsageLimits(text, now = Date.now()) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim());
  const limits = [];
  for (const line of lines) {
    const m = LIMIT_RE.exec(line);
    if (!m) continue;
    const [, label, percent, resetsText = null] = m;
    limits.push({
      label,
      ...classify(label),
      percent: Number(percent),
      resetsText,
      resetsAt: resetsText ? parseResetTime(resetsText, now) : null,
    });
  }
  return { limits, note: lines.find((l) => l) || '' };
}
