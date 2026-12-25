// The instrument of v2: four graduated rings, day · week · month · year. Each ring turns until "now" stands under the one
// fixed line at the top, so everything is read along that line. Locked: the rings stand open in space like an armillary
// sphere. Unlocked: they fall flat into a dial and the coming limit resets appear on it as pins (day ring: today's
// session resets; week ring: the weekly ones). Drawn on a 2D canvas with its own small projection; it moves on entry, on
// unlock, on a new minute, then rests. Exposes window.Instrument.
(function () {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'), TAU = Math.PI * 2, DAY = 86400e3;
  canvas.className = 'dial';
  canvas.setAttribute('role', 'img');
  // radius, tilt of the open sphere [about x, about y], how far it still has to turn on entry (radians)
  const RINGS = [{ id: 'day', r: 1, tilt: [1.02, 0.1], spin: -2.2 }, { id: 'week', r: 0.83, tilt: [0.42, 1.02], spin: 2.9 }, { id: 'month', r: 0.68, tilt: [-0.62, -0.7], spin: -3.6 }, { id: 'year', r: 0.53, tilt: [1.2, -0.62], spin: 4.4 }];
  let host, raf = 0, open = 0, turn = 0, live = false, minute = -1, hot = null, C = {};

  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  function facts() {
    const t = Time.facts(), d = t.date, dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), f = t.hour / 24;
    return { day: f, week: (((d.getDay() + 6) % 7) + f) / 7, month: (d.getDate() - 1 + f) / dim, year: (t.doy - 1 + f) / t.days, dim, t };
  }
  /** Coming resets: { ring, f = place on the ring (0..1), account, key, t }. */
  function pins() {
    const now = Time.now(), out = [];
    for (const a of CAD.accounts) for (const k of ['session', 'week']) {
      const l = a[k];
      if (!l) continue;
      const d = new Date(l.end), f = (d.getHours() + d.getMinutes() / 60) / 24;
      if (k === 'session') out.push({ ring: 'day', f, a, k, l });
      else if (l.end - now < 7 * DAY) out.push({ ring: 'week', f: (((d.getDay() + 6) % 7) + f) / 7, a, k, l });
    }
    return out.sort((x, y) => x.l.end - y.l.end);
  }

  function draw() {
    if (!host?.isConnected) return;
    const w = host.clientWidth, h = host.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const R = Math.min(w, h) / 2 - 34, cx = w / 2, cy = h / 2, f = facts(), flat = open, small = R < 190;
    ctx.lineCap = 'butt';

    for (const ring of RINGS) {
      const now = f[ring.id], ax = ring.tilt[0] * (1 - flat), ay = ring.tilt[1] * (1 - flat), rot = ring.spin * (1 - turn) - now * TAU, r = ring.r * R;
      const [sx, kx, sy, ky] = [Math.sin(ax), Math.cos(ax), Math.sin(ay), Math.cos(ay)];
      /** A point of the ring: a = angle clockwise from the top, q = radius → [x, y, depth]. */
      const at = (a, q) => { const x = Math.sin(a) * q, y = -Math.cos(a) * q, y1 = y * kx, z1 = y * sx, x1 = x * ky + z1 * sy, z = -x * sy + z1 * ky, p = 1 / (1 - (z / R) * 0.16); return [cx + x1 * p, cy + y1 * p, z / R]; };
      const tone = (z) => (1 - 0.68 * (1 - flat) * (0.5 - z * 0.5)); // the far side of an open ring is fainter
      const line = (a0, a1, q, colour, width, alpha = 1) => { const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.05)); let p = at(a0, q); ctx.strokeStyle = colour; ctx.lineWidth = width; for (let i = 1; i <= n; i++) { const s = at(a0 + ((a1 - a0) * i) / n, q); ctx.globalAlpha = alpha * tone(s[2]); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(s[0], s[1]); ctx.stroke(); p = s; } };
      const tick = (a, q0, q1, colour, width, alpha = 1) => { const p = at(a, q0), s = at(a, q1); ctx.globalAlpha = alpha * tone(p[2]); ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(s[0], s[1]); ctx.stroke(); };
      const text = (a, q, s, colour, size, weight = 500) => { const p = at(a, q); ctx.globalAlpha = tone(p[2]) * (0.35 + 0.65 * flat); ctx.fillStyle = colour; ctx.font = `${weight} ${size}px ${C.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, p[0], p[1] + 0.5); };

      // band, then the part that has passed
      line(0, TAU, r - 7, C.band, 14, 1);
      line(0, TAU, r, C.line, 1);
      line(0, TAU, r - 14, C.line, 1);
      line(rot, rot + now * TAU, r - 7, ring.id === 'day' ? C.acc : C.data, 14, ring.id === 'day' ? 0.34 : 0.26);

      if (ring.id === 'day') {
        for (let i = 0; i < 96; i++) tick(rot + (i / 96) * TAU, r, r - (i % 4 ? 5 : 14), i % 4 ? C.tick : C.ink, i % 4 ? 1 : 1.3, i % 4 ? 0.7 : 0.8);
        for (let i = 0; i < 24; i += small ? 6 : 3) text(rot + (i / 24) * TAU, r + 15, String(i).padStart(2, '0'), C.mut, 13);
      } else if (ring.id === 'week') {
        const head = Fmt.weekHead();
        for (let i = 0; i < 28; i++) tick(rot + (i / 28) * TAU, r, r - (i % 4 ? 5 : 14), i % 4 ? C.tick : C.ink, i % 4 ? 1 : 1.3, 0.7);
        if (!small) head.forEach((s, i) => text(rot + ((i + 0.5) / 7) * TAU, r - 7, s, i === Math.floor(now * 7) ? C.ink : C.mut, 12, i === Math.floor(now * 7) ? 600 : 500));
      } else if (ring.id === 'month') {
        for (let i = 0; i < f.dim; i++) tick(rot + (i / f.dim) * TAU, r, r - 14, C.tick, 1, 0.8);
        if (!small) for (let i = 0; i < f.dim; i++) if (i % 5 === 4 || i === 0 || i === Math.floor(now * f.dim)) text(rot + ((i + 0.5) / f.dim) * TAU, r - 25, String(i + 1), i === Math.floor(now * f.dim) ? C.ink : C.mut, 12, i === Math.floor(now * f.dim) ? 600 : 500);
      } else {
        const y = new Date(f.t.date.getFullYear(), 0, 1);
        for (let m = 0; m < 12; m++) { const q = Math.round((new Date(y.getFullYear(), m, 1) - y) / DAY) / f.t.days; tick(rot + q * TAU, r, r - 14, C.ink, 1.3, 0.7); }
        if (!small) for (let m = 0; m < 12; m++) { const mid = (new Date(y.getFullYear(), m, 15) - y) / DAY / f.t.days, on = m === f.t.date.getMonth(); text(rot + mid * TAU, r - 26, String(m + 1), on ? C.ink : C.mut, 12, on ? 600 : 500); }
        for (let i = 0; i < 365; i += 7) tick(rot + (i / 365) * TAU, r, r - 4, C.tick, 1, 0.8);
      }
    }

    // the one line everything is read along
    ctx.globalAlpha = 0.25 + 0.75 * flat;
    ctx.strokeStyle = C.acc;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - R - 4);
    ctx.lineTo(cx, cy - 0.53 * R + 18);
    ctx.stroke();
    ctx.fillStyle = C.acc;
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - R - 12);
    ctx.lineTo(cx + 6, cy - R - 12);
    ctx.lineTo(cx, cy - R - 2);
    ctx.fill();

    // coming resets, once the dial lies flat
    const show = Math.max(0, (flat - 0.72) / 0.28);
    if (show > 0) for (const p of pins()) {
      const ring = RINGS.find((r) => r.id === p.ring), a = (p.f - f[p.ring]) * TAU + ring.spin * (1 - turn), q = ring.r * R - 7, x = cx + Math.sin(a) * q, y = cy - Math.cos(a) * q, on = hot === `${p.a.id}-${p.k}`, col = p.l.percent >= 95 ? C.bad : p.l.percent >= 80 ? C.warn : p.a.state === 'active' ? C.acc : C.pin;
      ctx.globalAlpha = hot && !on ? 0.3 * show : show;
      ctx.fillStyle = C.bg;
      ctx.beginPath();
      ctx.arc(x, y, (on ? 12 : 9) * (0.4 + 0.6 * show), 0, TAU);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, (on ? 9 : 6) * (0.4 + 0.6 * show), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const ease = (x) => 1 - Math.pow(1 - x, 3.4), io = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  function go(to, ms) {
    cancelAnimationFrame(raf);
    if (!Mock.motion() || !ms) { open = to; turn = 1; return draw(); }
    const o = open, r = turn, t0 = performance.now();
    (function run(t) {
      const x = Math.min(1, Math.max(0, (t - t0) / ms));
      open = o + (to - o) * io(x);
      turn = r + (1 - r) * ease(x);
      draw();
      if (x < 1) raf = requestAnimationFrame(run);
    })(t0);
  }
  window.Instrument = {
    pins,
    hot(id) { if (hot !== id) { hot = id; draw(); } },
    mount(el, s, enter) {
      host = el;
      el.append(canvas);
      C = { bg: css('--bg'), ink: css('--ink'), mut: css('--mut'), line: css('--dial-line'), tick: css('--dial-tick'), band: css('--dial-band'), acc: css('--acc'), data: css('--data'), warn: css('--warn'), bad: css('--bad'), pin: css('--dial-pin'), font: css('--fd') };
      canvas.setAttribute('aria-label', `${_('Clock dial: day, week, month, year', 'Mặt đồng hồ: ngày, tuần, tháng, năm')}`);
      const to = s.page === 'start' ? 1 : 0;
      if (enter && !live) { turn = 0; open = to ? 0.25 : 0; }
      live = true;
      minute = Math.floor(Time.facts().hour * 60);
      draw();
      if (open !== to || turn !== 1) go(to, 2200);
    },
    update() { const m = Math.floor(Time.facts().hour * 60); if (m !== minute) { minute = m; draw(); } },
    leave() { live = false; hot = null; cancelAnimationFrame(raf); },
  };
  addEventListener('pointerover', (e) => Instrument.hot(e.target.closest?.('[data-pin]')?.dataset.pin ?? null));
  addEventListener('focusin', (e) => Instrument.hot(e.target.closest?.('[data-pin]')?.dataset.pin ?? null));
})();
