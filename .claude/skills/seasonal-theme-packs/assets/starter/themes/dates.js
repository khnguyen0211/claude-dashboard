// When a scenery is on by itself: by month, between two days of the year, or by the lunar calendar (the browser's own, no table here).
// Pure.

/** 1 = January. */
export const inMonths =
  (...months) =>
  (date) =>
    months.includes(date.getMonth() + 1);

/** Both days included, "MM-DD"; it may go over New Year. */
export function betweenDays(from, to) {
  return (date) => {
    const day = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return from <= to ? day >= from && day <= to : day >= from || day <= to;
  };
}

export const either =
  (...times) =>
  (date) =>
    times.some((on) => on(date));

const LUNAR = new Intl.DateTimeFormat('en-u-ca-chinese', { month: 'numeric', day: 'numeric' });

/** Days `from`..`to` of a lunar month. (The Vietnamese calendar is the same but for a day in rare years.) */
export function inLunarMonth(month, from, to) {
  return (date) => {
    const parts = LUNAR.formatToParts(date);
    const read = (type) => parts.find((p) => p.type === type)?.value;
    const day = Number(read('day'));
    return read('month') === String(month) && day >= from && day <= to; // a leap month reads "8bis": not this one
  };
}
