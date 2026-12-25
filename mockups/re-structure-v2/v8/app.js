// v8 shell: one scrolling document whose chapters are the pages, contents that follow the reading position, rows that unfold.
(function () {
  const $ = (id) => document.getElementById(id), EASE = Quiet.EASE;
  const CH = ['home', 'accounts', 'projects', 'usage'], PROJECT = ['conversations', 'source', 'harness'];
  let kind = null, view = null, dirty = false, quiet = 0, seen = new WeakSet();
  const kindOf = (r) => (CH.includes(r) ? 'main' : r);

  function bar(s) {
    const a = H.active();
    $('bar').innerHTML = `<button class="logo" data-go="start" aria-label="Homepage">${Brand.mark()}</button><span class="sp"></span><button class="chip" data-go="home"><b>${a.email}</b></button><span class="fetched">${s.view === 'loading' ? `Figures from ${CAD.staleAt}, updating…` : `Read at ${CAD.fetchedAt}`}</span>
      <button class="btn icon rf" data-act="refresh" aria-label="Read limits again" title="Read limits again">${icon('refresh')}</button><button class="btn icon" data-go="command" aria-label="Find (Ctrl K)" title="Find (Ctrl K)">${icon('search')}</button><button class="btn icon opt" data-act="settings" aria-label="Terminal settings">${icon('sliders')}</button><button class="btn icon" data-theme-toggle aria-label="Light or dark">${icon(s.resolved === 'dark' ? 'sun' : 'moon')}</button><button class="btn icon" data-go="lock" aria-label="Lock">${icon('lock')}</button>`;
  }
  /** Contents: a short rule stands beside the chapter being read and glides when it changes. */
  function mark(r) {
    const toc = $('toc'), on = toc.querySelector(`[data-ch="${r}"]`);
    toc.querySelectorAll('[data-ch]').forEach((b) => (b === on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    let m = toc.querySelector('.rule');
    if (!on) return m?.remove();
    if (!m) { m = document.createElement('i'); m.className = 'rule'; toc.prepend(m); }
    m.style.transform = `translateY(${on.offsetTop + on.offsetHeight / 2}px)`;
  }
  /** Each block settles the first time it is read, not again. */
  const io = new IntersectionObserver((es) => {
    let n = 0;
    for (const e of es) {
      if (!e.isIntersecting || seen.has(e.target)) continue;
      seen.add(e.target);
      e.target.classList.remove('wait');
      if (!Motion.on()) continue;
      const k = e.target.dataset.in, delay = Math.min(n++ * (k === 'y' ? 30 : 45), 620);
      e.target.animate(k === 'x' ? [{ transform: 'scaleX(0)' }, {}] : k === 'y' ? [{ transform: 'scaleY(0)' }, {}] : [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: k ? 1200 : 850, delay, easing: EASE, fill: 'backwards' });
    }
  }, { root: null, threshold: 0.01 });
  function watch(root) { seen = new WeakSet(); io.disconnect(); if (Motion.on()) root.querySelectorAll('[data-in]').forEach((e) => { if (e.dataset.in !== 'x') e.classList.add('wait'); io.observe(e); }); }

  const goTo = (r, smooth) => {
    const el = $(`ch-${r}`), doc = $('doc');
    if (!el) return;
    quiet = performance.now() + (smooth ? 900 : 120);
    doc.scrollTo({ top: r === 'home' ? 0 : el.offsetTop - 6, behavior: smooth && Motion.on() ? 'smooth' : 'auto' });
  };
  function draw(r, keep) {
    const k = kindOf(r), doc = $('doc'), y = doc.scrollTop;
    document.body.dataset.kind = k;
    document.body.dataset.page = r;
    doc.innerHTML = k === 'main' ? Folio.main() : Folio[k]();
    $('toc').innerHTML = Folio.TOC[k] ? Folio.TOC[k]() : '';
    if (keep) { doc.scrollTop = y; return; }
    doc.scrollTop = 0;
    if (k === 'main') goTo(r, false);
    watch(doc);
    if (Motion.on() && PROJECT.includes(r)) Quiet.enter($('toc'));
    Motion.count(doc);
  }

  Mock.onChange((s) => {
    Quiet.cancel();
    $('overlay').innerHTML = '';
    bar(s);
    const k = kindOf(s.base);
    if (kind !== k || view !== s.view || dirty) { draw(s.base, kind === k && !dirty && view !== s.view); kind = k; view = s.view; dirty = false; }
    else if (k === 'main' && !fromScroll) goTo(s.base, true);
    fromScroll = false;
    document.body.dataset.page = s.base;
    mark(s.base);
    if (s.route === 'switch') {
      $('overlay').innerHTML = Folio.sheet();
      const root = document.querySelector('.sheet'), { to } = Quiet.pair(), b = $('do-switch');
      b.focus({ preventScroll: true });
      b.onclick = () => { root.classList.add('go'); Quiet.runSwitch(root, to, (i) => { root.dataset.step = i; }); };
    }
    if (s.route === 'command') Quiet.command($('overlay'));
    for (const id of ['bar', 'toc', 'doc']) $(id).inert = s.route !== s.base;
  });
  const sw = CAD.switchTo;
  CAD.switchTo = (id) => { sw(id); dirty = true; };

  // reading position → route (so the address and the contents always say where you are)
  let fromScroll = false, tick = 0;
  $('doc').addEventListener('scroll', () => {
    if (kind !== 'main' || performance.now() < quiet || tick) return;
    tick = requestAnimationFrame(() => {
      tick = 0;
      const doc = $('doc'), line = doc.scrollTop + doc.clientHeight * 0.32, end = doc.scrollTop + doc.clientHeight > doc.scrollHeight - 4;
      const cur = end ? 'usage' : CH.filter((c) => $(`ch-${c}`).offsetTop <= line).at(-1) || 'home';
      if (cur !== document.body.dataset.page && Mock.read().route === Mock.read().route) { fromScroll = true; Mock.go(cur); }
    });
  }, { passive: true });

  /** Unfold in place: only classes change, CSS animates the row height. */
  function toggle(key, id, sel) {
    Folio.open[key] = Folio.open[key] === id ? null : id;
    document.querySelectorAll(`#ch-${key}s .row`).forEach((r) => {
      const b = r.querySelector('.nm'), on = (b.dataset.pick || b.dataset.project) === Folio.open[key];
      r.classList.toggle('on', on);
      b.setAttribute('aria-expanded', on);
    });
    document.querySelector(sel).focus({ preventScroll: true });
  }
  addEventListener('click', (e) => {
    const q = (x) => e.target.closest(x);
    let b;
    if ((b = q('[data-pick]'))) toggle('account', b.dataset.pick, `[data-pick="${b.dataset.pick}"]`);
    else if ((b = q('[data-project]'))) toggle('project', b.dataset.project, `[data-project="${b.dataset.project}"]`);
    else if ((b = q('[data-conv]'))) { Quiet.openConv(b.dataset.conv); if (Mock.read().route !== 'conversations') Mock.go('conversations'); else { const y = $('toc').scrollTop; draw('conversations'); $('toc').scrollTop = y; } }
    // choosing the same chapter again still goes there
    else if ((b = q('.tc[data-go]')) && kind === 'main') goTo(b.dataset.go, true);
  });
  addEventListener('keydown', (e) => {
    if (e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey || $('overlay').childElementCount) return;
    if (+e.key >= 1 && +e.key <= 4) return Mock.go(CH[e.key - 1]);
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (d && kind === 'main') return Mock.go(CH[(CH.indexOf(document.body.dataset.page) + d + 4) % 4]);
    if (d === -1 && PROJECT.includes(kind)) Mock.go('projects');
  });
  document.fonts?.ready.then(() => mark(document.body.dataset.page));
  Mock.start();
})();
