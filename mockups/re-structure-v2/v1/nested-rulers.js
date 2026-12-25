// Homepage time: five rulers (hour, day, week, month, year) share one "now" line; each slides past it at its own speed
// (the hour visibly glides, the year hardly moves). The block on each ruler = the current hour / day / …, filled up to
// now, drawn like a limit window on the other pages. Locked: rulers fill the screen; unlocked: they fold to a strip.
(function () {
  const { HOUR } = CAD.time;
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pad = (n) => String(n).padStart(2, '0');
  const floor = (d, unit) => {
    const x = new Date(d);
    if (unit === 'hour') x.setMinutes(0, 0, 0);
    else x.setHours(0, 0, 0, 0);
    if (unit === 'week') x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    if (unit === 'month') x.setDate(1);
    if (unit === 'year') x.setMonth(0, 1);
    return x;
  };
  const add = (d, unit, n) => {
    const x = new Date(d);
    if (unit === 'hour') x.setHours(x.getHours() + n);
    if (unit === 'day') x.setDate(x.getDate() + n);
    if (unit === 'week') x.setDate(x.getDate() + 7 * n);
    if (unit === 'month') x.setMonth(x.getMonth() + n);
    if (unit === 'year') x.setFullYear(x.getFullYear() + n);
    return x;
  };
  // px = width of one unit block relative to the canvas; tick = small step
  const ROWS = [
    { unit: 'hour', name: 'Hour', px: 1.15, step: (d) => new Date(+d + 60e3), n: 60, label: (d) => (d.getMinutes() % 5 ? '' : `${pad(d.getHours())}:${pad(d.getMinutes())}`), info: (t) => `${t.hour.left} left` },
    { unit: 'day', name: 'Day', px: 0.95, step: (d) => new Date(+d + HOUR), n: 24, label: (d) => (d.getHours() % 3 ? '' : pad(d.getHours())), info: (t) => `${t.day.left} left` },
    { unit: 'week', name: 'Week', px: 0.8, step: (d) => add(d, 'day', 1), n: 7, label: (d) => `${WD[d.getDay()]} ${d.getDate()}`, info: (t) => `W${t.week.iso} · ${t.week.left} left` },
    { unit: 'month', name: 'Month', px: 0.72, step: (d) => add(d, 'day', 1), n: 30, label: (d) => (d.getDate() === 1 ? MO[d.getMonth()] : d.getDate() % 5 ? '' : d.getDate()), info: (t) => `${t.month.day}/${t.month.days} · ${t.month.daysLeft}d left` },
    { unit: 'year', name: 'Year', px: 0.78, step: (d) => add(d, 'month', 1), n: 12, label: (d) => (d.getMonth() ? MO[d.getMonth()] : d.getFullYear()), info: (t) => `day ${t.year.day}/${t.year.days} · ${t.year.daysLeft}d left` },
  ];
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  let canvas, stop, c, intro = 1;
  // [unused, now line as a share of the width, label plate px]
  const pose = Motion.spring({ x: [0, 0.5, 210], stiffness: 90, damping: 18, onUpdate: () => draw() });

  function paint() { c = { ink: css('--ink'), mut: css('--mut'), line: css('--line'), acc: css('--acc'), blk: css('--blk'), lane: css('--lane') }; }

  function draw() {
    if (!canvas?.isConnected) return;
    const W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (!W) return;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const facts = TimeFacts.now(), ms = facts.date.getTime() + (Date.now() % 1000), t = new Date(ms);
    const rowH = H / ROWS.length, nx = W * pose.value[1], phone = W < 560, thin = rowH < 56;
    const plate = phone ? 88 : thin ? pose.value[2] : 210;
    ROWS.forEach((r, i) => {
      const y = i * rowH, h = rowH - 6;
      const s = floor(t, r.unit), e = add(s, r.unit, 1), len = e - s;
      // each row slides in from its own side on arrival
      const k = Math.min(1, Math.max(0, intro * 1.6 - i * 0.15)), slide = (1 - Motion.ease.out(k)) * W * 0.5 * (i % 2 ? -1 : 1);
      const unitW = W * r.px * (phone ? 2.1 : 1), x = (ms2) => nx + ((ms2 - ms) / len) * unitW + slide;
      g.globalAlpha = k;
      g.fillStyle = c.lane;
      g.fillRect(0, y, W, h);
      const x0 = x(+s), x1 = x(+e);
      g.fillStyle = c.blk;
      g.fillRect(x0, y, nx + slide - x0, h);
      g.strokeStyle = c.mut;
      g.strokeRect(x0 + 0.5, y + 0.5, x1 - x0, h - 1);
      g.font = `500 ${phone ? 12 : 13}px Barlow, sans-serif`;
      let d = add(s, r.unit, -1);
      for (let n = 0; n < r.n * 3 + 3; n++, d = r.step(d)) {
        const px = x(+d);
        if (px < -40 || px > W + 40) continue;
        const l = r.label(d), past = +d < ms;
        g.fillStyle = past ? c.ink : c.mut;
        g.fillRect(px, y + h - (l !== '' ? Math.min(14, h * 0.4) : Math.min(7, h * 0.2)), 1, l !== '' ? Math.min(14, h * 0.4) : Math.min(7, h * 0.2));
        const lw = g.measureText(l).width;
        if (l !== '' && !(px < nx + 6 && px + lw + 10 > nx - 4) && px > plate + 5 && px + lw < W - 8) g.fillText(l, px + 5, y + h - 5);
      }
      // name + percent + what is left, on its own plate at the left
      const v = facts[r.unit].pct;
      g.fillStyle = c.lane;
      g.fillRect(0, y, plate, h);
      g.fillStyle = c.ink;
      g.font = `600 ${phone ? 15 : 17}px 'Barlow Condensed', sans-serif`;
      g.fillText(r.name, 12, y + (h > 40 ? 20 : h / 2 + 6));
      g.font = `500 ${phone ? 14 : 15}px Barlow, sans-serif`;
      const p = `${v.toFixed(1)}%`;
      if (phone) { g.fillText(p, 12, y + Math.min(h - 6, 38)); }
      else {
        g.fillText(p, 70, y + (h > 40 ? 20 : h / 2 + 6));
        g.fillStyle = c.mut;
        g.font = '400 13px Barlow, sans-serif';
        if (h > 40) g.fillText(r.info(facts), 12, y + 38);
        else if (plate > 270) g.fillText(r.info(facts), 128, y + h / 2 + 6);
      }
    });
    g.globalAlpha = 1;
    g.fillStyle = c.acc;
    g.fillRect(nx - 1, 0, 2, H);
  }

  function mount(el, { lock, nowX }) {
    canvas = el;
    paint();
    stop?.();
    pose[canvas.dataset.first ? 'jump' : 'set']([0, lock ? 0.5 : nowX, innerWidth < 1000 ? 130 : 290]);
    const run = () => { stop?.(); stop = Motion.on() ? Motion.loop(draw) : null; draw(); };
    intro = Motion.on() ? 0 : 1;
    if (Motion.on()) Motion.tween(1100, (k) => (intro = k), Motion.ease.linear);
    run();
  }
  Motion.onToggle((on) => { if (!canvas?.isConnected) return; stop?.(); intro = 1; stop = on ? Motion.loop(draw) : null; draw(); });
  addEventListener('resize', () => draw());
  TimeFacts.onTick(() => { if (!Motion.on()) draw(); });
  document.fonts?.ready.then(() => draw());
  window.Rulers = { mount, unmount() { stop?.(); stop = null; canvas = null; }, repaint() { paint(); draw(); } };
})();
