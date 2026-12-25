// v1 shell: top bar, page changes (the axis travels to the page's range), keys.
(function () {
  const $ = (id) => document.getElementById(id);
  // pages about the past keep a fixed strip of px right of the now line (for buttons / readouts), whatever the width
  const past = (days, px) => { const w = Axis.width || innerWidth; return [-days * CAD.time.DAY, (days * CAD.time.DAY * px) / Math.max(120, w - px)]; };
  const small = () => innerWidth <= 640;
  const rangeOf = (r) => ({ home: '10d', accounts: '12h', start: '10d', lock: '10d', projects: past(small() ? 4 : 6, small() ? 30 : 150), usage: past(13.62, small() ? 128 : innerWidth < 1100 ? 140 : 265) })[r] || past(small() ? 4 : 6, small() ? 30 : 40);
  const NAV = [['home', 'Now'], ['accounts', 'Accounts'], ['projects', 'Projects'], ['usage', 'Usage']];
  const PROJECT = ['conversations', 'source', 'harness'];
  let drawn = null, drawnView = null;

  function bar(s) {
    const a = H.active(), on = PROJECT.includes(s.base) ? 'projects' : s.base;
    $('bar').innerHTML = `<button class="logo" data-go="start" aria-label="Homepage">${Brand.mark()}</button>
      <nav aria-label="Pages">${NAV.map(([r, l]) => `<button data-go="${r}" ${r === on ? 'aria-current="page"' : ''}>${l}</button>`).join('')}</nav><span class="sp"></span>
      <button class="chip" data-go="accounts" title="Active on this machine"><i></i><b>${a.email}</b><span>S <b>${a.session ? a.session.percent + '%' : '—'}</b> W <b>${a.week.percent}%</b></span></button>
      <span class="fetched">${s.view === 'loading' ? `${CAD.staleAt} · updating…` : `Read ${CAD.fetchedAt}`}</span>
      <button class="btn icon rf" data-act="refresh" aria-label="Read /usage again">${icon('refresh')}</button>
      <button class="btn icon" data-go="command" aria-label="Find (Ctrl K)">${icon('search')}</button><button class="btn icon opt" data-act="settings" aria-label="Terminal settings">${icon('sliders')}</button>
      <button class="btn icon" data-theme-toggle aria-label="Light or dark">${icon(s.resolved === 'dark' ? 'sun' : 'moon')}</button><button class="btn icon" data-go="lock" aria-label="Lock">${icon('lock')}</button>`;
  }
  $('scales').innerHTML = ['12h', '2d', '10d', '3w'].map((k) => `<button data-scale="${k}">${k}</button>`).join('') + '<button data-scale-now>Now</button>';

  const isCover = (r) => r === 'start' || r === 'lock';
  function clock() {
    const t = TimeFacts.now();
    if ($('clock')) { $('clock').innerHTML = `${t.hh}:${t.mm}<i>:${t.ss}</i>`; $('date').textContent = `${t.weekday} ${t.dom} ${t.monthName} ${t.yearNum} · ${t.period.label}`; }
  }

  function page(s, first) {
    const cover = isCover(s.base);
    const keep = ['.list', '.turns'].map((q) => [q, document.querySelector(q)?.scrollTop || 0]);
    document.body.dataset.page = s.base;
    document.body.classList.toggle('covered', cover);
    Rulers.unmount();
    if (cover) {
      const el = $('cover');
      el.innerHTML = Pages[s.base]();
      clock();
      // the rulers' now line sits exactly on the axis' own now line, so one line runs through the whole page
      const tr = el.querySelector('.track')?.getBoundingClientRect(), [a, b] = Axis.SCALES['10d'];
      Rulers.mount($('rulers'), { lock: s.base === 'lock', nowX: tr ? (tr.left + (tr.width * -a) / (b - a)) / innerWidth : 0.5 });
      document.documentElement.style.setProperty('--apps-h', `${el.querySelector('.axis-lanes')?.offsetHeight || 0}px`);
      document.documentElement.style.setProperty('--apps-b', `${el.querySelector('.soons')?.offsetHeight || 0}px`);
    } else {
      if ($('cover').childElementCount) openCover();
      $('main').innerHTML = Pages[s.base]();
      document.documentElement.style.setProperty('--lanes-h', `${$('main').querySelector('.lanes').offsetHeight}px`);
    }
    Axis.showNow(!cover || s.base === 'start');
    Axis.collect();
    Axis.refresh();
    Axis.set(rangeOf(s.base), first && !Motion.on());
    const root = cover ? $('cover') : $('main');
    Motion.enter(root);
    Motion.count(root);
    if (drawn === s.base) keep.forEach(([q, y]) => { const el = document.querySelector(q); if (el) el.scrollTop = y; });
    if (s.base === 'conversations') spy();
  }
  /** The homepage opens along its own now line: left half to the past, right half to the future. */
  function openCover() {
    const el = $('cover');
    if (Motion.on()) {
      const ghost = el.cloneNode(true), ghost2 = el.cloneNode(true);
      const src = el.querySelector('canvas');
      for (const [g, clip, x] of [[ghost, 'inset(0 45% 0 0)', '-56vw'], [ghost2, 'inset(0 0 0 55%)', '46vw']]) {
        g.removeAttribute('id');
        g.className = 'cover-ghost';
        g.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
        const c = g.querySelector('canvas');
        c.width = src.width; c.height = src.height;
        c.getContext('2d').drawImage(src, 0, 0);
        g.style.clipPath = clip;
        document.body.append(g);
        g.animate([{ transform: 'none' }, { transform: `translateX(${x})` }], { duration: 620, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' }).finished.then(() => g.remove());
      }
    }
    el.innerHTML = '';
  }

  function spy() {
    const box = document.querySelector('.turns'), segs = [...document.querySelectorAll('.seg')];
    const mark = () => {
      const y = box.getBoundingClientRect().top + 90;
      const cur = [...box.querySelectorAll('.turn')].filter((t) => t.getBoundingClientRect().top < y).at(-1) || box.querySelector('.turn');
      segs.forEach((g) => g.classList.toggle('at', cur && g.dataset.seg === cur.dataset.turn));
    };
    box.addEventListener('scroll', mark, { passive: true });
    mark();
  }

  Mock.onChange((s) => {
    const overlay = s.route !== s.base;
    bar(s);
    if (drawn !== s.base || drawnView !== s.view || page.dirty) { page(s, drawn === null); drawn = s.base; drawnView = s.view; page.dirty = false; }
    Sheets.close();
    if (s.route === 'switch') Sheets.openSwitch();
    if (s.route === 'command') Sheets.openCommand();
    $('main').inert = $('bar').inert = $('cover').inert = overlay;
    Axis.refresh();
    Rulers.repaint?.();
  });

  // a switch changes figures and states on the page under the sheet: draw it again
  const switchTo = CAD.switchTo;
  CAD.switchTo = (id) => { switchTo(id); page.dirty = true; };
  const redraw = () => { page.dirty = true; Mock.set({}); dispatchEvent(new HashChangeEvent('hashchange')); };
  addEventListener('click', (e) => {
    const q = (x) => e.target.closest(x);
    let b;
    if ((b = q('[data-pick]'))) { Pages.sel.account = b.dataset.pick; if (Mock.read().route === 'accounts') redraw(); else Mock.go('accounts'); }
    else if ((b = q('[data-conv]'))) { Pages.sel.conv = b.dataset.conv; if (H.conversation(b.dataset.conv).project !== 'sample-app') Pages.sel.conv = 'c1'; if (Mock.read().route === 'conversations') redraw(); else Mock.go('conversations'); }
    else if (q('[data-theme-toggle]')) Mock.set({ theme: document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark' });
    else if ((b = q('[data-scale]'))) Axis.set(b.dataset.scale);
    else if (q('[data-scale-now]')) Axis.set(rangeOf(document.body.dataset.page));
    else if (q('[data-unlock]')) { q('[data-unlock]').innerHTML = `${icon('fingerprint')}Waiting for Windows Hello…`; setTimeout(() => Mock.go('start'), Motion.on() ? 650 : 0); }
    else if ((b = q('.seg'))) document.querySelector(`.turn[data-turn="${b.dataset.seg}"]`)?.scrollIntoView({ behavior: Motion.on() ? 'smooth' : 'auto', block: 'start' });
    else if (q('.rf')) q('.rf').querySelector('svg').animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: Motion.on() ? 700 : 0, easing: 'ease-in-out' });
  });
  addEventListener('keydown', (e) => {
    if (e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey || document.getElementById('overlay').childElementCount) return;
    const n = +e.key;
    if (n >= 1 && n <= 4) Mock.go(NAV[n - 1][0]);
    if (e.key === '+' || e.key === '=') Axis.zoom(0.7, Axis.width / 2);
    if (e.key === '-') Axis.zoom(1.4, Axis.width / 2);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const all = [...document.querySelectorAll('.lane .lab[data-pick], .lane .lab[data-go], .list .row')];
      const i = all.indexOf(document.activeElement);
      const next = all[i < 0 ? 0 : (i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length];
      if (next) { e.preventDefault(); next.focus(); }
    }
  });
  $('main').addEventListener('scroll', () => document.documentElement.style.setProperty('--scrolled', `${$('main').scrollTop}px`), { passive: true });
  TimeFacts.onTick(clock);
  Mock.start();
})();
