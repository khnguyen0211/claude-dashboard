// v3 shell: draws a page, then sends the swarm to its slots. "by …" and page changes are the same operation.
(function () {
  const $ = (id) => document.getElementById(id);
  const PAGES = { ...Units, ...ProjectPages }, st = Units.st;
  const NAV = [['home', 'Now'], ['accounts', 'Accounts'], ['projects', 'Projects'], ['usage', 'Usage']];
  const PROJECT = ['conversations', 'source', 'harness'];
  let drawn = null, view = null, wasOverlay = false;

  function bar(s) {
    const a = H.active(), on = PROJECT.includes(s.base) ? 'projects' : s.base;
    $('bar').innerHTML = `<button class="logo" data-go="start" aria-label="Homepage">${Brand.mark()}</button><nav aria-label="Pages">${NAV.map(([r, l]) => `<button data-go="${r}" ${r === on ? 'aria-current="page"' : ''}>${l}</button>`).join('')}</nav><span class="sp"></span>
      <button class="chip" data-go="home" title="Active on this machine"><i></i><b>${a.email}</b><span>S <b>${a.session ? a.session.percent + '%' : '—'}</b> W <b>${a.week.percent}%</b></span></button><span class="fetched">${s.view === 'loading' ? `${CAD.staleAt} · updating…` : `Read ${CAD.fetchedAt}`}</span>
      <button class="btn icon rf" data-act="refresh" aria-label="Read /usage again">${icon('refresh')}</button><button class="btn icon" data-go="command" aria-label="Find (Ctrl K)">${icon('search')}</button><button class="btn icon opt" data-act="settings" aria-label="Terminal settings">${icon('sliders')}</button>
      <button class="btn icon" data-theme-toggle aria-label="Light or dark">${icon(s.resolved === 'dark' ? 'sun' : 'moon')}</button><button class="btn icon" data-go="lock" aria-label="Lock">${icon('lock')}</button>`;
  }

  function page(base, { same = false } = {}) {
    const main = $('main'), prev = main.scrollTop, cover = base === 'start' || base === 'lock';
    document.body.classList.toggle('covered', cover);
    document.body.dataset.page = base;
    main.innerHTML = PAGES[base]();
    if (!same) main.scrollTop = 0;
    railKeys();
    Swarm.arrange(main, { jump: drawn === null && !Motion.on(), prevScroll: prev });
    if (Motion.on() && !same) {
      // words wait for the dots: they fade in from the top while the swarm lands
      for (const el of main.querySelectorAll('.head > *, h2, figcaption, .tile > span, .btn, .who, .turn, .tcol > *, .date, small, dl, .file li, .apps button > b, .soon li')) {
        const r = el.getBoundingClientRect();
        if (r.top > innerHeight || r.bottom < 0) continue;
        el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, delay: 120 + (r.top / innerHeight) * 520, fill: 'backwards', easing: 'ease-out' });
      }
      Motion.count(main);
    }
    if (base === 'conversations') spy();
  }
  /** The rail has one slot per turn; give each the identity its dot had in the group (c1:0, c1:1, …). */
  function railKeys() {
    document.querySelectorAll('.rail .d').forEach((d) => { d.dataset.k = `${d.dataset.k}~${d.dataset.i}`; });
  }

  function spy() {
    const main = $('main'), segs = [...document.querySelectorAll('.rail [data-seg]')];
    const mark = () => {
      if (!segs[0]?.isConnected) return main.removeEventListener('scroll', mark);
      const cur = [...document.querySelectorAll('.turn')].filter((t) => t.getBoundingClientRect().top < innerHeight * 0.5).at(-1) || document.querySelector('.turn');
      segs.forEach((g) => g.classList.toggle('at', !!cur && g.dataset.seg === cur.dataset.turn));
    };
    main.addEventListener('scroll', mark, { passive: true });
    mark();
  }

  Mock.onChange((s) => {
    const overlay = s.route !== s.base;
    ProjectPages.close();
    bar(s);
    Swarm.paint();
    if (drawn !== s.base || view !== s.view) { page(s.base); drawn = s.base; view = s.view; }
    else if (wasOverlay && !overlay) Swarm.arrange($('main'));
    $('swarm').classList.toggle('over', overlay);
    if (s.route === 'switch') ProjectPages.openSwitch();
    if (s.route === 'command') ProjectPages.openCommand();
    $('main').inert = $('bar').inert = overlay;
    wasOverlay = overlay;
  });
  const redraw = () => page(Mock.read().route, { same: true });

  addEventListener('click', (e) => {
    const q = (x) => e.target.closest(x);
    let b;
    if ((b = q('[data-by]'))) { const [k, v] = b.dataset.by.split(':'); st[k] = v; redraw(); document.querySelector(`[data-by="${b.dataset.by}"]`).focus({ preventScroll: true }); }
    else if ((b = q('[data-pick]'))) { st.account = b.dataset.pick; if (Mock.read().route === 'accounts') redraw(); else Mock.go('accounts'); }
    else if ((b = q('[data-conv]'))) { st.conv = H.conversation(b.dataset.conv).project === 'sample-app' ? b.dataset.conv : 'c1'; if (Mock.read().route === 'conversations') redraw(); else Mock.go('conversations'); }
    else if (q('[data-close]')) Mock.close();
    else if (q('[data-theme-toggle]')) Mock.set({ theme: document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark' });
    else if ((b = q('[data-seg]'))) document.querySelector(`.turn[data-turn="${b.dataset.seg}"]`)?.scrollIntoView({ behavior: Motion.on() ? 'smooth' : 'auto', block: 'start' });
    else if (q('[data-unlock]')) { q('[data-unlock]').innerHTML = `${icon('fingerprint')}Waiting for Windows Hello…`; setTimeout(() => Mock.go('start'), Motion.on() ? 650 : 0); }
    else if (q('.rf')) q('.rf').querySelector('svg').animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: Motion.on() ? 700 : 0, easing: 'ease-in-out' });
  });
  const sw = CAD.switchTo;
  CAD.switchTo = (id) => { sw(id); drawn = ''; };
  addEventListener('keydown', (e) => {
    if (e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey || $('overlay').childElementCount) return;
    if (+e.key >= 1 && +e.key <= 4) Mock.go(NAV[e.key - 1][0]);
    if (e.key === 'b') { const all = [...document.querySelectorAll('[data-by]')], i = all.findIndex((x) => x.getAttribute('aria-pressed') === 'true'); all[(i + 1) % all.length]?.click(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const all = [...document.querySelectorAll('#main button:not([data-by])')], i = all.indexOf(document.activeElement);
      if (i >= 0) { e.preventDefault(); all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus(); }
    }
  });
  // homepage clock: the second is a dot that fills; on a new minute the dots of the digits change place
  let minute = null;
  TimeFacts.onTick((t) => {
    if (!document.body.classList.contains('covered') || $('overlay').childElementCount) return;
    const sec = document.querySelector('.secs .d'), clk = document.querySelector('.clockd');
    if (!sec) return;
    sec.dataset.n = t.s;
    if (minute !== null && minute !== t.mm) { clk.dataset.text = `${t.hh}:${t.mm}`; document.querySelector('.units').outerHTML = Units.units(t); }
    minute = t.mm;
    Swarm.arrange($('main'), { calm: true });
  });
  // text can still move after the dots are placed (a font arrives, a line wraps): follow the layout
  let settle;
  const seen = new ResizeObserver(() => { clearTimeout(settle); settle = setTimeout(() => Swarm.arrange($('overlay').childElementCount ? $('overlay') : $('main'), { calm: true, onlyMoved: true }), 30); });
  new MutationObserver(() => { seen.disconnect(); for (const el of [...$('main').children, ...$('overlay').children]) { seen.observe(el); for (const c of el.children) seen.observe(c); } }).observe(document.body, { childList: true, subtree: true });
  let rz;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => Swarm.arrange($('overlay').childElementCount ? $('overlay') : $('main'), { jump: true }), 60); });
  document.fonts?.ready.then(() => Swarm.arrange($('overlay').childElementCount ? $('overlay') : $('main'), { calm: true }));
  Mock.start();
})();
