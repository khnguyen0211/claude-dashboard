// The landscape of v3: fourteen ridges, one for each of the last 14 days, midnight at the left edge and midnight at the
// right; the height of a ridge is the tokens of that hour. The nearest ridge is today and ends under the sun, which stands
// at the present hour. Locked: no figures are shown, so the ridges lie flat and are water with the sun on it; unlocking
// raises them, the oldest day first. Drawn on a 2D canvas; moves on entry and unlock, then rests. Exposes window.Ridges.
(function () {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d'), N = 14, STEPS = 420;
  canvas.className = 'land';
  canvas.setAttribute('role', 'img');
  let host, raf = 0, rise = 0, sun = null, live = false, minute = -1, pick = null, C = {}, geo = null;

  /** Tokens by hour of one day (sample): the day's total spread over a few working stretches of its own. */
  const rnd = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  const noise = (x, s) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return rnd(i + s) * (1 - u) + rnd(i + 1 + s) * u; };
  const shapes = CAD.usage.daily.map((d, i) => {
    const last = i === N - 1, count = last ? 2 : 2 + Math.floor(rnd(i + 41) * 3);
    const bumps = last ? [[9.5, 0.75, 0.8], [11.9, 1, 1.2]] : Array.from({ length: count }, (x, k) => [8.2 + (k + rnd(i * 5 + k) * 0.9) * (15.2 / count), 0.7 + rnd(i * 7 + k) * 1.5, 0.35 + rnd(i * 11 + k)]);
    const f = (h) => bumps.reduce((s, [m, w, a]) => s + a * Math.exp(-(((h - m) / w) ** 2)), 0) * (0.62 + 0.42 * noise(h * 1.7, i * 31) + 0.24 * noise(h * 4.3, i * 47) + 0.09 * noise(h * 11, i * 59)), sum = Array.from({ length: 96 }, (x, k) => f(k / 4)).reduce((p, q) => p + q, 0) / 4;
    return (h) => (d.v ? (f(h) / sum) * d.v : 0);
  });
  const peak = Math.max(...shapes.flatMap((f) => Array.from({ length: 96 }, (x, k) => f(k / 4))));

  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const blend = (a, b, f) => { const [x, y] = [rgb(a), rgb(b)]; return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * f)).join(',')})`; };
  const smooth = (x) => { const f = Math.min(1, Math.max(0, x)); return f * f * (3 - 2 * f); };

  function draw() {
    if (!host?.isConnected) return;
    const w = host.clientWidth, h = host.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const now = Time.facts().hour, hour = ((sun % 24) + 24) % 24, X = (t) => (t / 24) * w, day = hour >= 6 && hour <= 18, arc = Math.sin(Math.PI * (day ? (hour - 6) / 12 : ((hour + 6) % 24) / 12));
    const y0 = h * 0.6, y1 = h - 2, amp = h * 0.46, r = Math.min(h * 0.15, w * 0.09, 74), sx = Math.min(w - r * 1.4, Math.max(r + 4, X(hour))), sy = y0 - r * 0.15 - arc * (y0 - r * 1.35), disc = day ? C.sun : C.moon;
    geo = { h, y0, y1 };

    if (!day) { // a few stars at night
      ctx.fillStyle = C.moon;
      for (let i = 0; i < 70; i++) { const x = rnd(i + 3) * w, y = rnd(i + 61) * y0 * 0.92; if (Math.hypot(x - sx, y - sy) < r * 1.5) continue; ctx.globalAlpha = 0.25 + 0.6 * rnd(i + 19); ctx.beginPath(); ctx.arc(x, y, 0.6 + rnd(i + 37) * 0.8, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < N; i++) {
      const f = i / (N - 1), y = y0 + (y1 - y0) * Math.pow(f, 1.25), up = smooth(rise * 1.7 - f * 0.7), last = i === N - 1, end = last ? now : 24, on = pick === i, a = amp * (0.62 + 0.38 * f);
      const at = (k) => { const t = (k / STEPS) * 24; return [X(t), y - Math.pow(shapes[i](Math.min(t, 24)) / peak, 0.82) * a * up * (last && t > end ? 0 : 1)]; };
      ctx.beginPath();
      ctx.moveTo(0, h + 4);
      for (let k = 0; k <= STEPS; k++) ctx.lineTo(...at(k));
      ctx.lineTo(w, h + 4);
      ctx.fillStyle = blend(C.far, C.near, f);
      ctx.fill();
      ctx.beginPath();
      for (let k = 0; k <= STEPS; k++) { const p = at(k); if (last && (k / STEPS) * 24 > end) break; k ? ctx.lineTo(...p) : ctx.moveTo(...p); }
      ctx.strokeStyle = on || (last && up > 0.02) ? C.acc : blend(C.lineFar, C.lineNear, f);
      ctx.globalAlpha = i === 0 || last ? 1 : 0.15 + 0.85 * up;
      ctx.lineWidth = on ? 2.5 : last ? 2 : 1;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    if (rise < 0.98) water(w, sx, r, y0, y1, disc, 1 - smooth(rise * 1.6));
  }
  /** While the figures are hidden: quiet water, and the sun's path on it, broken into short strokes that widen toward us. */
  function water(w, sx, r, y0, y1, disc, alpha) {
    const stroke = (x, y, half, colour, width, a) => { ctx.globalAlpha = Math.max(0, a) * alpha; ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x - half, y); ctx.lineTo(x + half, y); ctx.stroke(); };
    ctx.lineCap = 'round';
    for (let i = 0; i < 130; i++) { const f = Math.pow(rnd(i + 0.3), 0.8), y = y0 + 5 + (y1 - y0 - 8) * f; stroke(rnd(i + 77) * w, y, (8 + 70 * rnd(i + 5)) * (0.3 + f), f < 0.5 ? C.lineFar : C.lineNear, 0.7 + f * 0.8, 0.12 + 0.3 * rnd(i + 9)); }
    for (let y = y0 + 3, i = 0; y < y1; i++) {
      const f = (y - y0) / (y1 - y0), half = r * (0.92 - 0.3 * Math.sin(f * 3.1) + f * 0.35) * (0.25 + 0.75 * rnd(i + 13)), off = r * (0.12 + f * 0.5) * (rnd(i + 29) - 0.5);
      stroke(sx + off, y, half, disc, 1.2 + f * 2.6, 0.95 - f * 0.55);
      if (f > 0.25 && i % 3 === 0) stroke(sx + off + (rnd(i) > 0.5 ? 1 : -1) * (half + r * 0.35), y + 1, r * 0.12, disc, 1 + f * 1.6, 0.6 - f * 0.4);
      y += 4.2 + f * 8;
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = 'butt';
  }

  function go(to, h1, ms) {
    cancelAnimationFrame(raf);
    if (!Mock.motion() || !ms) { rise = to; sun = h1; return draw(); }
    const a = rise, b = sun, t0 = performance.now();
    (function run(t) {
      const x = Math.min(1, Math.max(0, (t - t0) / ms)), e = 1 - Math.pow(1 - x, 3);
      rise = a + (to - a) * (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
      sun = b + (h1 - b) * e;
      draw();
      if (x < 1) raf = requestAnimationFrame(run);
    })(t0);
  }
  /** The day under the pointer is named in the legend; nothing else on the page changes. */
  function read(i) {
    if (pick === i) return;
    pick = i;
    draw();
    const e = document.querySelector('[data-ridge]');
    if (e) e.textContent = i === null ? e.dataset.ridge : `${i === N - 1 ? _('Today', 'Hôm nay') : Fmt.dayName(CAD.usage.daily[i].t)}: ${P.num(CAD.usage.daily[i].v)}M`;
  }
  canvas.addEventListener('pointermove', (e) => { if (rise < 1 || !geo) return; const y = e.offsetY; read(y < geo.y0 * 0.55 ? null : Math.min(N - 1, Math.max(0, Math.round(Math.pow(Math.max(0, (y - geo.y0 + 10) / (geo.y1 - geo.y0)), 0.8) * (N - 1))))); });
  canvas.addEventListener('pointerleave', () => read(null));

  window.Ridges = {
    mount(el, s, enter) {
      host = el;
      el.append(canvas);
      C = Object.fromEntries([['sun', '--sun'], ['moon', '--moon'], ['far', '--ridge-far'], ['near', '--ridge-near'], ['lineFar', '--ridge-line-far'], ['lineNear', '--ridge-line-near'], ['acc', '--acc']].map(([k, v]) => [k, css(v)]));
      const to = s.page === 'start' ? 1 : 0, h = Time.facts().hour;
      canvas.setAttribute('aria-label', to ? _('Tokens by hour, last 14 days', 'Token theo giờ, 14 ngày qua') : _('The sun at the present hour', 'Mặt trời theo giờ hiện tại'));
      if (sun === null || (enter && !live)) { sun = h - 1.6; rise = 0; }
      live = true;
      minute = Math.floor(h * 60);
      draw();
      if (rise !== to || Math.abs(sun - h) > 0.01) go(to, h, 2000);
    },
    update() { const h = Time.facts().hour, m = Math.floor(h * 60); if (m !== minute) { minute = m; sun = h; draw(); } },
    leave() { live = false; pick = null; cancelAnimationFrame(raf); },
  };
})();
