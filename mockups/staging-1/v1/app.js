// v11 "TTY" — router and session behaviour: renders the frame + current window from the bridge state, plays the
// entry motion once per window (panes draw, rows print, meters fill), focus per pane, phone pane tabs, keyboard
// map (0–4, ~, s, /, :, L, ?, t, m, j/k, y/n), command-line messages, ticking clock (TimeFacts), the homepage "/"
// (routes lock + start, homepage.js) with counter-rolls on its readouts, the entry wave top → bottom (TTY.cascade)
// on every window change, and the live-signals toggle ([m]).
(function () {
  const $ = (id) => document.getElementById(id);
  const { ui } = TTY;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PAGES = { home: SysWin.home, accounts: SysWin.accounts, projects: SysWin.projects, usage: SysWin.usage, conversations: ProjWin.conversations, source: ProjWin.source, harness: ProjWin.harness };
  const FOCUS = { home: 'accounts', accounts: 'table', projects: 'list', usage: 'daily', conversations: 'pager', source: 'viewer', harness: 'ls' };
  const PHONE = { home: 'accounts', accounts: 'table', projects: 'list', usage: 'daily', conversations: 'pager', source: 'viewer', harness: 'preview' };
  let state = null, shown = null, msgTimer = null;
  ui.help = false;
  const HOME_ROUTES = ['lock', 'start'];

  /* ----- live signals (live-signals.css): on by default, [m] turns them off, remembered in this browser ----- */
  const root = document.documentElement;
  try { root.dataset.live = localStorage.getItem('cad-v1:live') === 'off' ? 'off' : 'on'; } catch { root.dataset.live = 'on'; }
  function refreshChips() { document.querySelectorAll('.mot').forEach((b) => (b.outerHTML = Frame.motionChip())); }
  function cycleMotion() {
    root.dataset.live = root.dataset.live === 'off' ? 'on' : 'off';
    try { localStorage.setItem('cad-v1:live', root.dataset.live); } catch {}
    refreshChips();
    say(`:live signals ${root.dataset.live}  [m]`);
  }
  document.addEventListener('visibilitychange', () => root.classList.toggle('tab-hidden', document.hidden));

  /* ----- window ----- */
  function paintWindow(animate) {
    const base = state.base;
    const win = $('win');
    win.innerHTML = (PAGES[base] || PAGES.home)();
    const grid = win.querySelector('.wgrid');
    // focus
    const f = ui.focus[base] || FOCUS[base];
    grid.querySelectorAll('.pane').forEach((p) => p.classList.toggle('is-focus', p.dataset.pane === f));
    // phone pane tabs (CSS shows them ≤ 600px)
    const panes = [...grid.querySelectorAll('.pane:not(.p-head)')];
    const on = ui.phone[base] || PHONE[base];
    panes.forEach((p) => p.classList.toggle('ph-on', p.dataset.pane === on));
    const bar = document.createElement('div');
    bar.className = 'phtabs';
    bar.setAttribute('role', 'tablist');
    bar.innerHTML = panes.map((p) => `<button type="button" role="tab" class="pht" data-phone="${p.dataset.pane}" aria-selected="${p.dataset.pane === on}">${{ pager: 'reader', table: 'accounts', ls: 'files', viewer: 'file', list: base === 'projects' ? 'projects' : 'list', models: 'models' }[p.dataset.pane] || p.dataset.pane}</button>`).join('');
    grid.before(bar);
    TTY.printable(win);
    win.classList.remove('anim');
    if (animate && !reduced()) {
      TTY.cascade(win, '.pr, .p-head .pane-b > *');
      void win.offsetWidth;
      win.classList.add('anim');
      clearTimeout(paintWindow.t);
      paintWindow.t = setTimeout(() => win.classList.remove('anim'), 2000);
    }
  }

  function paintBars() {
    $('titlebar').innerHTML = Frame.titlebar(state.resolved);
    $('cmdline').innerHTML = Frame.cmdline();
    $('status').innerHTML = Frame.status(state.base);
    tick();
  }

  function paintOverlay() {
    const r = state.route;
    if (r !== 'switch') Over.resetSwitch();
    $('overlay').innerHTML = r === 'switch' ? Over.switchOverlay() : r === 'command' ? Over.commandOverlay() : ui.help ? Over.helpOverlay() : '';
    const q = $('fz-q');
    if (q) { q.focus(); q.select(); }
    else if (r === 'switch') $('overlay').querySelector('.btn')?.focus();
  }

  /** Homepage "/" in its two states; focus restored; counter-rolls on the elapsed readouts when the page is entered. */
  function paintHome(entered) {
    const el = $('lock');
    if (!HOME_ROUTES.includes(state.route)) { el.innerHTML = ''; return; }
    el.innerHTML = Home.page(state.route, state.resolved);
    Home.fit(); // the launcher's live window miniature takes its frame's size
    const f = ui.homeFocus || 'act';
    el.querySelectorAll('.pane').forEach((p) => p.classList.toggle('is-focus', p.dataset.pane === f));
    if (entered && !reduced()) {
      const pg = el.querySelector('.homepg');
      TTY.cascade(pg, '.dm, .hs-when > *, .pg, .bm-lock, .lk-col, .lk-facts, .lk-acts, .mn-row, .pv-frame');
      void pg.offsetWidth;
      pg.classList.add('anim');
      clearTimeout(paintHome.t);
      paintHome.t = setTimeout(() => pg.classList.remove('anim'), 2000);
      if (window.TasteKit) TasteKit.moment(el.querySelector('.prog'), 'counter-rolls', { duration: 1200, stagger: 70 });
    }
    el.querySelector('.btn.pri')?.focus({ preventScroll: true });
  }

  function render(s) {
    const prevBase = shown, prevRoute = state && state.route;
    state = s;
    document.documentElement.dataset.route = s.route;
    shown = s.base;
    paintBars();
    // brand mark (brand.css): its meter fills once when the session frame appears (load / unlock), not on every window
    if (!HOME_ROUTES.includes(s.route) && (!prevRoute || HOME_ROUTES.includes(prevRoute)) && !reduced()) {
      $('tty').classList.add('boot');
      clearTimeout(render.boot);
      render.boot = setTimeout(() => $('tty').classList.remove('boot'), 1200);
    }
    if (!HOME_ROUTES.includes(s.route)) { paintWindow(prevBase !== s.base || paintWindow.first !== true); paintWindow.first = true; }
    paintOverlay();
    paintHome(prevRoute !== s.route);
  }

  /* ----- messages / clock ----- */
  function say(text) {
    ui.msg = text;
    $('cmdline').innerHTML = Frame.cmdline();
    clearTimeout(msgTimer);
    msgTimer = setTimeout(() => { ui.msg = ''; $('cmdline').innerHTML = Frame.cmdline(); }, 5000);
  }
  function tick(t = TimeFacts.now()) {
    const el = $('clock');
    if (el) el.textContent = t.time;
  }
  TimeFacts.onTick((t) => { tick(t); Home.tick(t); });

  const MSG = {
    open: () => `open claude --cwd ${H.project(ui.project).path}  (mockup: not started)`,
    resume: () => `claude --resume c1 in ${H.project('sample-app').path}  (mockup)`,
    refresh: () => `refresh /usage · 4 accounts · fetched ${CAD.fetchedAt}  (mockup)`,
    start: () => 'start session: side  (mockup)',
    reconnect: () => 'reconnect lab: opens the Claude login  (mockup)',
    connect: () => 'connect account: opens the Claude login  (mockup)',
    fork: (el) => `fork c1 from turn ${el.dataset.turn || CAD.turns.at(-1).n}  (mockup)`,
    copy: () => 'copied  (mockup)',
    star: () => 'star toggled  (mockup)',
    earlier: () => `${CAD.olderTurns} earlier turns would load here  (mockup)`,
    setup: () => 'setup code: enter the 6 digits from the CLI  (mockup)',
  };

  /* ----- clicks ----- */
  addEventListener('click', (e) => {
    const t = e.target;
    const th = t.closest('[data-theme-set]');
    if (th) { Mock.set({ theme: th.dataset.themeSet }); return; }
    if (t.closest('[data-close-ov]')) { closeOverlay(); return; }
    if (t.matches('[data-scrim]')) { closeOverlay(); return; }
    const ph = t.closest('[data-phone]');
    if (ph) { ui.phone[state.base] = ph.dataset.phone; paintWindow(false); return; }
    const cur = t.closest('[data-cursor]');
    if (cur) { ui.cursor = cur.dataset.cursor; focusPane(cur.closest('.pane')); paintWindow(false); return; }
    const pr = t.closest('[data-project]');
    if (pr) { ui.project = pr.dataset.project; paintWindow(false); return; }
    const cv = t.closest('[data-conv]');
    if (cv) { cv.closest('.pane-b').querySelectorAll('[data-conv]').forEach((x) => x.classList.toggle('cur', x === cv)); if (cv.dataset.conv !== CAD.openConversation) say('only c1 is loaded in this mockup'); }
    const act = t.closest('[data-act]');
    if (act) {
      const a = act.dataset.act;
      if (a === 'sw-go') { Over.runSwitch(() => paintOverlay()); return; }
      if (a === 'help') { ui.help = !ui.help; paintOverlay(); return; }
      if (a === 'motion') { cycleMotion(); return; }
      if (state.route === 'command') Mock.close();
      say(':' + (MSG[a] ? MSG[a](act) : `${a}  (mockup)`));
    }
    const pane = t.closest('.win .pane, .homepg .pane');
    if (pane) focusPane(pane);
  });
  /** Focus one pane of the current page (click or arrow keys); the new pane's title flashes once. */
  function focusPane(pane) {
    if (!pane || pane.classList.contains('is-focus')) return;
    pane.parentElement.querySelectorAll('.pane').forEach((p) => p.classList.toggle('is-focus', p === pane));
    pane.classList.remove('focus-new'); void pane.offsetWidth; pane.classList.add('focus-new');
    if (HOME_ROUTES.includes(state.route)) ui.homeFocus = pane.dataset.pane;
    else ui.focus[state.base] = pane.dataset.pane;
    pane.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  /** Arrow keys: move focus to the nearest visible pane in that direction (spatial, by pane centres). */
  function moveFocus(dir) {
    const scope = HOME_ROUTES.includes(state.route) ? $('lock') : $('win');
    const panes = [...scope.querySelectorAll('.pane:not(.p-head)')].filter((p) => p.offsetParent !== null);
    if (!panes.length) return;
    const cur = panes.find((p) => p.classList.contains('is-focus'));
    if (!cur) { focusPane(panes[0]); return; }
    const c = cur.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2;
    let best = null, score = Infinity;
    for (const p of panes) {
      if (p === cur) continue;
      const r = p.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const along = { ArrowRight: x - cx, ArrowLeft: cx - x, ArrowDown: y - cy, ArrowUp: cy - y }[dir];
      const across = dir === 'ArrowLeft' || dir === 'ArrowRight' ? Math.abs(y - cy) : Math.abs(x - cx);
      if (along <= 4) continue;
      const sc = along + across * 2;
      if (sc < score) { score = sc; best = p; }
    }
    if (best) focusPane(best);
  }
  function closeOverlay() {
    if (ui.help) { ui.help = false; paintOverlay(); return; }
    if (state.route === 'switch' || state.route === 'command') Mock.close();
  }

  /* ----- finder input ----- */
  addEventListener('input', (e) => { if (e.target.id === 'fz-q') { Over.fz.q = e.target.value; Over.fz.sel = 0; Over.fzUpdate(); } });

  /* ----- keys ----- */
  const WIN_KEYS = { 0: 'home', 1: 'accounts', 2: 'projects', 3: 'usage', 4: 'conversations' };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const r = state.route;
    if (r === 'command') {
      const n = Over.results().length;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        Over.fz.sel = (Over.fz.sel + (e.key === 'ArrowDown' ? 1 : -1) + n) % Math.max(n, 1);
        Over.fzUpdate();
      } else if (e.key === 'Enter' && e.target.id === 'fz-q') {
        e.preventDefault();
        document.querySelector('.fz-r.cur')?.click();
      }
      return;
    }
    if (e.key === 'Escape' && ui.help) { closeOverlay(); return; }
    if (e.target.matches('input, textarea')) return;
    if (e.key === 'm') { cycleMotion(); return; }
    if (/^Arrow(Up|Down|Left|Right)$/.test(e.key) && r !== 'switch') {
      e.preventDefault();
      if (e.shiftKey) { const b = document.querySelector('.pane.is-focus .pane-b'); if (b) b.scrollBy({ top: { ArrowDown: 120, ArrowUp: -120 }[e.key] || 0, left: { ArrowRight: 120, ArrowLeft: -120 }[e.key] || 0, behavior: reduced() ? 'auto' : 'smooth' }); }
      else moveFocus(e.key);
      return;
    }
    if (e.key === 't' && HOME_ROUTES.includes(r)) { Mock.set({ theme: state.resolved === 'dark' ? 'light' : 'dark' }); return; }
    if (r === 'lock') { if (e.key === 'Enter' && !e.target.closest('button')) Mock.go('start'); return; }
    if (r === 'start') {
      // launcher: 1-2 open, j/k move the highlight (preview follows), enter opens it, L locks
      const go = { 1: 'home', 2: 'projects', L: 'lock' }[e.key];
      if (go) Mock.go(go);
      else if (e.key === 'j' || e.key === 'k') Home.move(e.key === 'j' ? 1 : -1);
      else if (e.key === 'Enter' && !e.target.closest('button')) Home.open();
      else if ('345'.includes(e.key) && e.key.length === 1) Home.select(+e.key - 1);
      return;
    }
    if (r === 'switch') {
      if (e.key === 'y') Over.runSwitch(() => paintOverlay());
      else if (e.key === 'n' && Over.sw.phase !== 'running') Mock.close();
      return;
    }
    const k = e.key;
    if (WIN_KEYS[k]) Mock.go(WIN_KEYS[k]);
    else if (k === '~') Mock.go('start');
    else if (k === 's') Mock.go('switch');
    else if (k === '/' || k === ':') { e.preventDefault(); Mock.go('command'); }
    else if (k === 'L') Mock.go('lock');
    else if (k === '?') { ui.help = !ui.help; paintOverlay(); }
    else if (k === 't') Mock.set({ theme: state.resolved === 'dark' ? 'light' : 'dark' });
    else if ((k === 'j' || k === 'k') && (state.base === 'home' || state.base === 'accounts')) {
      const ids = CAD.accounts.map((a) => a.id);
      const i = ids.indexOf(ui.cursor);
      ui.cursor = ids[(i + (k === 'j' ? 1 : -1) + ids.length) % ids.length];
      paintWindow(false);
    } else if (k === 'Enter' && state.base === 'home' && e.target === document.body) Mock.go('accounts');
    else if (MSG[{ o: 'open', R: 'refresh', n: 'start', r: 'reconnect', f: 'fork' }[k]]) say(':' + MSG[{ o: 'open', R: 'refresh', n: 'start', r: 'reconnect', f: 'fork' }[k]]({ dataset: {} }));
  });

  Mock.onChange(render);
  Mock.start();
})();
