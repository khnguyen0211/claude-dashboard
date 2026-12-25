// Time facts for the homepage of every version in staging-1 (owner, 22/11/2026: date, weekday, time, part of day,
// % of day / week / month / year, ISO week, day of year). Plain calendar arithmetic, computed in ONE place so all
// versions show the same figures. The mockup clock starts at the sample data's moment (Sun 22 Nov 2026 14:28:07)
// and ticks with real seconds. Also a "fortune" line: real, attributed quotes, one per day of the year.
// Usage: const t = TimeFacts.now();  t.hh, t.mm, t.ss, t.dateLong, t.period.label, t.day.pct, t.week.iso, …
//        t.month = { name, day, days, pct, daysLeft }, t.year = { n, day, days, pct, daysLeft }, t.quarter = { q, day, days, pct,
//        daysLeft }, t.hour = { pct, gone, left }, t.weeksInYear, t.monthName, t.yearNum; TimeFacts.isoWeek(date),
//        TimeFacts.yearGrid() → { weeks: [{ iso, days: [{ state, doy, iso, label }] }], months: [{ label, col }] }
//        TimeFacts.calendar() → month grid; TimeFacts.quote() → { text, by, source }; TimeFacts.onTick(fn) every second.
(function () {
  const START = new Date(2026, 10, 22, 14, 28, 7).getTime();
  const t0 = Date.now();
  const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  // Parts of the day (local time). Keep the labels short: they sit in status lines.
  const PERIODS = [
    { id: 'night', label: 'Night', from: 0, to: 5 },
    { id: 'morning', label: 'Morning', from: 5, to: 12 },
    { id: 'afternoon', label: 'Afternoon', from: 12, to: 17 },
    { id: 'evening', label: 'Evening', from: 17, to: 22 },
    { id: 'night', label: 'Night', from: 22, to: 24 },
  ];
  const QUOTES = [
    { text: 'Simplicity is prerequisite for reliability.', by: 'Edsger W. Dijkstra', source: 'EWD498, 1975' },
    { text: 'Premature optimization is the root of all evil.', by: 'Donald Knuth', source: 'Structured Programming with go to Statements, 1974' },
    { text: 'Talk is cheap. Show me the code.', by: 'Linus Torvalds', source: 'linux-kernel mailing list, 2000' },
    { text: 'Programs must be written for people to read, and only incidentally for machines to execute.', by: 'Harold Abelson', source: 'Structure and Interpretation of Computer Programs, 1985' },
    { text: 'Any sufficiently advanced technology is indistinguishable from magic.', by: 'Arthur C. Clarke', source: 'Profiles of the Future, 1973 ed.' },
    { text: 'The cosmos is within us. We are made of star-stuff.', by: 'Carl Sagan', source: 'Cosmos, 1980' },
    { text: 'Lost time is never found again.', by: 'Benjamin Franklin', source: "Poor Richard's Almanack, 1748" },
    { text: 'Time is what we want most, but what we use worst.', by: 'William Penn', source: 'Some Fruits of Solitude, 1682' },
  ];

  const pad = (n) => String(n).padStart(2, '0');
  const fmtDur = (mins) => {
    const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = Math.floor(mins % 60);
    return d ? `${d}d ${h}h` : h ? `${h}h ${pad(m)}m` : `${m}m`;
  };
  const round1 = (x) => Math.round(x * 10) / 10;
  const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();
  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

  /** ISO-8601 week number (weeks start Monday; week 1 holds the year's first Thursday). */
  function isoWeek(d) {
    const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = x.getUTCDay() || 7;
    x.setUTCDate(x.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(x.getUTCFullYear(), 0, 1));
    return Math.ceil(((x - y0) / 86400000 + 1) / 7);
  }

  function now() {
    const d = new Date(START + (Date.now() - t0));
    const y = d.getFullYear(), mo = d.getMonth(), dom = d.getDate(), wd = d.getDay();
    const h = d.getHours(), m = d.getMinutes(), s = d.getSeconds();
    const minsOfDay = h * 60 + m + s / 60;
    const yearDays = isLeap(y) ? 366 : 365;
    const doy = Math.floor((new Date(y, mo, dom) - new Date(y, 0, 1)) / 86400000) + 1;
    const mDays = daysIn(y, mo);
    const wIdx = wd === 0 ? 7 : wd; // Monday = 1 … Sunday = 7
    const period = PERIODS.find((p) => h >= p.from && h < p.to);
    const pStart = period.from * 60, pEnd = period.to * 60;
    return {
      date: d, h, m, s, hh: pad(h), mm: pad(m), ss: pad(s), time: `${pad(h)}:${pad(m)}:${pad(s)}`,
      weekday: WD[wd], wd: WD[wd].slice(0, 3), dom, monthName: MO[mo], mon: MO[mo].slice(0, 3), monthIndex: mo, yearNum: y,
      dateLong: `${WD[wd]}, ${dom} ${MO[mo]} ${y}`, dateShort: `${WD[wd].slice(0, 3)} ${dom} ${MO[mo].slice(0, 3)} ${y}`, iso: `${y}-${pad(mo + 1)}-${pad(dom)}`,
      period: { id: period.id, label: period.label, range: `${pad(period.from)}:00–${pad(period.to % 24)}:00`, pct: round1(((minsOfDay - pStart) / (pEnd - pStart)) * 100), left: fmtDur(pEnd - minsOfDay) },
      day: { pct: round1((minsOfDay / 1440) * 100), elapsed: fmtDur(minsOfDay), left: fmtDur(1440 - minsOfDay) },
      week: { iso: isoWeek(d), dayIndex: wIdx, pct: round1((((wIdx - 1) * 1440 + minsOfDay) / (7 * 1440)) * 100), left: fmtDur((7 - wIdx) * 1440 + (1440 - minsOfDay)) },
      month: { name: MO[mo], day: dom, days: mDays, pct: round1((((dom - 1) * 1440 + minsOfDay) / (mDays * 1440)) * 100), daysLeft: mDays - dom },
      year: { n: y, day: doy, days: yearDays, pct: round1((((doy - 1) * 1440 + minsOfDay) / (yearDays * 1440)) * 100), daysLeft: yearDays - doy },
      quarter: (() => {
        const q = Math.floor(mo / 3), qs = new Date(y, q * 3, 1), qe = new Date(y, q * 3 + 3, 1);
        const qDays = Math.round((qe - qs) / 86400000), qDay = Math.floor((new Date(y, mo, dom) - qs) / 86400000) + 1;
        return { q: q + 1, day: qDay, days: qDays, pct: round1((((qDay - 1) * 1440 + minsOfDay) / (qDays * 1440)) * 100), daysLeft: qDays - qDay };
      })(),
      weeksInYear: isoWeek(new Date(y, 11, 28)),
      hour: { pct: round1(((m * 60 + s) / 3600) * 100), gone: `${m}m`, left: fmtDur(60 - m - s / 60) },
    };
  }

  /** The current month as weeks (Mon-first): { title, weeks: [{ iso, days: [{ d, today, out }] }] }, out = other month. */
  function calendar() {
    const t = now();
    const first = new Date(t.yearNum, t.monthIndex, 1);
    const lead = (first.getDay() + 6) % 7; // days before the 1st in a Monday-first row
    const start = new Date(t.yearNum, t.monthIndex, 1 - lead);
    const weeks = [];
    for (let w = 0; w < 6; w++) {
      const days = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + i);
        days.push({ d: d.getDate(), out: d.getMonth() !== t.monthIndex, today: d.getMonth() === t.monthIndex && d.getDate() === t.dom });
      }
      if (w > 3 && days.every((x) => x.out)) break;
      weeks.push({ iso: isoWeek(new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7)), days });
    }
    return { title: `${t.monthName} ${t.yearNum}`, head: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], weeks };
  }

  const quote = () => QUOTES[(now().year.day - 1) % QUOTES.length];
  const listeners = [];
  setInterval(() => { const t = now(); for (const fn of listeners) fn(t); }, 1000);

  /** The year as ISO-week columns × Mon..Sun rows: each day 'gone' | 'today' | 'ahead' | 'out' (other year);
   *  months = [{ label, col }] where the 1st of each month falls. */
  function yearGrid() {
    const t = now(), y = t.yearNum;
    const jan4 = new Date(y, 0, 4);
    const mon1 = new Date(y, 0, 4 - ((jan4.getDay() + 6) % 7));
    const at = (w, i) => new Date(mon1.getFullYear(), mon1.getMonth(), mon1.getDate() + w * 7 + i);
    const weeks = [];
    for (let w = 0; w < t.weeksInYear; w++) {
      const days = [];
      for (let i = 0; i < 7; i++) {
        const d = at(w, i);
        const doy = Math.floor((d - new Date(y, 0, 1)) / 86400000) + 1;
        const state = d.getFullYear() !== y ? 'out' : doy < t.year.day ? 'gone' : doy === t.year.day ? 'today' : 'ahead';
        days.push({ state, doy, iso: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, label: `${WD[d.getDay()].slice(0, 3)} ${d.getDate()} ${MO[d.getMonth()].slice(0, 3)}` });
      }
      weeks.push({ iso: w + 1, days });
    }
    const months = MO.map((name, mo) => ({ label: name.slice(0, 3), col: Math.floor((new Date(y, mo, 1) - mon1) / (7 * 86400000)) }));
    return { weeks, months };
  }

  window.TimeFacts = { now, calendar, quote, quotes: QUOTES, isoWeek, yearGrid, onTick: (fn) => listeners.push(fn) };
})();
