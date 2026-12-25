// One behaviour for every version: paint, arrive, glide, tick, keyboard. A version calls
//   App.mount({ home(s, locked), frame(page, body, s), pages: { home, accounts, … }, scene })
// scene = { mount(host, s), update(s), leave() } — the built picture of the homepage; it plays once, then rests.
// Motion rules (owner's notes): content arrives top to bottom once; what stays on screen glides from its old place
// (data-flip); figures and bars run up once; nothing loops in the background; `m` and reduced motion stop everything.
(function () {
  const EASE = 'cubic-bezier(.2,.8,.2,1)', root = () => document.getElementById('app'), st = P.st;
  let cfg, last, shown = null, target = 'start';
  const isHome = (p) => p === 'lock' || p === 'start';

  function html(s) {
    return isHome(s.page) ? cfg.home(s, s.page === 'lock') : cfg.frame(s.page, cfg.pages[s.page](s), s);
  }
  const boxes = () => new Map([...root().querySelectorAll('[data-flip], tr[data-key]')].map((e) => [e.dataset.flip || e.dataset.key, e.getBoundingClientRect()]));

  /** What was on screen before moves from its old place: rows after sorting, the menu marker, the clock on unlock. */
  function glide(old) {
    if (!Mock.motion()) return;
    for (const e of root().querySelectorAll('[data-flip], tr[data-key]')) {
      const a = old.get(e.dataset.flip || e.dataset.key), b = e.getBoundingClientRect();
      if (!a || !b.width || !a.width) continue;
      const dx = a.left - b.left, dy = a.top - b.top, row = e.matches('tr'), sx = row ? 1 : a.width / b.width, sy = row ? 1 : a.height / b.height;
      if (Math.abs(dx) + Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01 && Math.abs(sy - 1) < 0.01) continue;
      const k = e.dataset.flip === 'clock' ? sy : null;
      e.style.transformOrigin = '0 0';
      e.animate([{ transform: `translate(${row ? 0 : dx}px,${dy}px) scale(${k ?? sx},${k ?? sy})` }, { transform: 'none' }], { duration: k ? 900 : 340, easing: k ? 'cubic-bezier(.22,1,.36,1)' : EASE });
    }
  }
  /** Blocks arrive by their place on the screen, figures run up, bars fill. */
  function arrive() {
    const el = root();
    el.classList.remove('arrive');
    if (!Mock.motion()) return;
    void el.offsetWidth;
    el.classList.add('arrive');
    clearTimeout(arrive.t);
    arrive.t = setTimeout(() => el.classList.remove('arrive'), 1900);
    for (const e of el.querySelectorAll('[data-in], [data-in] tbody tr, [data-in] li')) {
      const r = e.getBoundingClientRect();
      if (r.top > innerHeight || r.bottom < 0) continue;
      const inner = !e.matches('[data-in]');
      e.animate([{ opacity: 0, transform: inner ? 'none' : 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: inner ? 380 : 520, delay: (r.top / innerHeight) * 420 + (r.left / innerWidth) * 90 + (inner ? 90 : 0), easing: EASE, fill: 'backwards' });
    }
    for (const e of el.querySelectorAll('[data-n]')) {
      const end = +e.dataset.n, dec = (e.dataset.n.split('.')[1] || '').length, t0 = performance.now() + 140;
      (function run(t) {
        const f = Math.min(1, Math.max(0, (t - t0) / 900));
        e.textContent = P.num((end * (1 - Math.pow(1 - f, 3))).toFixed(dec));
        if (f < 1 && e.isConnected) requestAnimationFrame(run);
      })(performance.now());
    }
  }

  function paint({ enter = false } = {}) {
    const old = boxes(), keep = [...document.querySelectorAll('[data-keep]')].map((e) => [e.dataset.keep, e.scrollTop]);
    const f = document.activeElement?.matches?.('[data-q]') ? [document.activeElement.selectionStart] : null;
    root().innerHTML = html(last);
    root().dataset.page = last.page;
    if (!enter) for (const [k, y] of keep) { const e = document.querySelector(`[data-keep="${k}"]`); if (e) e.scrollTop = y; }
    if (f) { const i = document.querySelector('[data-q]'); i?.focus(); i?.setSelectionRange(f[0], f[0]); }
    // the scene survives between locked and unlocked: the same picture goes on
    const host = root().querySelector('[data-scene]');
    if (host) cfg.scene?.mount(host, last, enter);
    else cfg.scene?.leave();
    if (enter) arrive();
    glide(old);
  }

  function mount(c) {
    cfg = c;
    Mock.onChange((s) => {
      last = s;
      document.title = isHome(s.page) ? 'Workspace' : `${P.title(s.page)} · Workspace`;
      const moved = shown !== s.page;
      if (moved || !s.overlay) paint({ enter: moved });
      shown = s.page;
      const o = document.getElementById('overlay');
      o.innerHTML = s.overlay ? `<div class="veil" data-close></div>${Overlays[s.overlay]()}` : '';
      root().inert = !!s.overlay;
      if (s.overlay) o.querySelector('input, [data-switch-go]')?.focus();
    });
    Mock.start();
    Time.onTick(tick);
  }

  function tick() {
    if (document.hidden) return;
    const d = Time.facts().digits;
    document.querySelectorAll('[data-clock]').forEach((c) => {
      c.querySelectorAll('.dg').forEach((g, i) => {
        if (g.dataset.v === d[i]) return;
        g.dataset.v = d[i];
        const was = g.lastElementChild, now = document.createElement('i');
        now.textContent = d[i];
        g.append(now);
        if (!Mock.motion()) return was.remove();
        now.animate([{ transform: 'translateY(55%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: EASE });
        was.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-55%)', opacity: 0 }], { duration: 320, easing: EASE, fill: 'forwards' }).finished.then(() => was.remove(), () => was.remove());
      });
    });
    document.querySelectorAll('[data-left]').forEach((e) => { const t = Fmt.left(+e.dataset.left); if (e.textContent !== t) e.textContent = t; });
    if (last && root().querySelector('[data-scene]')) cfg.scene?.update?.(last);
  }

  /** Windows Hello (the mockup answers by itself after a second), then the page that was asked for. */
  function unlock(to) {
    target = to || 'start';
    document.querySelectorAll('[data-unlock]').forEach((b) => (b.disabled = true));
    root().classList.add('asking');
    document.querySelectorAll('[data-hello]').forEach((e) => (e.textContent = _('Waiting for Windows Hello…', 'Đang chờ Windows Hello…')));
    setTimeout(() => { root().classList.remove('asking'); Mock.go(target); }, Mock.motion() ? 1100 : 200);
  }
  let tt;
  function toast(text) {
    let e = document.getElementById('toast');
    if (!e) { e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.append(e); }
    e.textContent = text;
    e.classList.add('on');
    clearTimeout(tt);
    tt = setTimeout(() => e.classList.remove('on'), 2400);
  }

  addEventListener('click', (e) => {
    const q = (x) => e.target.closest(x);
    let b;
    if (q('[data-close]')) return Mock.close();
    if ((b = q('button[data-lang]'))) return Mock.set({ lang: b.dataset.lang });
    if ((b = q('[data-theme-toggle]'))) { const r = b.getBoundingClientRect(); document.documentElement.style.cssText = `--px:${r.left + r.width / 2}px;--py:${r.top + r.height / 2}px`; return Mock.set({ theme: document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark' }); }
    if ((b = q('[data-unlock]'))) return unlock(b.dataset.unlock);
    if ((b = q('[data-act]'))) return toast(P.SAYS[b.dataset.act]());
    if (q('[data-use], [data-switch-go], input')) return;
    if ((b = q('[data-go]'))) return Mock.go(b.dataset.go);
    if ((b = q('[data-sort]'))) { const k = b.dataset.sort; st.dir = st.sort === k ? -st.dir : k === 't' || k === 'turns' ? -1 : 1; st.sort = k; return paint(); }
    if ((b = q('[data-filter]'))) { st.filter = b.dataset.filter; return paint(); }
    if ((b = q('[data-range]')) && b.matches('button')) { st.range = b.dataset.range; return paint(); }
    if ((b = q('[data-group]'))) { st.closed[b.dataset.group] = !st.closed[b.dataset.group]; return paint(); }
    if (q('[data-reset]')) { Object.assign(st, { q: '', filter: 'all' }); return paint(); }
    if ((b = q('[data-pick]'))) { st.pick = b.dataset.pick; return last.page === 'accounts' ? paint() : Mock.go('accounts'); }
    if ((b = q('[data-row]'))) { st.sel = b.dataset.row; return last.page === 'conversations' && !last.overlay ? paint() : Mock.go('conversations'); }
  });
  addEventListener('input', (e) => { if (e.target.matches('[data-q]')) { st.q = e.target.value; paint(); } });

  addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (last.page !== 'lock') Mock.go('command'); return; }
    if (e.key === 'Escape') { if (last.overlay) Mock.close(); else if (e.target.matches('input')) e.target.blur(); return; }
    if (last.overlay || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input')) return;
    const locked = last.page === 'lock', page = ['home', 'accounts', 'projects', 'usage'][+e.key - 1];
    if (page) return locked ? unlock(page) : Mock.go(page);
    if (e.key === 'm') { Mock.still = !Mock.still; return toast(Mock.still ? _('Motion off', 'Đã tắt chuyển động') : _('Motion on', 'Đã bật chuyển động')); }
    if (e.key === '/') { const i = document.querySelector('[data-q]'); if (i) { e.preventDefault(); i.focus(); } return; }
    // arrows: rows first on a table page, else section to section (nearest one in that direction)
    const dir = { ArrowDown: [0, 1], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowLeft: [-1, 0] }[e.key];
    if (!dir) return;
    const all = [...root().querySelectorAll('button:not(:disabled), a')].filter((x) => x.offsetParent), from = document.activeElement?.closest?.('#app button, #app a')?.getBoundingClientRect() || { left: innerWidth * 0.3, right: innerWidth * 0.3, top: 0, bottom: 0 };
    const c = (r) => [(r.left + r.right) / 2, (r.top + r.bottom) / 2], [fx, fy] = c(from);
    const best = all.map((x) => { const [x1, y1] = c(x.getBoundingClientRect()), along = (x1 - fx) * dir[0] + (y1 - fy) * dir[1], off = Math.abs((x1 - fx) * dir[1]) + Math.abs((y1 - fy) * dir[0]); return { x, along, cost: along + off * 2.2 }; }).filter((o) => o.along > 6).sort((a, b) => a.cost - b.cost)[0];
    if (best) { e.preventDefault(); best.x.focus(); }
  });
  let rz;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => last && paint(), 120); });
  window.App = { mount, toast, unlock, isHome, repaint: () => paint() };
})();
