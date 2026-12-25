// The one time axis. Range = [now + a, now + b]; a spring moves it, so a page change, a zoom or a drag are all the same
// motion. Elements inside a .track carry data-t (and data-t2 for a span) in ms and are placed from the range.
(function () {
  const { HOUR, DAY } = CAD.time;
  const SCALES = {
    '12h': [-7 * HOUR, 5 * HOUR],
    '2d': [-1.4 * DAY, 0.6 * DAY],
    '10d': [-5.2 * DAY, 4.8 * DAY],
    '3w': [-14 * DAY, 7 * DAY],
  };
  const STEPS = [
    [HOUR / 4, 'time'], [HOUR, 'time'], [2 * HOUR, 'time'], [6 * HOUR, 'time'], [DAY, 'day'], [2 * DAY, 'day'], [7 * DAY, 'day'],
  ];
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');
  const now = () => TimeFacts.now().date.getTime();
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  let left = 0, width = 1, scalesEnd = 0, items = [], rows = [], scale = '10d', colors = {}, showNow = true;

  const range = Motion.spring({ x: SCALES['10d'], stiffness: 95, damping: 19, onUpdate: place });
  const X = (t) => ((t - now() - range.value[0]) / (range.value[1] - range.value[0])) * width;
  const T = (x) => now() + range.value[0] + (x / width) * (range.value[1] - range.value[0]);

  function measure() {
    const tr = document.querySelector('#cover .track, #main .track');
    const host = tr && tr.offsetParent !== null ? tr.getBoundingClientRect() : null;
    left = host ? host.left : 0;
    width = host ? host.width : innerWidth;
    scalesEnd = $('scales').offsetWidth ? $('scales').offsetWidth + 16 : 0;
    colors = { ink: css('--ink'), mut: css('--mut'), line: css('--line'), acc: css('--acc') };
  }

  function collect() {
    const root = $('cover').childElementCount ? $('cover') : $('main');
    items = [...root.querySelectorAll('.track [data-t]')].map((el) => ({ el, t: +el.dataset.t, t2: el.dataset.t2 ? +el.dataset.t2 : null, stick: el.querySelector('.stick') }));
    // clips that share a row give each other room (a title shows only when it fits after the previous clip)
    rows = [...root.querySelectorAll('.track [data-row]')].reduce((m, el) => {
      const k = el.dataset.row;
      (m[k] ||= []).push(el);
      return m;
    }, {});
    rows = Object.values(rows).map((r) => r.sort((a, b) => a.dataset.t - b.dataset.t));
    refresh();
  }
  function refresh() { measure(); place(); }

  function place() {
    if (!width) return;
    for (const { el, t, t2, stick } of items) {
      const x = X(t);
      el.style.transform = `translateX(${x.toFixed(1)}px)`;
      if (t2 !== null) {
        const w = X(t2) - x;
        el.style.width = `${Math.max(3, w).toFixed(1)}px`;
        const seen = Math.min(width, x + w) - Math.max(0, x);
        el.classList.toggle('narrow', seen < 150);
        el.classList.toggle('tiny', seen < 46);
        if (stick) stick.style.transform = `translateX(${Math.max(0, -x).toFixed(1)}px)`;
      }
    }
    for (const r of rows)
      r.forEach((el, i) => {
        const x = X(+el.dataset.t), px = r[i - 1] ? X(+r[i - 1].dataset.t) : -40;
        const room = x - px - 6, w = Math.max(14, Math.min(room, 290));
        el.style.width = `${w.toFixed(1)}px`;
        el.style.transform = `translateX(${(x - w).toFixed(1)}px)`;
        el.classList.toggle('tiny', room < 74);
      });
    drawRuler();
    const nx = left + X(now());
    const vis = showNow && nx >= left - 1 && nx <= left + width + 1;
    $('now').style.opacity = vis ? 1 : 0;
    $('now').style.transform = `translateX(${nx.toFixed(1)}px)`;
    document.body.classList.toggle('panned', !Object.values(SCALES).some((s) => Math.abs(s[0] - range.target[0]) < HOUR / 2) && !place.home);
  }

  function drawRuler() {
    const c = $('ruler-c'), box = c.parentElement.getBoundingClientRect();
    if (!box.width) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (c.width !== Math.round(box.width * dpr) || c.height !== Math.round(box.height * dpr)) { c.width = Math.round(box.width * dpr); c.height = Math.round(box.height * dpr); }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, box.width, box.height);
    g.font = '500 13px Barlow, sans-serif';
    g.textBaseline = 'alphabetic';
    const per = (ms) => (ms / (range.value[1] - range.value[0])) * width;
    const H = box.height;
    const major = STEPS.find(([s, k]) => per(s) >= (k === 'time' ? 62 : 74)) || STEPS.at(-1);
    const minor = [HOUR / 12, HOUR / 4, HOUR, 6 * HOUR, DAY].find((s) => per(s) >= 7) || DAY;
    const t0 = T(0), t1 = T(width);
    const base = new Date(t0); base.setHours(0, 0, 0, 0);
    for (let t = base.getTime(); t <= t1; t += minor) {
      const x = X(t);
      if (x < 0) continue;
      g.fillStyle = colors.line;
      g.fillRect(left + x, H - 6, 1, 6);
    }
    for (let t = base.getTime(); t <= t1; t += major[0]) {
      const x = X(t);
      if (x < -60) continue;
      const d = new Date(t), midnight = d.getHours() === 0 && d.getMinutes() === 0;
      const label = midnight || major[1] === 'day' ? `${WD[d.getDay()]} ${d.getDate()}${d.getDate() === 1 ? ` ${MO[d.getMonth()]}` : ''}` : `${pad(d.getHours())}:${pad(d.getMinutes())}`;
      if (x >= 0) { g.fillStyle = colors.mut; g.fillRect(left + x, H - 13, 1, 13); }
      if (x < -1 || x > width - 34 || left + x < scalesEnd) continue;
      const near = Math.abs(x - X(now()));
      g.globalAlpha = x > X(now()) - 44 && near < 66 ? 0 : 1;
      g.fillStyle = midnight ? colors.ink : colors.mut;
      g.fillText(label, left + x + 5, H - 12);
      g.globalAlpha = 1;
    }
  }

  function set(name, jump) {
    scale = name;
    range[jump ? 'jump' : 'set'](SCALES[name] || name);
    document.querySelectorAll('#scales [data-scale]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.scale === scale));
  }
  /** Zoom around a screen x, keeping the time under it still. */
  function zoom(f, px) {
    const [a, b] = range.target, k = px / width, at = a + (b - a) * k;
    const span = Math.max(3 * HOUR, Math.min(30 * DAY, (b - a) * f));
    scale = '';
    range.set([at - span * k, at + span * (1 - k)]);
    document.querySelectorAll('#scales [data-scale]').forEach((x) => x.setAttribute('aria-pressed', false));
  }

  // drag = pan, ctrl/shift + wheel over a lane = zoom, move = read the time under the pointer
  let drag = null;
  addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.track, #ruler-c') || e.target.closest('button, a') || e.button) return;
    drag = { x: e.clientX, r: [...range.value] };
    document.body.classList.add('dragging');
  });
  addEventListener('pointermove', (e) => {
    if (drag) {
      const d = ((drag.x - e.clientX) / width) * (drag.r[1] - drag.r[0]);
      scale = '';
      range.jump([drag.r[0] + d, drag.r[1] + d]);
      document.querySelectorAll('#scales [data-scale]').forEach((x) => x.setAttribute('aria-pressed', false));
    }
    const over = e.pointerType === 'mouse' && e.target.closest?.('.track, #ruler-c') && !$('cover').childElementCount;
    const c = $('cursor');
    c.style.opacity = over && e.clientX > left ? 1 : 0;
    if (over) {
      const d = new Date(T(e.clientX - left));
      c.style.transform = `translateX(${e.clientX}px)`;
      c.firstChild.textContent = `${WD[d.getDay()]} ${d.getDate()} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
      c.classList.toggle('flip', e.clientX > innerWidth - 130);
    }
  });
  addEventListener('pointerup', () => { drag = null; document.body.classList.remove('dragging'); });
  addEventListener('pointercancel', () => { drag = null; document.body.classList.remove('dragging'); });
  addEventListener('wheel', (e) => {
    if (!e.target.closest('.track, #ruler') || !(e.ctrlKey || e.shiftKey)) return;
    e.preventDefault();
    zoom((e.deltaY || e.deltaX) > 0 ? 1.18 : 0.85, e.clientX - left);
  }, { passive: false });
  addEventListener('resize', refresh);
  document.fonts?.ready.then(refresh);
  const label = (t) => { $('now').firstChild.textContent = `${t.hh}:${t.mm}`; };
  label(TimeFacts.now());
  TimeFacts.onTick((t) => { label(t); place(); });

  window.Axis = { set, zoom, collect, refresh, SCALES, X, now, showNow: (v) => { showNow = v; }, get left() { return left; }, get width() { return width; } };
})();
