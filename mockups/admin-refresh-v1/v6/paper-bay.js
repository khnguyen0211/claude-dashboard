// The bay of v6: sheets of cut paper, each throwing its shadow on the one behind. Locked: two cliffs stand close together and
// the sun only shows through the gap. Unlocked: the cliffs part, the sun climbs to the height of the hour, and one boat
// sails out for every Claude Code session that is running. Every sheet is cut once (off screen) and then only slides, so the
// movement is cheap. Exposes window.Bay.
(function () {
  const rnd = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const noise = (x, s) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return rnd(i + s) * (1 - u) + rnd(i + 1 + s) * u; };
  const io = Stage.EASE.io, part = (x, a, b) => io(Math.min(1, Math.max(0, (x - a) / (b - a))));

  const DAY = [
    [0, { sky: '#3f638f', r1: '#4d739f', r2: '#6289b2', r3: '#7f9fc2', sun: '#fff0bf', k1: '#7d9dc0', k2: '#51759f', k3: '#2f5480', k4: '#1b3a63', sea: '#6b91b8', wave: '#4d759f', sail: '#f3e6c8', cloud: '#5d82ab', night: 1 }],
    [5.6, { sky: '#e8a0a0', r1: '#efb2a4', r2: '#f6c6ab', r3: '#fbdcbc', sun: '#ee4f3a', k1: '#d29aa6', k2: '#9c7494', k3: '#5f5682', k4: '#363c66', sea: '#f0bfae', wave: '#c78f9f', sail: '#fff3dc', cloud: '#f4c3b4', night: 0.2 }],
    [8.5, { sky: '#9fd3da', r1: '#b4dedf', r2: '#cbe8e2', r3: '#e2f1e4', sun: '#f2643d', k1: '#92c6c6', k2: '#4d9d9f', k3: '#1f7276', k4: '#0d4d55', sea: '#c4e5e0', wave: '#7fbfc0', sail: '#fff8e6', cloud: '#f2faf5', night: 0 }],
    [15, { sky: '#93cdd8', r1: '#abd9dd', r2: '#c6e5df', r3: '#e3f1dd', sun: '#f0603a', k1: '#8cc3c4', k2: '#48999b', k3: '#1c6e72', k4: '#0b4a52', sea: '#bfe3de', wave: '#78bbbd', sail: '#fff8e6', cloud: '#f4fbf5', night: 0 }],
    [17.6, { sky: '#ef9a80', r1: '#f4ad8b', r2: '#f9c49c', r3: '#fddcb4', sun: '#d9382a', k1: '#cf8f97', k2: '#93688a', k3: '#574f7c', k4: '#30365f', sea: '#f6bd9d', wave: '#c4858f', sail: '#fff1d6', cloud: '#fbc9a8', night: 0.1 }],
    [20, { sky: '#3f638f', r1: '#4d739f', r2: '#6289b2', r3: '#7f9fc2', sun: '#fff0bf', k1: '#7d9dc0', k2: '#51759f', k3: '#2f5480', k4: '#1b3a63', sea: '#6b91b8', wave: '#4d759f', sail: '#f3e6c8', cloud: '#5d82ab', night: 1 }],
  ];
  const NIGHT = [
    [0, { sky: '#0c1a38', r1: '#122549', r2: '#1a325d', r3: '#254274', sun: '#f7e3a1', k1: '#294a75', k2: '#1c3659', k3: '#122543', k4: '#0a162b', sea: '#1c3a62', wave: '#142b4c', sail: '#e9b04e', cloud: '#16294d', night: 1 }],
    [5.6, { sky: '#3a2350', r1: '#552c58', r2: '#7a395c', r3: '#a54d5a', sun: '#ff7a4d', k1: '#6b4468', k2: '#46305a', k3: '#2a2347', k4: '#171833', sea: '#7a4460', wave: '#4c3154', sail: '#ffc56e', cloud: '#5f305a', night: 0.5 }],
    [8.5, { sky: '#0f3b4b', r1: '#164b5a', r2: '#1f5f6b', r3: '#2f7a80', sun: '#ff7a4a', k1: '#2c6b74', k2: '#1c4f5b', k3: '#113743', k4: '#0a222d', sea: '#1f5a66', wave: '#15434f', sail: '#ffd08a', cloud: '#1a5260', night: 0 }],
    [15, { sky: '#113449', r1: '#1b4557', r2: '#2a5b67', r3: '#4a7a77', sun: '#ff6b3d', k1: '#2b6470', k2: '#1c4a59', k3: '#113342', k4: '#0a202c', sea: '#23566a', wave: '#163f50', sail: '#ffcf85', cloud: '#1f4b5c', night: 0 }],
    [17.6, { sky: '#3b2148', r1: '#5e2c4c', r2: '#8c3d4b', r3: '#c05a48', sun: '#ff5a36', k1: '#723f5c', k2: '#492e52', k3: '#2a2142', k4: '#16162e', sea: '#86424f', wave: '#502f4e', sail: '#ffc56e', cloud: '#692f4e', night: 0.2 }],
    [20, { sky: '#0c1a38', r1: '#122549', r2: '#1a325d', r3: '#254274', sun: '#f7e3a1', k1: '#294a75', k2: '#1c3659', k3: '#122543', k4: '#0a162b', sea: '#1c3a62', wave: '#142b4c', sail: '#e9b04e', cloud: '#16294d', night: 1 }],
  ];

  let grain;
  function paper(g, W, H2) { // fibres of the sheet, very light
    if (!grain) { grain = document.createElement('canvas'); grain.width = grain.height = 256; const q = grain.getContext('2d'), d = q.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const x = 128 + (Math.random() - 0.5) * 120; d.data[i] = d.data[i + 1] = d.data[i + 2] = x; d.data[i + 3] = 16; } q.putImageData(d, 0, 0); }
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = g.createPattern(grain, 'repeat'); g.fillRect(0, 0, W, H2); g.globalCompositeOperation = 'source-over';
  }
  /** Limestone towers: steep sides, round heads, a few ledges. list = [middle, width, height] in parts of the frame. */
  function karst(list, w, h, base, seed) {
    const p = new Path2D(), at = (x) => { let y = 0; for (const [c, tw, th] of list) { const d = Math.abs((x / w - c) / (tw / 2)); if (d < 1.12) { const s = Math.pow(Math.max(0, 1 - Math.pow(d, 2.7)), 0.55); y = Math.max(y, th * h * s * (0.93 + 0.1 * noise(x / (w * 0.018), seed) + 0.05 * noise(x / (w * 0.006), seed + 9))); } } return y ? base - y : h * 1.5; }; // no tower here: the sheet ends
    p.moveTo(-w, h * 1.5);
    for (let x = -w; x <= w * 2; x += 3) p.lineTo(x, at(x));
    p.lineTo(w * 2, h * 1.5);
    p.closePath();
    return p;
  }
  function waves(w, h, y, a, len, ph) { const p = new Path2D(); p.moveTo(-w * 0.2, h * 1.4); p.lineTo(-w * 0.2, y); const n = Math.ceil((w * 1.4) / len); for (let i = 0; i < n; i++) { const x = -w * 0.2 + i * len + ph; p.quadraticCurveTo(x + len * 0.5, y - a, x + len, y); } p.lineTo(w * 1.2, h * 1.4); p.closePath(); return p; }

  const UP = 0.35; // room above the frame, so tall cliffs stay whole when a sheet slides down
  let sheets = null, key = '';
  /** Cuts one sheet: its outline in one colour with the shadow it throws, on its own canvas (wider than the frame, to slide). */
  function cut(o, v, path, colour, blur, detail) {
    const c = document.createElement('canvas'), m = o.wide ? 0.55 : 0.08;
    c.width = Math.ceil(v.w * (1 + m * 2) * v.s);
    c.height = Math.ceil(v.h * (1 + UP) * v.s);
    const g = c.getContext('2d');
    g.setTransform(v.s, 0, 0, v.s, v.w * m * v.s, v.h * UP * v.s);
    g.shadowColor = v.dark ? 'rgba(0,4,14,.62)' : 'rgba(8,38,52,.36)'; g.shadowBlur = blur * v.s; g.shadowOffsetY = -blur * 0.1 * v.s; g.shadowOffsetX = blur * 0.22 * v.s;
    g.fillStyle = colour;
    g.fill(path);
    g.shadowColor = 'transparent';
    detail?.(g);
    g.save(); g.clip(path); g.strokeStyle = v.dark ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.38)'; g.lineWidth = 2; g.stroke(path); g.restore(); // the cut edge catches the light
    g.setTransform(1, 0, 0, 1, 0, 0);
    paper(g, c.width, c.height);
    return { c, m };
  }
  const put = (ctx, v, sheet, dx = 0, dy = 0, alpha = 1) => { ctx.globalAlpha = alpha; ctx.drawImage(sheet.c, (-sheet.m * v.w + dx), dy - v.h * UP, sheet.c.width / v.s, sheet.c.height / v.s); ctx.globalAlpha = 1; };
  /** A second, smaller cut glued on the cliff: gives the rock its body. */
  const ledge = (list, colour, w, h, base, seed, u, side) => (g) => {
    for (const [f, k] of [[0.8, 0.45], [0.55, 1]]) { g.save(); g.shadowColor = 'rgba(4,24,34,.3)'; g.shadowBlur = 9 * u; g.shadowOffsetX = 2 * u; g.fillStyle = Stage.mixHex(colour[0], colour[1], k * 0.62); g.fill(karst(list.map(([c, tw, th], i) => [c + side * tw * (1 - f) * 0.3, tw * f, th * f * (0.92 + 0.12 * rnd(seed + i))]), w, h, base, seed + f * 40)); g.restore(); }
  };

  function build(v, C, sea) {
    const { w, h } = v, band = v.mode === 'band', u = Math.min(1.25, Math.max(0.5, h / 800)), tall = w < h;
    const wide = { wide: true }, k = tall ? 1.55 : 1;
    const far = karst([[0.06, 0.13 * k, 0.17], [0.17, 0.09 * k, 0.25], [0.3, 0.1 * k, 0.13], [0.41, 0.06 * k, 0.19], [0.66, 0.08 * k, 0.15], [0.77, 0.1 * k, 0.24], [0.9, 0.13 * k, 0.16]], w, h, sea, 3);
    const ML = [[-0.02, 0.17 * k, 0.36], [0.115, 0.13 * k, 0.27], [0.215, 0.075 * k, 0.15]], MR = [[1.02, 0.18 * k, 0.4], [0.885, 0.12 * k, 0.3], [0.79, 0.08 * k, 0.17]], midL = karst(ML, w, h, sea + h * 0.06, 21), midR = karst(MR, w, h, sea + h * 0.06, 33);
    const low = tall ? 0.62 : 1, NL = [[-0.09, 0.27 * k, 0.6 * low], [0.045, 0.12 * k, 0.35 * low], [-0.4, 0.46, 0.74 * low]], NR = [[1.08, 0.25 * k, 0.66 * low], [0.955, 0.11 * k, 0.31 * low], [1.4, 0.46, 0.78 * low]], nearL = karst(NL, w, h, sea + h * 0.14, 47), nearR = karst(NR, w, h, sea + h * 0.14, 61);
    const cloud = new Path2D();
    for (const [x, y, s] of [[0.2, 0.36, 1], [0.8, 0.27, 1.25], [0.66, 0.44, 0.7]]) { const L = 0.075 * s * Math.max(w, 700), t = 0.016 * s * 800 * u; cloud.roundRect(x * w - L, y * h, L * 2, t, t); cloud.roundRect(x * w - L * 0.45, y * h - t * 0.86, L * 1.15, t, t); cloud.roundRect(x * w - L * 0.7, y * h + t * 0.86, L * 0.95, t, t); }
    const ring = (r) => { const p = new Path2D(); p.arc(w / 2, h / 2, r, 0, 7); return p; };
    const S = Math.min(w * 0.12, h * 0.108);
    return {
      S, u,
      rings: [[S * 4.3, C.r1], [S * 2.95, C.r2], [S * 1.9, C.r3]].map(([r, c]) => cut(wide, v, ring(r), c, 16 * u)), sun: cut(wide, v, ring(S), C.sun, 14 * u),
      cloud: band ? null : cut({}, v, cloud, C.cloud, 10 * u), far: cut({}, v, far, C.k1, 14 * u), sea1: cut({}, v, waves(w, h, sea, 3 * u, 62 * u, 0), C.sea, 9 * u),
      midL: cut(wide, v, midL, C.k2, 18 * u, ledge(ML, [C.k2, C.k3], w, h, sea + h * 0.06, 5, u, -1)), midR: cut(wide, v, midR, C.k2, 18 * u, ledge(MR, [C.k2, C.k3], w, h, sea + h * 0.06, 15, u, 1)), sea2: cut({}, v, waves(w, h, sea + h * 0.055, 6 * u, 92 * u, 20), Stage.mixHex(C.sea, C.wave, 0.5), 10 * u),
      nearL: cut(wide, v, nearL, C.k3, 26 * u, ledge(NL, [C.k3, C.k4], w, h, sea + h * 0.14, 25, u, -1)), nearR: cut(wide, v, nearR, C.k3, 26 * u, ledge(NR, [C.k3, C.k4], w, h, sea + h * 0.14, 35, u, 1)), sea3: cut({}, v, waves(w, h, sea + h * 0.125, 9 * u, 128 * u, 50), C.wave, 12 * u), sea4: cut({}, v, waves(w, h, sea + h * 0.2, 11 * u, 150 * u, 10), Stage.mixHex(C.wave, C.k2, 0.45), 12 * u),
    };
  }
  /** A junk with three ribbed sails; at night a lantern. */
  function boat(ctx, x, y, s, C, dark, flip) {
    ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -s : s, s);
    ctx.shadowColor = dark ? 'rgba(0,4,14,.6)' : 'rgba(8,38,52,.35)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 3;
    const sail = (px, wd, ht, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(px, -12); ctx.lineTo(px + 2, -12 - ht); ctx.quadraticCurveTo(px + wd * 1.2, -12 - ht * 0.72, px + wd, -14); ctx.closePath(); ctx.fill(); ctx.save(); ctx.shadowColor = 'transparent'; ctx.clip(); ctx.strokeStyle = 'rgba(60,25,10,.28)'; ctx.lineWidth = 1; for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(px - 2, -12 - (ht * i) / 6); ctx.lineTo(px + wd * 1.2, -13 - ((ht * i) / 6) * 0.86); ctx.stroke(); } ctx.restore(); };
    sail(-27, 20, 38, C.sail); sail(-6, 28, 58, C.sail); sail(25, 13, 27, C.sail);
    ctx.fillStyle = dark ? '#160f1c' : '#5a2a22'; ctx.beginPath(); ctx.moveTo(-40, -13); ctx.quadraticCurveTo(-32, 5, -20, 6); ctx.lineTo(24, 6); ctx.quadraticCurveTo(38, 3, 44, -15); ctx.quadraticCurveTo(20, -8, -40, -13); ctx.fill();
    if (C.night > 0.5 || dark) { ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 0; ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.arc(36, -20, 3.4, 0, 7); ctx.fill(); }
    ctx.restore();
  }

  window.Bay = Stage.make({
    ms: { intro: 1500, open: 3300, pulse: 4200 },
    draw(ctx, v) {
      const { w, h } = v, band = v.mode === 'band', C = Stage.at(v.dark ? NIGHT : DAY, v.hour), shoreY = band ? h : (Bay.shore?.() ?? h), sea = band ? h * 0.72 : Math.min(shoreY - h * 0.16, h * (v.open > 0.001 ? 0.62 : 0.68));
      const seaAt = Bay.sea ??= sea; // the horizon glides between the locked and the open frame
      const line = v.moving && Math.abs(sea - seaAt) > 0.5 ? seaAt + (sea - seaAt) * 0.12 : sea;
      Bay.sea = line;
      const id = [w, h, v.s, v.dark, v.mode, Math.round(v.hour * 60)].join();
      if (id !== key) { sheets = build(v, C, h * 0.62); key = id; }
      const A = sheets, dy = line - h * 0.62, o = v.open, i = 1 - Stage.EASE.out(v.intro), up = (d) => i * d * h * 0.05 + dy;
      ctx.fillStyle = C.sky;
      ctx.fillRect(0, 0, w, h);
      // the sun: only low in the gap while locked, then up to the height of the hour
      const day = v.hour >= 5.5 && v.hour < 18.5, f = day ? (v.hour - 5.5) / 13 : ((v.hour + 5.5) % 24) / 11, alt = Math.sin(Math.PI * f), climb = part(o, 0.18, 1), sx = w * (0.5 + (f - 0.5) * 0.3 * climb), low = line - A.S * 0.55, clear = band ? A.S * 1.2 : (Bay.clear?.() ?? 0) + A.S * 1.12, top = Math.max(band ? 0 : clear * climb, low - alt * h * 0.27 * climb); // it never touches the clock
      A.rings.forEach((r, n) => { const s = 0.62 + 0.38 * part(o, 0.1 + n * 0.1, 0.8 + n * 0.1); ctx.save(); ctx.translate(sx, top); ctx.scale(s, s); ctx.translate(-w / 2, -h / 2); put(ctx, v, r); ctx.restore(); });
      ctx.save(); ctx.translate(sx - w / 2, top - h / 2); put(ctx, v, A.sun); ctx.restore();
      if (C.night > 0.4) { ctx.fillStyle = v.dark ? '#f7e3a1' : '#fff6d6'; for (let n = 0; n < 46; n++) { ctx.globalAlpha = (C.night - 0.4) * (0.4 + rnd(n + 3)); ctx.beginPath(); ctx.arc(rnd(n) * w, rnd(n + 70) * h * 0.42, 0.7 + rnd(n + 9), 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
      const gap = part(o, 0, 0.72), gap2 = part(o, 0.06, 0.86);
      if (A.cloud) put(ctx, v, A.cloud, (1 - gap2) * -w * 0.03, i * -20, 0.35 + 0.65 * gap2);
      put(ctx, v, A.far, 0, up(0.5));
      put(ctx, v, A.sea1, 0, up(0.7));
      const fleet = band ? 3 : P.running().length, sway = Math.sin(Math.PI * v.pulse) * 16;
      const sail = (n) => { if (n >= fleet || o < 0.35) return; const [x, y, s, fl] = [[0.63, 0.74, 1.05, 0], [0.36, 0.5, 0.74, 1], [0.49, 0.25, 0.46, 0]][n], deep = Math.min(h * 0.21, (band ? h : shoreY) - line), g = part(o, 0.4 + n * 0.06, 1), k = band ? h / 420 : A.u * (w < 700 ? 0.72 : 1.18); boat(ctx, w * (0.5 + (x - 0.5) * (0.12 + 0.88 * g)) + sway * s * (fl ? -1 : 1), line + deep * (0.06 + (y - 0.06) * g) + 4, s * k * (0.35 + 0.65 * g), C, v.dark, fl); };
      put(ctx, v, A.midL, (1 - gap2) * w * 0.2, up(0.9)); put(ctx, v, A.midR, (1 - gap2) * -w * 0.2, up(0.9));
      put(ctx, v, A.sea2, sway * 0.4, up(1.1)); sail(2);
      put(ctx, v, A.nearL, (1 - gap) * w * (w < h ? 0.12 : 0.27), up(1.5)); put(ctx, v, A.nearR, (1 - gap) * -w * (w < h ? 0.12 : 0.27), up(1.5));
      sail(1); put(ctx, v, A.sea3, -sway * 0.7, up(1.7)); sail(0); put(ctx, v, A.sea4, sway, up(2));
    },
  });
})();
