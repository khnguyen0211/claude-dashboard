// Windows: opened from their task button (zoom rectangles), glide between layouts, drag by the title bar, closed the same way.
(function () {
  const desk = document.getElementById('desk'), rects = document.getElementById('rects');
  const open = new Map(); // id → { el, x, y, w, h } in px
  const { Win } = Desk;
  const text = (t) => (typeof t === 'function' ? t() : t);
  let z = 1, route = 'home';
  const phone = () => innerWidth <= 640;
  const EASE = 'cubic-bezier(.3,1.25,.4,1)';

  function html(id) {
    const w = Win[id];
    return `<header class="tb">${pixel(w.icon)}<h2 class="tt">${H.esc(text(w.title))}</h2></header><div class="wb" tabindex="0">${w.body()}</div>${w.foot ? `<footer class="wf">${w.foot()}</footer>` : ''}`;
  }
  /** Classic Mac: a trail of outlines grows from the button to the window. */
  function zoomRects(a, b, delay = 0) {
    if (!Motion.on() || !a) return;
    for (let i = 0; i < 6; i++) {
      const r = document.createElement('i');
      rects.append(r);
      Object.assign(r.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
      const from = `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`;
      r.animate([{ transform: from, opacity: 1 }, { transform: 'none', opacity: 1, offset: 0.92 }, { transform: 'none', opacity: 0 }], { duration: 340, delay: delay + i * 32, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'both' }).finished.then(() => r.remove());
    }
  }
  const button = (r) => document.querySelector(`#tasks [data-task="${{ conversations: 'project', source: 'project', harness: 'project', start: 'start', lock: 'start' }[r] || r}"]`)?.getBoundingClientRect();

  function place(o, animate) {
    const before = o.el.isConnected && animate ? o.el.getBoundingClientRect() : null;
    if (phone()) Object.assign(o.el.style, { left: '', top: '', width: '', height: '' });
    else Object.assign(o.el.style, { left: `${o.x}px`, top: `${o.y}px`, width: `${o.w}px`, height: `${o.h}px` });
    if (!before || !Motion.on()) return;
    const r = o.el.getBoundingClientRect();
    if (Math.abs(r.left - before.left) + Math.abs(r.top - before.top) + Math.abs(r.width - before.width) + Math.abs(r.height - before.height) < 2) return;
    o.el.animate([{ transform: `translate(${before.left - r.left}px, ${before.top - r.top}px) scale(${before.width / r.width}, ${before.height / r.height})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 420, easing: EASE });
  }
  const cell = ([, x, y, w, h]) => { const W = desk.clientWidth, HH = desk.clientHeight; return { x: Math.round((x / 100) * W), y: Math.round((y / 100) * HH), w: Math.round((w / 100) * W), h: Math.round((h / 100) * HH) }; };

  /** Show the windows of a page. Shared ones glide; new ones zoom from the task button; the others shrink into it. */
  function show(r, { instant = false } = {}) {
    route = r;
    const layout = Desk.layout(r), ids = layout.map((l) => l[0]), from = button(r);
    for (const [id, o] of open) {
      if (ids.includes(id)) continue;
      open.delete(id);
      if (!Motion.on() || instant) { o.el.remove(); continue; }
      o.el.inert = true;
      o.el.classList.add('leaving');
      o.el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(26px) scale(.94)', opacity: 0 }], { duration: 170, easing: 'ease-in', fill: 'forwards' }).finished.then(() => o.el.remove());
    }
    layout.forEach((l, i) => {
      const id = l[0], g = cell(l);
      let o = open.get(id);
      if (o) { Object.assign(o, g); place(o, true); fill(id); }
      else {
        const el = document.createElement('section');
        el.className = 'win';
        el.dataset.win = id;
        el.setAttribute('aria-label', text(Win[id].title));
        el.innerHTML = html(id);
        desk.append(el);
        o = { el, ...g };
        open.set(id, o);
        place(o, false);
        if (Motion.on() && !instant) {
          const b = el.getBoundingClientRect(), delay = i * 90;
          if (b.top < innerHeight) zoomRects(from, b, delay);
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: delay + 330, fill: 'backwards' });
          reveal(el, delay + 330);
        }
      }
      if (phone()) desk.append(o.el);
    });
    focus(ids[0]);
    desk.scrollTop = 0;
    Motion.count(desk);
  }
  /** Contents print line by line, top to bottom. */
  function reveal(el, delay) {
    [...el.querySelectorAll('.lim, .line, tbody tr, .fi, .tip, .turn, .acts, .cols > div, .launch button, .soon > div, .file li, .tree li, .sums > div')].slice(0, 40).forEach((n, i) => n.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 160, delay: delay + i * 24, easing: 'steps(4)', fill: 'backwards' }));
  }
  function fill(id) {
    const o = open.get(id);
    if (!o) return;
    const y = o.el.querySelector('.wb')?.scrollTop || 0;
    o.el.innerHTML = html(id);
    o.el.querySelector('.wb').scrollTop = y;
  }
  function focus(id) {
    for (const [k, o] of open) o.el.classList.toggle('front', k === id);
    const o = open.get(id);
    if (o) o.el.style.zIndex = ++z;
  }

  let drag = null;
  desk.addEventListener('pointerdown', (e) => {
    const w = e.target.closest('.win');
    if (!w) return;
    focus(w.dataset.win);
    if (phone() || !e.target.closest('.tb') || e.button) return;
    const o = open.get(w.dataset.win);
    drag = { o, dx: e.clientX - o.x, dy: e.clientY - o.y };
    w.setPointerCapture(e.pointerId);
    w.classList.add('drag');
  });
  desk.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const o = drag.o;
    o.x = Math.max(-o.w + 90, Math.min(desk.clientWidth - 90, e.clientX - drag.dx));
    o.y = Math.max(0, Math.min(desk.clientHeight - 40, e.clientY - drag.dy));
    place(o, false);
    document.body.classList.add('messy');
  });
  const drop = () => { drag?.o.el.classList.remove('drag'); drag = null; };
  desk.addEventListener('pointerup', drop);
  desk.addEventListener('pointercancel', drop);
  // double click on a title: this window fills the desktop, again: back to its place
  desk.addEventListener('dblclick', (e) => {
    const w = e.target.closest('.tb')?.closest('.win');
    if (!w || phone()) return;
    const o = open.get(w.dataset.win), full = o.w >= desk.clientWidth - 2;
    Object.assign(o, full ? cell(Desk.layout(route).find((l) => l[0] === w.dataset.win)) : { x: 0, y: 0, w: desk.clientWidth, h: desk.clientHeight });
    place(o, true);
  });
  function tidy(animate = true) {
    document.body.classList.remove('messy');
    Desk.layout(route).forEach((l) => { const o = open.get(l[0]); if (o) { Object.assign(o, cell(l)); place(o, animate); } });
    focus(Desk.layout(route)[0][0]);
  }
  addEventListener('resize', () => tidy(false));
  window.Wm = { show, fill, focus, tidy, zoomRects, button, get ids() { return [...open.keys()]; }, el: (id) => open.get(id)?.el };
})();
