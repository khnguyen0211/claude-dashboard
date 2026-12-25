// v9 shell: planes a, b, c live across pages; a page only gives them a tone, a place and a content. They slide there.
(function () {
  const $ = (id) => document.getElementById(id), st = Quiet.st, EASE = 'cubic-bezier(.45,.05,.15,1)';
  const NAV = [['home', 'Now'], ['accounts', 'Accounts'], ['projects', 'Projects'], ['usage', 'Usage']], PROJECT = ['conversations', 'source', 'harness'];
  let drawn = null, view = null, dirty = false;

  function bar(s) {
    const a = H.active(), on = PROJECT.includes(s.base) ? 'projects' : s.base;
    $('bar').innerHTML = `<button class="logo" data-go="start" aria-label="Homepage">${Brand.mark()}</button><nav aria-label="Pages">${NAV.map(([r, l]) => `<button data-go="${r}" ${r === on ? 'aria-current="page"' : ''}>${l}</button>`).join('')}</nav><span class="sp"></span><button class="chip" data-go="home"><b>${a.email}</b></button><span class="fetched">${s.view === 'loading' ? `Figures from ${CAD.staleAt}, updating…` : `Read at ${CAD.fetchedAt}`}</span>
      <button class="btn icon rf" data-act="refresh" aria-label="Read limits again" title="Read limits again">${icon('refresh')}</button><button class="btn icon" data-go="command" aria-label="Find (Ctrl K)" title="Find (Ctrl K)">${icon('search')}</button><button class="btn icon opt" data-act="settings" aria-label="Terminal settings">${icon('sliders')}</button><button class="btn icon" data-theme-toggle aria-label="Light or dark">${icon(s.resolved === 'dark' ? 'sun' : 'moon')}</button><button class="btn icon" data-go="lock" aria-label="Lock">${icon('lock')}</button>`;
  }

  function show(r, { same = false } = {}) {
    const host = $('planes'), page = Slate.PAGES[r], old = new Map([...host.children].filter((e) => !e.classList.contains('leaving')).map((e) => [e.dataset.p, e]));
    const before = new Map([...old].map(([k, e]) => [k, e.getBoundingClientRect()])), move = Motion.on();
    document.body.dataset.page = r;
    for (const [k, e] of old) {
      if (page.some((x) => x[0] === k)) continue;
      if (!move) { e.remove(); continue; }
      e.classList.add('leaving');
      e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: 'ease-out', fill: 'forwards' }).finished.then(() => e.remove());
    }
    page.forEach(([k, tone, area, html], i) => {
      let e = old.get(k);
      const fresh = !e;
      if (fresh) { e = document.createElement('section'); e.dataset.p = k; e.innerHTML = '<div class="in"></div>'; }
      // a quick second navigation: drop the tone that is still travelling, the text layer is always .in
      e.querySelectorAll(':scope > .tone').forEach((x) => x.remove());
      const box = e.querySelector(':scope > .in'), y = box.scrollTop;
      e.className = `pl t${tone}`;
      e.style.gridArea = area;
      box.innerHTML = html();
      if (innerWidth <= 640 || fresh) host.append(e);
      box.scrollTop = same ? y : 0;
      if (!move || same) return;
      const b = before.get(k), n = e.getBoundingClientRect();
      // the plane travels as a bare tone; its text only fades, so nothing is ever stretched
      if (b) {
        const bg = document.createElement('i');
        bg.className = 'tone';
        e.prepend(bg);
        bg.animate([{ transform: `translate(${b.left - n.left}px, ${b.top - n.top}px) scale(${b.width / n.width}, ${b.height / n.height})` }, { transform: 'none' }], { duration: 760, easing: EASE }).finished.then(() => bg.remove());
      } else e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 620, delay: 120, easing: 'ease-out', fill: 'backwards' });
      box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 640, delay: 230 + i * 90, easing: 'ease-out', fill: 'backwards' });
      Quiet.enter(box, { base: 300 + i * 90, y: 8 });
    });
    Motion.count(host);
  }

  Mock.onChange((s) => {
    Quiet.cancel();
    $('overlay').innerHTML = '';
    bar(s);
    if (drawn !== s.base || view !== s.view || dirty) { show(s.base, { same: drawn === s.base && !dirty }); drawn = s.base; view = s.view; dirty = false; }
    if (s.route === 'switch') {
      $('overlay').innerHTML = Slate.sheet();
      const root = document.querySelector('.swap'), { to } = Quiet.pair(), b = $('do-switch');
      b.focus({ preventScroll: true });
      b.onclick = () => { root.classList.add('go'); Quiet.runSwitch(root, to, (i) => { root.dataset.step = i; if (i === 4) { root.querySelector('.to .k').textContent = 'In use now'; root.querySelector('.from .k').textContent = 'Back in its vault'; } }); };
    }
    if (s.route === 'command') Quiet.command($('overlay'));
    $('bar').inert = $('planes').inert = s.route !== s.base;
  });
  const sw = CAD.switchTo;
  CAD.switchTo = (id) => { sw(id); dirty = true; };

  const refill = (k, sel) => {
    show(Mock.read().route, { same: true });
    const e = document.querySelector(`[data-p="${k}"] > .in`);
    e.scrollTop = 0;
    if (Motion.on()) { e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 520, easing: 'ease-out' }); }
    document.querySelector(sel)?.focus({ preventScroll: true });
  };
  addEventListener('click', (e) => {
    const q = (x) => e.target.closest(x);
    let b;
    if ((b = q('[data-pick]'))) { st.account = b.dataset.pick; if (Mock.read().route !== 'accounts') Mock.go('accounts'); else { document.querySelectorAll('.col').forEach((c) => { const on = c.dataset.pick === st.account; c.classList.toggle('on', on); c.setAttribute('aria-selected', on); }); const d = document.querySelector('[data-p="a"] > .in'); d.innerHTML = Slate.PAGES.accounts[1][3](); if (Motion.on()) d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 520 }); } }
    else if ((b = q('[data-project]'))) { st.project = b.dataset.project; refill('b', `[data-project="${st.project}"]`); }
    else if ((b = q('[data-conv]'))) { Quiet.openConv(b.dataset.conv); if (Mock.read().route !== 'conversations') Mock.go('conversations'); else refill('b', `[data-p="a"] [data-conv="${st.conv}"]`); }
  });
  addEventListener('keydown', (e) => {
    if (e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey || $('overlay').childElementCount) return;
    if (+e.key >= 1 && +e.key <= 4) return Mock.go(NAV[e.key - 1][0]);
    const base = document.body.dataset.page, side = { ArrowRight: 1, ArrowLeft: -1 }[e.key], v = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (side && base === 'accounts') { const all = [...document.querySelectorAll('.col')], n = all[(all.findIndex((c) => c.classList.contains('on')) + side + all.length) % all.length]; n.focus(); return n.click(); }
    if (side === -1 && PROJECT.includes(base)) return Mock.go('projects');
    if (v && !e.target.closest('.rd')) {
      const all = [...document.querySelectorAll('#planes :is(.li, .app, .ac > button:first-child)')];
      if (!all.length) return;
      e.preventDefault();
      const i = all.indexOf(document.activeElement), n = all[i < 0 ? 0 : (i + v + all.length) % all.length];
      n.focus();
      if (n.dataset.project) n.click();
    }
  });
  Mock.start();
})();
