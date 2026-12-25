// v7 shell: sections column, sliding between depths, the gliding marker, switch in the detail column, keys.
(function () {
  const $ = (id) => document.getElementById(id), st = Quiet.st, EASE = Quiet.EASE;
  const NAV = [['home', 'Now'], ['accounts', 'Accounts'], ['projects', 'Projects'], ['usage', 'Usage']];
  const DEPTH = { lock: 0, start: 0, home: 1, accounts: 1, projects: 1, usage: 1, conversations: 2, source: 2, harness: 2 };
  let drawn = null, view = null, dirty = false;
  const marks = {};

  function side(s) {
    const on = DEPTH[s.base] === 2 ? 'projects' : s.base, a = H.active();
    const facts = { home: a.name, accounts: CAD.accounts.length, projects: CAD.projects.length, usage: CAD.usage.windows[0].total };
    $('c1').innerHTML = `<button class="logo" data-go="start" aria-label="Homepage">${Brand.mark()}</button><div class="nav">${NAV.map(([r, l]) => `<button class="nv ${r === on ? 'on' : ''}" data-go="${r}" ${r === on ? 'aria-current="page"' : ''}><b>${l}</b><small>${facts[r]}</small></button>`).join('')}</div><span class="sp"></span>
      <button class="chip" data-go="home" title="In use on this machine"><b>${a.email}</b></button><p class="fetched">${s.view === 'loading' ? `Figures from ${CAD.staleAt}, updating…` : `Read at ${CAD.fetchedAt}`}</p>
      <div class="tl"><button class="btn icon rf" data-act="refresh" aria-label="Read limits again" title="Read limits again">${icon('refresh')}</button><button class="btn icon" data-go="command" aria-label="Find (Ctrl K)" title="Find (Ctrl K)">${icon('search')}</button><button class="btn icon opt" data-act="settings" aria-label="Terminal settings">${icon('sliders')}</button><button class="btn icon" data-theme-toggle aria-label="Light or dark">${icon(s.resolved === 'dark' ? 'sun' : 'moon')}</button><button class="btn icon" data-go="lock" aria-label="Lock">${icon('lock')}</button></div>`;
    glide($('c1'), '.nv.on', 'c1');
  }
  /** One marker per column; it glides from the old choice to the new one. */
  function glide(col, sel, key) {
    const on = col.querySelector(sel), old = marks[key];
    if (!on) { marks[key] = null; return; }
    const m = document.createElement('i');
    m.className = 'mark';
    on.parentElement.style.position = 'relative';
    on.before(m);
    const to = { y: on.offsetTop, h: on.offsetHeight };
    Object.assign(m.style, { transform: `translateY(${to.y}px)`, height: `${to.h}px` });
    if (old && Motion.on() && old.y !== to.y) m.animate([{ transform: `translateY(${old.y}px)`, height: `${old.h}px` }, { transform: `translateY(${to.y}px)`, height: `${to.h}px` }], { duration: 620, easing: EASE });
    marks[key] = to;
  }

  function render(base, { same = false, part = 'all' } = {}) {
    const from = DEPTH[drawn] ?? DEPTH[base], dir = Math.sign(DEPTH[base] - from), scroll = $('c2').scrollTop;
    document.body.dataset.page = base;
    document.body.classList.toggle('locked', base === 'lock');
    $('cover').innerHTML = base === 'lock' ? Cols.lock() : '';
    if (base === 'lock') { $('c2').innerHTML = $('c3').innerHTML = ''; Quiet.enter($('cover')); return; }
    if (part !== 'detail' || same) $('c2').innerHTML = `<div class="in">${Cols.list(base)}</div>`;
    $('c3').innerHTML = `<div class="in">${Cols.detail(base)}</div>`;
    if (!same) { marks[`c2-${base}`] = null; $('c2').scrollTop = 0; } else $('c2').scrollTop = scroll;
    $('c3').scrollTop = 0;
    glide($('c2').firstChild, '.it.on', `c2-${base}`);
    if (Motion.on()) {
      const slide = (el, d, delay) => el.animate([{ opacity: 0, transform: `translateX(${d}px)` }, { opacity: 1, transform: 'none' }], { duration: 640, delay, easing: EASE, fill: 'backwards' });
      if (!same) { slide($('c2').firstChild, dir ? dir * 70 : 18, 0); slide($('c3').firstChild, dir ? dir * 110 : 26, 90); Quiet.enter($('c2'), { y: 0, base: 40 }); }
      else slide($('c3').firstChild, 18, 0);
      Quiet.enter($('c3'), { y: 0, base: same ? 20 : 140 });
    }
    Motion.count($('c3'));
  }

  Mock.onChange((s) => {
    Quiet.cancel();
    $('overlay').innerHTML = '';
    document.body.classList.remove('asking');
    const wasSwap = !!document.querySelector('.swap');
    side(s);
    if (drawn !== s.base || view !== s.view || dirty || wasSwap) { render(s.base, { same: drawn === s.base && !dirty }); drawn = s.base; view = s.view; dirty = false; }
    if (s.route === 'switch') {
      document.body.classList.add('asking');
      $('c3').innerHTML = `<div class="in">${Cols.swap()}</div>`;
      if (Motion.on()) $('c3').firstChild.animate([{ opacity: 0, transform: 'translateX(60px)' }, { opacity: 1, transform: 'none' }], { duration: 640, easing: EASE });
      const b = $('do-switch'), root = document.querySelector('.swap'), { to } = Quiet.pair();
      b.focus({ preventScroll: true });
      b.onclick = () => { root.classList.add('go'); Quiet.runSwitch(root, to, (i) => { root.dataset.step = i; }); };
    }
    if (s.route === 'command') Quiet.command($('overlay'));
    $('c1').inert = $('c2').inert = s.route !== s.base;
    $('c3').inert = s.route === 'command';
  });
  const sw = CAD.switchTo;
  CAD.switchTo = (id) => { sw(id); dirty = true; };

  addEventListener('click', (e) => {
    const q = (x) => e.target.closest(x);
    let b;
    const again = (sel) => { render(Mock.read().route, { same: true }); document.querySelector(sel)?.focus({ preventScroll: true }); };
    if ((b = q('[data-pick]'))) { st.account = b.dataset.pick; if (Mock.read().route !== 'accounts') Mock.go('accounts'); else again(`[data-pick="${st.account}"]`); }
    else if ((b = q('[data-project]'))) { st.project = b.dataset.project; again(`[data-project="${st.project}"]`); }
    else if ((b = q('[data-conv]'))) { Quiet.openConv(b.dataset.conv); if (Mock.read().route !== 'conversations') Mock.go('conversations'); else again(`#c2 [data-conv="${st.conv}"]`); }
  });
  addEventListener('keydown', (e) => {
    if (e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey || $('overlay').childElementCount || document.body.classList.contains('asking')) return;
    if (+e.key >= 1 && +e.key <= 4) return Mock.go(NAV[e.key - 1][0]);
    const base = document.body.dataset.page, v = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (v) {
      const all = [...$('c2').querySelectorAll('button.it')], i = all.includes(document.activeElement) ? all.indexOf(document.activeElement) : all.findIndex((x) => x.classList.contains('on'));
      if (!all.length || e.target.closest('#c3')) return;
      e.preventDefault();
      const n = all[(i + v + all.length) % all.length];
      n.focus();
      if (n.matches('[data-project], [data-pick]') && base !== 'home') n.click();
    }
    if (e.key === 'ArrowRight') { if (base === 'projects' && st.project === 'sample-app') Mock.go('conversations'); else $('c3').querySelector('.btn')?.focus(); }
    if (e.key === 'ArrowLeft') { if (DEPTH[base] === 2) Mock.go('projects'); else $('c2').querySelector('.it.on, .it')?.focus(); }
  });
  document.fonts?.ready.then(() => { if (drawn && drawn !== 'lock') document.querySelectorAll('.mark').forEach((m) => { const on = m.nextElementSibling; if (on) Object.assign(m.style, { transform: `translateY(${on.offsetTop}px)`, height: `${on.offsetHeight}px` }); }); });
  Mock.start();
})();
