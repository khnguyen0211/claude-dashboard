// v4 shell: tabs, the diagonal cut between pages, roster and menu behaviour, keys.
(function () {
  const $ = (id) => document.getElementById(id), st = Menu.st;
  const NAV = [['home', 'Now'], ['accounts', 'Accounts'], ['projects', 'Projects'], ['usage', 'Usage']];
  const PROJECT = ['conversations', 'source', 'harness'];
  let drawn = null, view = null, dirty = false, dir = 1;

  function bar(s) {
    const on = PROJECT.includes(s.base) ? 'projects' : s.base;
    $('bar').innerHTML = `<button class="logo" data-go="start" aria-label="Homepage">${Brand.mark()}</button><nav aria-label="Pages">${NAV.map(([r, l]) => `<button data-go="${r}" ${r === on ? 'aria-current="page"' : ''}><span>${l}</span></button>`).join('')}</nav><span class="sp"></span>${Say.tools(s)}`;
  }
  const order = (r) => ['lock', 'start', 'home', 'accounts', 'projects', 'conversations', 'source', 'harness', 'usage'].indexOf(r);

  function page(base, { same = false } = {}) {
    const main = $('main'), keep = [...main.querySelectorAll('.list, .reader')].map((e) => e.scrollTop);
    document.body.dataset.page = base;
    document.body.classList.toggle('covered', base === 'start' || base === 'lock');
    main.innerHTML = Menu[base]();
    if (same) [...main.querySelectorAll('.list, .reader')].forEach((e, i) => (e.scrollTop = keep[i] || 0));
    else main.scrollTop = 0;
    if (base === 'start') menu();
    if (!Motion.on() || same) { Motion.count(main); return; }
    // the new page is uncovered by a diagonal edge; a red blade rides on it (direction = forward / back)
    const a = dir > 0 ? ['polygon(0 0, 0 0, -30% 100%, -30% 100%)', 'polygon(0 0, 130% 0, 100% 100%, -30% 100%)'] : ['polygon(130% 0, 130% 0, 100% 100%, 100% 100%)', 'polygon(0 0, 130% 0, 100% 100%, -30% 100%)'];
    main.animate([{ clipPath: a[0] }, { clipPath: a[1] }], { duration: 480, easing: 'cubic-bezier(.5,0,.1,1)' });
    $('cut').animate([{ transform: `translateX(${dir > 0 ? -45 : 110}vw) skewX(-14deg)`, opacity: 1 }, { transform: `translateX(${dir > 0 ? 125 : -60}vw) skewX(-14deg)`, opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.5,0,.1,1)' });
    let n = 0;
    for (const el of main.querySelectorAll('[data-in]')) {
      const k = el.dataset.in, r = el.getBoundingClientRect();
      if (r.top > innerHeight) continue;
      const from = k === 'y' ? { transform: 'scaleY(0)', transformOrigin: '50% 100%' } : k === 'up' ? { transform: 'translateY(70px)', opacity: 0 } : { transform: 'translateX(-46px)', opacity: 0 };
      el.animate([from, { transform: 'none', opacity: 1, transformOrigin: '50% 100%' }], { duration: 420, delay: 190 + n++ * (k === 'y' ? 22 : 38), easing: 'cubic-bezier(.2,1.2,.3,1)', fill: 'backwards' });
    }
    main.querySelectorAll('.hero h1, .huge, .bigclock b').forEach((h) => h.animate([{ transform: 'translateX(-70px) skewX(-18deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 560, delay: 140, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }));
    Motion.count(main);
  }

  /** Main menu: the slab slides to the pointed item, the right side shows its content. */
  function menu() {
    const nav = document.querySelector('.mainmenu nav'), slab = nav.querySelector('.slab'), v = document.querySelector('.view'), items = Menu.items();
    const show = (i, first) => {
      if (!first && st.item === i) return;
      st.item = i;
      const b = nav.querySelector(`[data-i="${i}"]`);
      nav.querySelectorAll('.mi').forEach((x) => x.classList.toggle('on', x === b));
      slab.style.transform = `translateY(${b.offsetTop}px)`;
      slab.style.height = `${b.offsetHeight}px`;
      v.innerHTML = `<div>${items[i].view}</div>`;
      if (Motion.on()) v.firstChild.animate([{ transform: 'translateX(44px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.16,1,.3,1)' });
      Motion.count(v);
    };
    show(st.item, true);
    nav.addEventListener('pointerover', (e) => { const b = e.target.closest('.mi'); if (b) show(+b.dataset.i); });
    nav.addEventListener('focusin', (e) => { const b = e.target.closest('.mi'); if (b) show(+b.dataset.i); });
  }

  Mock.onChange((s) => {
    Versus.close();
    bar(s);
    if (drawn !== s.base || view !== s.view || dirty) {
      dir = order(s.base) >= order(drawn) ? 1 : -1;
      page(s.base, { same: drawn === s.base && !dirty });
      drawn = s.base; view = s.view; dirty = false;
    }
    if (s.route === 'switch') Versus.openSwitch();
    if (s.route === 'command') Versus.openCommand();
    $('main').inert = $('bar').inert = s.route !== s.base;
  });

  /** Roster: the chosen column grows and the others give way (FLIP on the columns). */
  function pick(id) {
    if (Mock.read().route !== 'accounts') { st.account = id; return Mock.go('accounts'); }
    const before = [...document.querySelectorAll('.op')].map((e) => e.getBoundingClientRect());
    st.account = id;
    page('accounts', { same: true });
    const ops = [...document.querySelectorAll('.op')];
    if (Motion.on()) ops.forEach((e, i) => { const r = e.getBoundingClientRect(); e.animate([{ width: `${before[i].width}px`, flex: 'none' }, { width: `${r.width}px`, flex: 'none' }], { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' }); });
    document.querySelector(`[data-pick="${id}"]`).focus({ preventScroll: true });
  }
  addEventListener('click', (e) => {
    const q = (x) => e.target.closest(x);
    let b;
    if ((b = q('[data-pick]'))) pick(b.dataset.pick);
    else if ((b = q('[data-project]'))) {
      st.project = b.dataset.project;
      page('projects', { same: true });
      if (Motion.on()) document.querySelector('.brief').animate([{ transform: 'translateX(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.16,1,.3,1)' });
      document.querySelector(`[data-project="${st.project}"]`).focus({ preventScroll: true });
    } else if ((b = q('[data-conv]'))) { st.conv = H.conversation(b.dataset.conv).project === 'sample-app' ? b.dataset.conv : 'c1'; if (Mock.read().route === 'conversations') page('conversations', { same: true }); else Mock.go('conversations'); }
  });
  const sw = CAD.switchTo;
  CAD.switchTo = (id) => { sw(id); dirty = true; };

  addEventListener('keydown', (e) => {
    if (e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey || $('overlay').childElementCount) return;
    if (+e.key >= 1 && +e.key <= 4) return Mock.go(NAV[e.key - 1][0]);
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    const base = document.body.dataset.page;
    if (base === 'accounts') { const i = CAD.accounts.findIndex((a) => a.id === st.account); e.preventDefault(); return pick(CAD.accounts[(i + step + CAD.accounts.length) % CAD.accounts.length].id); }
    const all = [...document.querySelectorAll(base === 'start' ? '.mi' : base === 'projects' ? '.pj' : '#main .conv, #main .row, #main .mate .btn')], i = all.indexOf(document.activeElement);
    const next = all[i < 0 ? (base === 'start' ? st.item : 0) : (i + step + all.length) % all.length];
    if (next && !e.target.closest('.reader')) { e.preventDefault(); next.focus(); if (base === 'projects') next.click(); }
  });
  TimeFacts.onTick(() => document.querySelectorAll('.clock').forEach((c) => (c.innerHTML = Menu.clock())));
  addEventListener('resize', () => { if (document.body.dataset.page === 'start') { const b = document.querySelector('.mi.on'), s = document.querySelector('.slab'); s.style.transform = `translateY(${b.offsetTop}px)`; s.style.height = `${b.offsetHeight}px`; } });
  document.fonts?.ready.then(() => dispatchEvent(new Event('resize')));
  Mock.start();
})();
