// When a scenery is on by itself: by month, between two days of the year, or by the lunar calendar (the browser's own, no table here).
// Pure: test/unit/web/scenery.test.ts.
import { twoDigits } from '../shared/date-parts.ts';

type When = (date: Date) => boolean;

/** 1 = January. */
export const inMonths =
  (...months: readonly number[]): When =>
  (date) =>
    months.includes(date.getMonth() + 1);

/** Both days included, "MM-DD"; it may go over New Year. */
export function betweenDays(from: string, to: string): When {
  return (date) => {
    const day = `${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
    return from <= to ? day >= from && day <= to : day >= from || day <= to;
  };
}

export const either =
  (...times: readonly When[]): When =>
  (date) =>
    times.some((on) => on(date));

const LUNAR = new Intl.DateTimeFormat('en-u-ca-chinese', { month: 'numeric', day: 'numeric' });

/** Days `from`..`to` of a lunar month. (The Vietnamese calendar is the same but for a day in rare years.) */
export function inLunarMonth(month: number, from: number, to: number): When {
  return (date) => {
    const parts = LUNAR.formatToParts(date);
    const read = (type: string) => parts.find((p) => p.type === type)?.value;
    const day = Number(read('day'));
    return read('month') === String(month) && day >= from && day <= to; // a leap month reads "8bis": not this one
  };
}
