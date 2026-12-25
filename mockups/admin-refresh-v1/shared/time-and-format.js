// Calendar facts and every date / duration text, in both languages. The mockup clock starts at the sample data's moment
// (Sun 22 Nov 2026 14:28:07) and ticks with real seconds. Exposes window.Time (figures) and window.Fmt (texts).
(function () {
  const START = new Date(2026, 10, 22, 14, 28, 7).getTime(), t0 = Date.now(), DAY = 86400e3;
  const pad = (n) => String(n).padStart(2, '0');
  const WD = { en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], vi: ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'] };
  const WS = { en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], vi: ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] };
  const MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const PERIOD = [
    [0, 5, 'Good night', 'Khuya rồi'], [5, 11, 'Good morning', 'Chào buổi sáng'], [11, 13, 'Good day', 'Chào buổi trưa'],
    [13, 18, 'Good afternoon', 'Chào buổi chiều'], [18, 22, 'Good evening', 'Chào buổi tối'], [22, 24, 'Good night', 'Khuya rồi'],
  ];

  /** The data's "now": countdowns and "today" always use it. */
  const now = () => START + (Date.now() - t0);
  /** What the clock face shows: the same, unless the review page previews another hour. */
  function face() {
    const d = new Date(now()), h = Mock.read().hour;
    if (h !== 'auto') d.setHours(+h);
    return d;
  }
  function isoWeek(d) {
    const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    x.setUTCDate(x.getUTCDate() + 4 - (x.getUTCDay() || 7));
    return Math.ceil(((x - Date.UTC(x.getUTCFullYear(), 0, 1)) / DAY + 1) / 7);
  }
  function facts() {
    const d = face(), y = d.getFullYear(), day0 = new Date(y, d.getMonth(), d.getDate()), y0 = new Date(y, 0, 1), y1 = new Date(y + 1, 0, 1), m0 = new Date(y, d.getMonth(), 1), m1 = new Date(y, d.getMonth() + 1, 1);
    const p = PERIOD.find(([a, b]) => d.getHours() >= a && d.getHours() < b), wd = (d.getDay() + 6) % 7;
    return {
      date: d, hour: (d - day0) / 3600e3, hello: _(p[2], p[3]), digits: `${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`,
      day: Math.floor(((d - day0) / DAY) * 100), week: isoWeek(d), weekPct: Math.floor(((wd * DAY + (d - day0)) / (7 * DAY)) * 100),
      month: Math.floor(((d - m0) / (m1 - m0)) * 100), year: Math.floor(((d - y0) / (y1 - y0)) * 100), doy: Math.round((day0 - y0) / DAY) + 1, days: Math.round((y1 - y0) / DAY),
    };
  }
  /** Current month, Monday first: weeks of { d, t, out, today }. */
  function calendar() {
    const n = new Date(now()), first = new Date(n.getFullYear(), n.getMonth(), 1), start = 1 - ((first.getDay() + 6) % 7), weeks = [];
    for (let w = 0; w < 6; w++) {
      const days = Array.from({ length: 7 }, (x, i) => { const d = new Date(n.getFullYear(), n.getMonth(), start + w * 7 + i); return { d: d.getDate(), t: d.getTime(), out: d.getMonth() !== n.getMonth(), today: d.toDateString() === n.toDateString() }; });
      if (days.every((x) => x.out)) break;
      weeks.push({ iso: isoWeek(new Date(days[0].t)), days });
    }
    return weeks;
  }

  const L = () => Mock.lang, hm = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const dayDiff = (t) => Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date(now()).setHours(0, 0, 0, 0)) / DAY);
  const dayName = (t) => { const d = new Date(t); return _(`${WS.en[d.getDay()]} ${d.getDate()} ${MO[d.getMonth()].slice(0, 3)}`, `${WS.vi[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`); };
  const near = (t) => ({ 0: '', '-1': _('Yesterday', 'Hôm qua'), 1: _('Tomorrow', 'Ngày mai') })[dayDiff(t)] ?? dayName(t);
  window.Time = { now, facts, calendar, onTick: (fn) => setInterval(fn, 1000), dayDiff, DAY };
  window.Fmt = {
    hm, dayName,
    long: (d) => _(`${WD.en[d.getDay()]}, ${d.getDate()} ${MO[d.getMonth()]} ${d.getFullYear()}`, `${WD.vi[d.getDay()]}, ${d.getDate()} tháng ${d.getMonth() + 1}, ${d.getFullYear()}`),
    weekday: (d) => WD[L()][d.getDay()],
    dayMonth: (d) => _(`${d.getDate()} ${MO[d.getMonth()]} ${d.getFullYear()}`, `${d.getDate()} tháng ${d.getMonth() + 1}, ${d.getFullYear()}`),
    monthTitle: () => { const d = new Date(now()); return _(`${MO[d.getMonth()]} ${d.getFullYear()}`, `Tháng ${d.getMonth() + 1}, ${d.getFullYear()}`); },
    weekHead: () => [1, 2, 3, 4, 5, 6, 0].map((i) => (L() === 'vi' ? WS.vi[i] : WS.en[i].slice(0, 2))),
    axis: (t) => { const d = new Date(t); return `${WS[L()][d.getDay()]} ${d.getDate()}`; },
    /** 14:02 · Yesterday 22:15 · Fri 20 Nov 17:30 */
    when: (t) => `${near(t)} ${hm(t)}`.trim(),
    group: (t) => near(t) || _('Today', 'Hôm nay'),
    reset: (t) => _(`Resets ${near(t) ? `${near(t)}, ` : ''}${hm(t)}`, `Reset ${near(t) ? `${near(t)}, ` : ''}${hm(t)}`),
    left(t) {
      const m = Math.max(0, Math.floor((t - now()) / 60e3)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
      return d ? _(`${d}d ${h}h`, `${d} ngày ${h} giờ`) : h ? _(`${h}h ${m % 60}m`, `${h} giờ ${m % 60} phút`) : _(`${m}m`, `${m} phút`);
    },
  };
})();
