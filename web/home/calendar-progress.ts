// Calendar maths of the home page clock: ISO week, day and year progress. Pure, unit-tested in Node.

const DAY_MS = 86_400_000;

/** ISO-8601 week number. */
export function isoWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / DAY_MS + 1) / 7);
}

/** Fraction of the current day / year elapsed (0..1). */
export function progressOf(now: Date): { day: number; year: number; dayOfYear: number; daysInYear: number } {
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYear = new Date(now.getFullYear(), 0, 1).getTime();
  const startOfNextYear = new Date(now.getFullYear() + 1, 0, 1).getTime();
  return {
    day: (now.getTime() - startOfDay) / DAY_MS,
    year: (now.getTime() - startOfYear) / (startOfNextYear - startOfYear),
    dayOfYear: Math.floor((startOfDay - startOfYear) / DAY_MS) + 1,
    daysInYear: Math.round((startOfNextYear - startOfYear) / DAY_MS),
  };
}
