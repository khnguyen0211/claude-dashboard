// v6 shell: bar, wallet column (cards travel between pages), page entrance, stack layout, keys.
(function () {
  const $ = (id) => document.getElementById(id), st = Wallet.st;
  const NAV = [['home', 'Now'], ['accounts', 'Accounts'], ['projects', 'Projects'], ['usage', 'Usage']];
  const PROJECT = ['conversations', 'source', 'harness'];
  const EASE = 'cubic-bezier(.2,1,.25,1)';
  let drawn = null, view = null, dirty = false;

  function bar(s) {
    const on = PROJECT.includes(s.base) ? 'projects' : s.base;
    $('bar').innerHTML = `<button class="logo" data-go="start" aria-label="Homepage">${Brand.mark()}<b>cad</b></button><nav aria-label="Pages"><i class="ink"></i>${NAV.map(([r, l]) => `<button data-go="${r}" ${r === on ? 'aria-current="page"' : ''}>${l}</button>`).join('')}</nav><span class="sp"></span>${Say.tools(s)}`;
    ink();
  }
  let inkAt = null;
  function ink() {
    const c = document.querySelector('#bar nav [aria-current]'), i = document.querySelector('.ink');
    if (!i) return;
    const to = c ? { x: c.offsetLeft, w: c.offsetWidth } : null;
    i.style.opacity = to ? 1 : 0;
    if (!to) return;
    i.style.transform = `translateX(${to.x}px)`; i.style.width = `${to.w}px`;
    if (inkAt && Motion.on() && (inkAt.x !== to.x)) i.animate([{ transform: `translateX(${inkAt.x}px)`, width: `${inkAt.w}px` }, { transform: `translateX(${to.x}px)`, width: `${to.w}px` }], { duration: 420, easing: EASE });
    inkAt = to;
  }

  /** Stack: each card shows its name strip; the chosen card is pulled forward and everything below makes room. */
  function layStack() {
    const box = document.querySelector('.stack');
    if (!box) return;
    const cards = [...box.children], h = cards[0].offsetWidth / 1.586, room = Math.max(300, $('wallet').clientHeight - 150), sel = cards.findIndex((c) => c.getAttribute('aria-selected') === 'true');
    const strip = Math.max(50, Math.min(74, (room - h - 12) / (cards.length - 1)));
    let y = 0;
    cards.forEach((c, i) => {
      c.style.top = `${y}px`;
      c.style.zIndex = i + 1;
      y += i === sel ? h + 12 : strip;
    });
    box.style.height = `${sel === cards.length - 1 ? y - 12 : y - strip + (cards.length - 1 === sel ? 0 : strip)}px`;
    box.classList.add('laid');
  }

  function rects() { return new Map([...document.querySelectorAll('#wallet [data-card]')].map((e) => [e.dataset.card, e.getBoundingClientRect()])); }
  function render(base, { same = false } = {}) {
    const before = rects(), keep = ['.clist', '.plist'].map((q) => document.querySelector(q)?.scrollTop || 0);
    document.body.dataset.page = base;
    document.body.classList.toggle('locked', base === 'lock');
    Cards.paint();
    if (base === 'lock') { $('cover').innerHTML = Wallet.lock(); $('wallet').innerHTML = $('main').innerHTML = ''; enter($('cover')); return; }
    $('cover').innerHTML = '';
    $('wallet').innerHTML = Wallet.left(base);
    $('main').innerHTML = Wallet.right(base);
    if (same) ['.clist', '.plist'].forEach((q, i) => { const e = document.querySelector(q); if (e) e.scrollTop = keep[i]; });
    else $('main').scrollTop = $('wallet').scrollTop = 0;
    layStack();
    if (Motion.on()) {
      // cards keep their identity: the one in use grows, shrinks or joins the stack instead of being replaced
      const act = before.get(H.active().id);
      document.querySelectorAll('#wallet [data-card]').forEach((e, i) => {
        const r = e.getBoundingClientRect(), b = before.get(e.dataset.card) || (act && { left: act.left, top: act.top, width: act.width, height: act.height });
        if (!b) return void e.animate([{ transform: 'translateY(60px) rotate(-7deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 640, delay: 60 + i * 60, easing: 'cubic-bezier(.2,1.25,.3,1)', fill: 'backwards' });
        if (Math.abs(b.top - r.top) + Math.abs(b.left - r.left) + Math.abs(b.height - r.height) > 2) e.animate([{ transform: `translate(${b.left - r.left}px, ${b.top - r.top}px)`, height: `${b.height}px` }, { transform: 'none', height: `${r.height}px` }], { duration: 520, delay: same ? 0 : i * 28, easing: EASE, fill: 'backwards' });
      });
    }
    enter($('main'), same);
    if (!same) enter($('wallet'));
    Motion.count(document.body);
  }
  function enter(root, quick) {
    if (!Motion.on()) return;
    let n = 0;
    for (const e of root.querySelectorAll('[data-in], .sh, .ph, h1.big, .turn, .lims .lim, .acts, .facts, .pl, .cl, .soon li')) {
      const r = e.getBoundingClientRect();
      if (r.top > innerHeight || !r.width) continue;
      const k = e.dataset.in, f = k === 'x' ? { transform: 'scaleX(0)' } : k === 'y' ? { transform: 'scaleY(0)' } : { opacity: 0, transform: 'translateY(18px)' };
      e.animate([f, { opacity: 1, transform: 'none' }], { duration: k ? 760 : 460, delay: (quick ? 0 : 70) + (k ? 160 + (r.top / innerHeight) * 240 + (k === 'y' ? n++ * 14 : 0) : (r.top / innerHeight) * 340), easing: EASE, fill: 'backwards' });
    }
  }

  Mock.onChange((s) => {
    Swap.close();
    bar(s);
    if (drawn !== s.base || view !== s.view || dirty) { render(s.base); drawn = s.base; view = s.view; dirty = false; }
    if (s.route === 'switch') Swap.openSwitch();
    if (s.route === 'command') Swap.openCommand();
    for (const id of ['main', 'bar', 'wallet']) $(id).inert = s.route !== s.base;
  });
  const sw = CAD.switchTo;
  CAD.switchTo = (id) => { sw(id); dirty = true; Cards.paint(); };

  addEventListener('click', (e) => {
    const q = (x) => e.target.closest(x);
    let b;
    if ((b = q('[data-pick]'))) { st.account = b.dataset.pick; if (Mock.read().route !== 'accounts') return Mock.go('accounts'); render('accounts', { same: true }); document.querySelector(`.stack [data-pick="${st.account}"]`).focus({ preventScroll: true }); }
    else if ((b = q('[data-project]'))) { st.project = b.dataset.project; render('projects', { same: true }); document.querySelector(`[data-project="${st.project}"]`).focus({ preventScroll: true }); }
    else if ((b = q('[data-conv]'))) { st.conv = H.conversation(b.dataset.conv).project === 'sample-app' ? b.dataset.conv : 'c1'; if (Mock.read().route !== 'conversations') return Mock.go('conversations'); render('conversations', { same: true }); $('main').scrollTop = 0; }
    else if (q('[data-unlock]') && Motion.on()) document.querySelector('.flip').animate([{ transform: 'none' }, { transform: 'translateY(-26px) rotateY(180deg) scale(1.04)' }], { duration: 700, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' });
  });
  addEventListener('keydown', (e) => {
    if (e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey || $('overlay').childElementCount) return;
    if (+e.key >= 1 && +e.key <= 4) return Mock.go(NAV[e.key - 1][0]);
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!d) return;
    const left = document.querySelector('.stack, .plist, .clist');
    const all = left && !e.target.closest('#main') ? [...left.querySelectorAll('button')] : [...document.querySelectorAll('#main button')];
    const i = left && !e.target.closest('#main') && !left.contains(document.activeElement) ? all.findIndex((x) => x.matches('.cur, [aria-selected="true"]')) : all.indexOf(document.activeElement);
    const n = all[(i + d + all.length) % all.length];
    if (!n) return;
    e.preventDefault();
    n.focus();
    if (left?.contains(n) && !left.matches('.clist')) n.click();
  });
  TimeFacts.onTick(() => document.querySelectorAll('.clock').forEach((c) => (c.innerHTML = Wallet.clock())));
  addEventListener('resize', () => { layStack(); ink(); });
  document.fonts?.ready.then(() => { layStack(); ink(); });
  Mock.start();
})();
