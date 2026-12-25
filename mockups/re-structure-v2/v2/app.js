// v2 shell: builds the plane once, then only moves the camera. A region is redrawn when its data changes.
(function () {
  const $ = (id) => document.getElementById(id);
  const NAV = [['home', 'Machine'], ['accounts', 'Accounts'], ['projects', 'Projects'], ['usage', 'Usage']];
  const PROJECT = ['conversations', 'source', 'harness'];
  const region = (k) => document.querySelector(`.region[data-r="${k}"]`);
  let first = true, last = null, view = null;

  $('world').insertAdjacentHTML('beforeend', Object.keys(Cam.MAP).map((k) => `<section class="region" data-r="${k}" aria-label="${Cam.MAP[k].name}"></section>`).join(''));

  function draw(k) {
    const el = region(k), keep = [...el.querySelectorAll('.list, .reader, .page')].map((x) => x.scrollTop);
    el.innerHTML = Regions[k]();
    [...el.querySelectorAll('.list, .reader, .page')].forEach((x, i) => (x.scrollTop = keep[i] || 0));
    if (k === 'home') Machine.wire(el);
  }
  const drawAll = () => Object.keys(Cam.MAP).forEach(draw);

  function bar(s) {
    const a = H.active(), on = PROJECT.includes(s.place) ? 'projects' : s.place;
    $('bar').innerHTML = `${Over.minimap()}<nav aria-label="Places">${NAV.map(([r, l]) => `<button data-go="${r}" ${r === on && s.mode === 'page' ? 'aria-current="page"' : ''}>${l}</button>`).join('')}</nav><span class="sp"></span>
      <button class="chip" data-go="home" title="Active on this machine"><i></i><b>${a.email}</b><span>S <b>${a.session ? a.session.percent + '%' : '—'}</b> W <b>${a.week.percent}%</b></span></button>
      <span class="fetched">${s.view === 'loading' ? `${CAD.staleAt} · updating…` : `Read ${CAD.fetchedAt}`}</span>
      <button class="btn icon rf" data-act="refresh" aria-label="Read /usage again">${icon('refresh')}</button><button class="btn icon" data-go="command" aria-label="Find (Ctrl K)">${icon('search')}</button><button class="btn icon opt" data-act="settings" aria-label="Terminal settings">${icon('sliders')}</button>
      <button class="btn icon" data-theme-toggle aria-label="Light or dark">${icon(s.resolved === 'dark' ? 'sun' : 'moon')}</button><button class="btn icon" data-go="lock" aria-label="Lock">${icon('lock')}</button>`;
  }

  Mock.onChange((s) => {
    const mode = s.route === 'command' ? 'command' : s.base === 'start' || s.base === 'lock' ? s.base : 'page';
    const place = s.route === 'switch' ? 'home' : Cam.MAP[s.base] ? s.base : 'home';
    if (first) { drawAll(); Cam.layout(); Machine.wire(region('home')); }
    if (!first && view !== s.view) drawAll();
    view = s.view;
    Machine.closeSwitch(region('home'));
    $('overlay').innerHTML = '';
    document.querySelectorAll('.tag.aim').forEach((t) => t.classList.remove('aim'));
    Over.set(mode, place);
    bar({ ...s, mode, place });
    document.body.classList.toggle('locked', mode === 'lock');
    for (const el of document.querySelectorAll('.region')) { el.inert = mode !== 'page' || el.dataset.r !== place; el.classList.toggle('here', mode === 'page' && el.dataset.r === place); }
    const arrive = () => { Motion.count(region(place)); };
    if (mode === 'command') { Over.openCommand(); }
    else {
      const to = mode === 'start' ? Cam.pose.far() : mode === 'lock' ? Cam.pose.locked() : Cam.pose.at(place);
      // first look at a page: come in from slightly above, so the plane is felt at once
      if (first && Motion.on() && mode === 'page') Cam.fly({ ...to, z: 0.55 }, { jump: true });
      if (first && Motion.on() && mode === 'start') Cam.fly(Cam.pose.locked(), { jump: true });
      Cam.fly(to, { jump: first && !Motion.on() });
      if (mode === 'page' && last !== place) { settle(region(place)); arrive(); }
    }
    if (s.route === 'switch') Machine.openSwitch(region('home'));
    $('bar').inert = s.route !== s.base;
    last = mode === 'page' ? place : mode;
    first = false;
  });

  /** Things of the place you arrive at settle while the camera is still landing (wires draw, bars grow). */
  function settle(el) {
    if (!Motion.on()) return;
    el.classList.remove('arrive');
    void el.offsetWidth;
    el.classList.add('arrive');
    for (const n of el.querySelectorAll('[data-in]')) {
      const k = n.dataset.in, i = [...n.parentElement.children].indexOf(n);
      const f = k === 'x' || k === 'xr' ? { transform: 'scaleX(0)' } : { opacity: 0, transform: 'translateY(26px)' };
      n.animate([f, { opacity: 1, transform: 'none' }], { duration: 640, delay: 330 + Math.min(i, 8) * 70 + (k.startsWith?.('x') ? n.getBoundingClientRect().top * 0.15 : 0), easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    }
  }

  function redraw(k) { draw(k); if (region(k).classList.contains('here')) Motion.count(region(k)); }
  addEventListener('click', (e) => {
    const q = (x) => e.target.closest(x);
    let b;
    if ((b = q('[data-pick]'))) { Regions.sel.account = b.dataset.pick; redraw('accounts'); if (Mock.read().route !== 'accounts') Mock.go('accounts'); else region('accounts').querySelector(`[data-pick="${b.dataset.pick}"]`).focus({ preventScroll: true }); }
    else if ((b = q('[data-conv]'))) { Regions.sel.conv = H.conversation(b.dataset.conv).project === 'sample-app' ? b.dataset.conv : 'c1'; redraw('conversations'); region('conversations').querySelector('.reader').scrollTop = 0; Mock.go('conversations'); }
    else if (q('[data-close]')) Mock.close();
    else if (q('[data-theme-toggle]')) Mock.set({ theme: document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark' });
    else if (q('[data-unlock]')) { q('[data-unlock]').innerHTML = `${icon('fingerprint')}Waiting for Windows Hello…`; setTimeout(() => Mock.go('start'), Motion.on() ? 650 : 0); }
    else if (q('.rf')) q('.rf').querySelector('svg').animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: Motion.on() ? 700 : 0, easing: 'ease-in-out' });
  });
  // after a switch the figures of the machine, the accounts and the projects changed
  const sw = CAD.switchTo;
  CAD.switchTo = (id) => { sw(id); drawAll(); };

  addEventListener('keydown', (e) => {
    if (e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey || $('overlay').childElementCount) return;
    if (+e.key >= 1 && +e.key <= 4) Mock.go(NAV[e.key - 1][0]);
    if (e.key === '0') Mock.go('start');
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    if (document.body.dataset.mode === 'start') {
      const cur = document.activeElement.closest?.('.tag')?.dataset.k;
      const k = cur ? Cam.neighbour(cur, ...d) || cur : 'home';
      document.querySelector(`.tag[data-k="${k}"]`).focus();
      e.preventDefault();
    } else if (!e.target.closest('.list, .reader') || d[0]) {
      const k = Cam.neighbour(last, ...d);
      if (k) { e.preventDefault(); Mock.go(k); }
    }
  });
  let t;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => { Cam.layout(); Machine.wire(region('home')); const m = document.body.dataset.mode; if (m !== 'command') Cam.fly(m === 'start' ? Cam.pose.far() : m === 'lock' ? Cam.pose.locked() : Cam.pose.at(last), { jump: true }); }, 60); });
  document.fonts?.ready.then(() => Machine.wire(region('home')));
  Mock.start();
})();
