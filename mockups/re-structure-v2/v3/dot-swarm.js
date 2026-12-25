// The swarm. A page only declares slots: <i class="d" data-k="work-s" data-n="38" data-of="100" data-c="live" data-cols="10">
// = "100 units, 38 of them filled". This file sizes the slot, turns units into dots with a stable identity (k + index) and
// flies them: same identity → straight to its new place; the others hand over to whoever needs a dot; surplus dots melt
// into the nearest place. Options: data-fill="up" (columns grow from the bottom), data-text="14:28" (5×7 dot letters),
// data-live (breathes: a session is running), --cell (px per dot, CSS), data-r (dot size as a share of the cell).
(function () {
  const canvas = document.getElementById('swarm'), g = canvas.getContext('2d'), main = document.getElementById('main');
  const FONT = {
    0: '01110100011000110001100011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100010001000100011111', 3: '11111000100010000010000011000101110',
    4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110', 6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000',
    8: '01110100011000101110100011000101110', 9: '01110100011000101111000010001001100', ':': '0010100',
  };
  let dots = [], stop = null, colors = {}, pointer = null, lastMove = 0, W = 0, H = 0, top = 0;
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  function paint() { colors = { ink: css('--ink'), live: css('--acc'), warn: css('--warn'), bad: css('--bad'), off: css('--off'), mut: css('--mut') }; kick(); }

  /** Slot → its dots: [{ key, x, y, r, c, live, page }] in page (scrolled) or screen coordinates. */
  function read(el) {
    const { k, c = 'ink', fill, text } = el.dataset, cell = parseFloat(getComputedStyle(el).getPropertyValue('--cell')) || 12;
    const share = +(el.dataset.r || 0.76), live = 'live' in el.dataset, out = [];
    const inPage = main.contains(el);
    const put = (r, i, cx, cy, on) => out.push({ key: k.includes("~") ? k : `${k}~${i}`, x: r.left + cx * cell + cell / 2, y: r.top + cy * cell + cell / 2 + (inPage ? main.scrollTop : 0), r: (cell * share * (on ? 1 : 0.62)) / 2, c: on ? c : 'off', live: live && on, page: inPage });
    if (text !== undefined) {
      let w = 0;
      const cells = [];
      for (const ch of text) {
        const f = FONT[ch], fw = ch === ':' ? 1 : 5;
        for (let i = 0; i < f.length; i++) if (f[i] === '1') cells.push([w + (i % fw), Math.floor(i / fw)]);
        w += fw + 1;
      }
      el.style.width = `${(w - 1) * cell}px`;
      el.style.height = `${7 * cell}px`;
      const r = el.getBoundingClientRect();
      cells.forEach(([x, y], i) => put(r, i, x, y, true));
      return out;
    }
    const n = +el.dataset.n, of = +(el.dataset.of || n);
    const cols = +el.dataset.cols || Math.max(1, Math.floor(el.clientWidth / cell));
    if (el.dataset.cols) el.style.width = `${cols * cell}px`;
    const rows = Math.ceil(of / cols);
    if (!('free' in el.dataset)) el.style.height = `${Math.max(1, rows) * cell}px`;
    const r = el.getBoundingClientRect();
    if (!r.width) return out;
    const base = r.height / cell;
    for (let i = 0; i < of; i++) fill === 'up' ? put(r, i, i % cols, base - 1 - Math.floor(i / cols), i < n) : put(r, i, i % cols, Math.floor(i / cols), i < n);
    return out;
  }

  function measure() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    top = document.body.classList.contains('covered') || document.getElementById('overlay').childElementCount ? 0 : document.getElementById('bar').offsetHeight;
    W = innerWidth; H = innerHeight - top;
    canvas.style.top = `${top}px`;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** Collect the slots under root and send the swarm there. prevScroll = scroll of the page the dots are leaving. */
  function arrange(root, { jump = false, prevScroll = main.scrollTop, calm = false, onlyMoved = false } = {}) {
    measure();
    const slots = [...root.querySelectorAll('.d')];
    slots.forEach(read); // first pass only sizes the slots; the second reads final places
    const want = slots.flatMap(read);
    // a pure layout check that finds every dot already heading to its place must not restart the flight
    if (onlyMoved) {
      const to = new Map(dots.filter((d) => !d.dying).map((d) => [d.key, d]));
      if (want.length === to.size && want.every((w) => { const d = to.get(w.key); return d && Math.abs(d.tx - w.x) < 1 && Math.abs(d.ty - w.y) < 1; })) return kick();
    }
    const t = performance.now(), byKey = new Map();
    for (const d of dots) {
      const p = at(d, t);
      Object.assign(d, { x: p.x, y: p.y, r: p.r, gone: false });
      if (d.page) d.y -= prevScroll; // to screen
      if (!d.dying) byKey.set(d.key, d);
    }
    const next = [], rest = [];
    for (const w of want) {
      const d = byKey.get(w.key);
      if (d) { byKey.delete(w.key); next.push([d, w]); } else rest.push(w);
    }
    const spare = [...byKey.values()].sort((a, b) => a.y - b.y || a.x - b.x);
    rest.sort((a, b) => a.y - b.y || a.x - b.x);
    // hand over in reading order, evenly spread, so streams stay together instead of crossing at random
    rest.forEach((w, i) => {
      const src = spare.length ? spare[Math.min(spare.length - 1, Math.floor((i / rest.length) * spare.length))] : null;
      if (src && !src.gone) { src.gone = true; next.push([src, w]); }
      else next.push([src ? { x: src.x, y: src.y, r: src.r * 0.6, c: src.c } : { x: w.x + (Math.random() - 0.5) * 80, y: -20, r: 0, c: w.c }, w]);
    });
    const scroll = main.scrollTop, fly = !jump && Motion.on();
    const live = next.map(([s, w]) => {
      const sy = s.y + (w.page ? scroll : 0), dist = Math.hypot(w.x - s.x, w.y - sy), sx = s.x;
      return { key: w.key, sx, sy, sr: s.r, from: s.c, x: w.x, y: w.y, r: w.r, tx: w.x, ty: w.y, tr: w.r, c: w.c, live: w.live, page: w.page,
        t0: t + (dist < 1 ? 0 : (calm ? 0 : ((w.y - (w.page ? scroll : 0)) / innerHeight) * 260) + Math.random() * 130), ms: fly && dist > 0.5 ? 520 + Math.min(520, dist * 0.6) : fly ? 300 : 0, bend: (Math.random() - 0.5) * Math.min(120, dist * 0.3) };
    });
    // surplus dots melt into the nearest new place
    const goals = live.length ? live : [{ tx: W / 2, ty: H / 2 }];
    const dying = fly ? spare.filter((d) => !d.gone).slice(0, 700).map((d, i) => {
      const q = goals[Math.floor((i / spare.length) * goals.length)] || goals[0];
      return { key: '', dying: true, sx: d.x, sy: d.y + (q.page ? scroll : 0), sr: d.r, from: d.c, tx: q.tx, ty: q.ty, tr: 0, c: d.c, page: q.page, t0: t + Math.random() * 120, ms: 520, bend: 0 };
    }) : [];
    dots = [...dying, ...live];
    kick();
  }
  function at(d, t) {
    const k = d.ms ? Math.min(1, Math.max(0, (t - d.t0) / d.ms)) : 1, e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
    const dx = d.tx - d.sx, dy = d.ty - d.sy, len = Math.hypot(dx, dy) || 1, b = Math.sin(Math.PI * e) * d.bend;
    return { x: d.sx + dx * e - (dy / len) * b, y: d.sy + dy * e + (dx / len) * b, r: d.sr + (d.tr - d.sr) * e, k };
  }

  function draw(t) {
    g.clearRect(0, 0, W, H);
    const scroll = main.scrollTop, groups = {};
    let busy = false, alive = false;
    const near = pointer && t - lastMove < 1400 && Motion.on();
    for (const d of dots) {
      const p = at(d, t);
      if (p.k < 1) busy = true;
      else if (d.dying) continue;
      const y = p.y - top - (d.page ? scroll : 0);
      let r = p.r;
      if (y < -20 || y > H + 20 || r <= 0) continue;
      if (d.live && Motion.on()) { alive = true; r *= 1 + 0.2 * Math.sin(t / 260 + d.tx * 0.03); }
      if (near && p.k === 1) { const q = Math.hypot(p.x - pointer.x, y + top - pointer.y); if (q < 46) r *= 1 + 0.45 * (1 - q / 46) ** 2; }
      (groups[p.k > 0.45 ? d.c : d.from] ||= []).push(p.x, y, r);
    }
    for (const [c, a] of Object.entries(groups)) {
      g.fillStyle = colors[c] || colors.ink;
      g.beginPath();
      for (let i = 0; i < a.length; i += 3) { g.moveTo(a[i] + a[i + 2], a[i + 1]); g.arc(a[i], a[i + 1], a[i + 2], 0, 6.2832); }
      g.fill();
    }
    if (!busy && dots.some((d) => d.dying)) dots = dots.filter((d) => !d.dying);
    if (!busy && !alive && !near) { stop?.(); stop = null; }
  }
  function kick() {
    if (stop) return;
    if (Motion.on()) stop = Motion.loop((t) => draw(t));
    else draw(performance.now() + 1e6);
  }
  main.addEventListener('scroll', kick, { passive: true });
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; pointer = { x: e.clientX, y: e.clientY }; lastMove = performance.now(); kick(); });
  Motion.onToggle(() => { stop?.(); stop = null; kick(); });

  /** Markup of a slot. */
  const slot = (k, n, of, c, extra = '') => `<i class="d" data-k="${k}" data-n="${n}" data-of="${of}" data-c="${c}" ${extra}></i>`;
  window.Swarm = { arrange, paint, slot, get count() { return dots.length; } };
})();
