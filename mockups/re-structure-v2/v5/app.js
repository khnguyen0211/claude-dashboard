// v5 shell: menu bar, task bar, the switch as a copy dialog, Find, keys.
(function () {
  const $ = (id) => document.getElementById(id), st = Desk.st, { esc } = H;
  const TASKS = [['home', 'computer', 'Now'], ['accounts', 'users', 'Accounts'], ['projects', 'folder', 'Projects'], ['usage', 'chart', 'Usage'], ['project', 'chat', 'sample-app']];
  const PROJECT = ['conversations', 'source', 'harness'];
  let drawn = null, view = null, timers = [], lastProject = 'conversations';
  const wait = (f, ms) => timers.push(setTimeout(f, ms));

  function bars(s) {
    const inProject = PROJECT.includes(s.base), cover = s.base === 'start' || s.base === 'lock';
    if (inProject) lastProject = s.base;
    document.body.dataset.page = s.base;
    document.body.classList.toggle('locked', s.base === 'lock');
    const menus = inProject ? [['conversations', 'Conversations'], ['source', 'Source'], ['harness', 'Harness']] : [];
    $('bar').innerHTML = `<button class="logo" data-go="start" aria-label="Homepage">${Brand.mark()}<b>cad</b></button>${menus.length ? `<nav aria-label="Project">${menus.map(([r, l]) => `<button data-go="${r}" ${r === s.base ? 'aria-current="page"' : ''}>${l}</button>`).join('')}</nav>` : ''}<button class="tidy" data-tidy>Tidy windows</button><span class="sp"></span>${cover ? `<button class="btn icon" data-theme-toggle aria-label="Light or dark">${icon(s.resolved === 'dark' ? 'sun' : 'moon')}</button><button class="btn icon" data-go="lock" aria-label="Lock">${icon('lock')}</button>` : Say.tools(s)}<b class="mclock"></b>`;
    $('tasks').innerHTML = `<button class="home" data-go="start" data-task="start" ${s.base === 'start' ? 'aria-current="page"' : ''}>${pixel('hand')}<span>Home</span></button>${TASKS.map(([r, ic, l]) => `<button data-task="${r}" data-go="${r === 'project' ? lastProject : r}" ${r === s.base || (r === 'project' && inProject) ? 'aria-current="page"' : ''}>${pixel(ic)}<span>${l}</span></button>`).join('')}${Say.soon.slice(0, 1).map((u) => `<span class="soont">${pixel('terminal')}<span>${u.label}</span><small>soon</small></span>`).join('')}`;
    tick();
  }
  function tick(t = TimeFacts.now()) {
    const c = document.querySelector('.mclock');
    if (c) c.textContent = `${t.wd} ${t.hh}:${t.mm}`;
    document.querySelectorAll('.clock b').forEach((b) => (b.innerHTML = `${t.hh}<i>:</i>${t.mm}<small>${t.ss}</small>`));
  }

  // ---- the switch: one dialog, two folders, a token that flies each way ----
  function openSwitch() {
    const from = H.active(), t = H.account(CAD.switchTarget), ready = CAD.accounts.filter((a) => a.state === 'ready'), to = t && t.state === 'ready' ? t : ready[0];
    const steps = Parts.switchSteps(from, to);
    const fold = (id, ic, name, sub, tok) => `<div class="fold" id="${id}">${pixel(ic, 'xl')}<b>${esc(name)}</b><small>${sub}</small>${tok ? `<span class="tok" data-tok="${tok}">${pixel('key', 'l')}</span>` : ''}</div>`;
    $('overlay').innerHTML = `<div class="veil" data-close></div><section class="win dlg front" role="dialog" aria-modal="true" aria-label="Switch account"><header class="tb">${pixel('key')}<h2 class="tt">Use ${esc(to.name)} on this machine</h2></header>
      <div class="wb"><div class="copy">${fold('f-from', 'folder', `${from.name} vault`, 'its token goes here')}${fold('f-mac', 'computer', 'This machine', `now: ${from.name}`, 'from')}${fold('f-to', 'folder', `${to.name} vault`, `session ${to.session ? to.session.percent + '%' : 'not started'}, week ${to.week.percent}%`, 'to')}</div>
        <div class="total"><span class="pb" style="--p:0"><i></i></span><p id="doing">${CAD.running.length} Claude Code processes will close first. Conversations stay on disk.</p></div>
        <ul class="procs">${Parts.processes()}</ul></div>
      <footer class="wf"><span class="pickto">${ready.length > 1 ? `Or use ${ready.filter((a) => a !== to).map((a) => `<button class="btn" data-switch="${a.id}">${a.name}</button>`).join('')}` : ''}</span><button class="btn" data-close>Cancel</button><button class="btn pri" id="do-switch">Close them and switch</button></footer></section>`;
    const d = $('overlay').querySelector('.dlg'), b = $('do-switch');
    if (Motion.on()) { Wm.zoomRects(Wm.button('accounts'), d.getBoundingClientRect()); d.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: 330, fill: 'backwards' }); }
    b.focus({ preventScroll: true });
    b.onclick = () => run(b, to, steps);
  }
  function fly(tok, target, ms) {
    const a = tok.getBoundingClientRect();
    target.append(tok);
    const z = tok.getBoundingClientRect(), dx = a.left - z.left, dy = a.top - z.top;
    tok.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: `translate(${dx / 2}px, ${dy / 2 - 74}px) rotate(-16deg)`, offset: 0.5 }, { transform: 'none' }], { duration: ms, easing: 'ease-in-out' });
  }
  function run(b, to, steps) {
    const ms = Motion.on() ? 780 : 40, bar = document.querySelector('.total .pb'), procs = [...document.querySelectorAll('.procs li')];
    document.querySelectorAll('.dlg .btn').forEach((x) => (x.disabled = true));
    b.textContent = 'Switching…';
    steps.forEach((s, i) => wait(() => {
      $('doing').textContent = `${i + 1} of ${steps.length}: ${s}`;
      bar.style.setProperty('--p', ((i + 1) / steps.length) * 100);
      if (i === 0) procs.forEach((p, n) => wait(() => p.classList.add('gone'), n * ms * 0.25));
      if (i === 2) fly(document.querySelector('[data-tok="from"]'), $('f-from'), ms * 0.9);
      if (i === 3) fly(document.querySelector('[data-tok="to"]'), $('f-mac'), ms * 0.9);
      if (i === 4) $('f-mac').classList.add('ok');
    }, i * ms));
    wait(() => { CAD.switchTo(to.id); st.account = to.id; Motion.toast(`${to.name} is now active on this machine`); Mock.go('home'); }, steps.length * ms + (Motion.on() ? 350 : 0));
  }
  function openCommand() {
    $('overlay').innerHTML = `<div class="veil" data-close></div><section class="win dlg find-w front" role="dialog" aria-modal="true" aria-label="Find"><header class="tb">${pixel('file')}<h2 class="tt">Find</h2></header><div class="wb"><label class="field">${icon('search')}<input placeholder="Project, account, conversation or action" aria-label="Find"></label><div role="listbox" class="results" aria-label="Results"></div></div><footer class="wf"><span><kbd>↑</kbd> <kbd>↓</kbd> choose, <kbd>Enter</kbd> open, <kbd>Esc</kbd> close</span></footer></section>`;
    Parts.finder($('overlay'));
  }

  Mock.onChange((s) => {
    timers.forEach(clearTimeout);
    timers = [];
    $('overlay').innerHTML = '';
    bars(s);
    if (drawn !== s.base) { Wm.show(s.base, { instant: drawn === null && !Motion.on() }); drawn = s.base; }
    else if (view !== s.view) Wm.ids.forEach(Wm.fill);
    view = s.view;
    if (s.route === 'switch') openSwitch();
    if (s.route === 'command') openCommand();
    $('desk').inert = $('bar').inert = $('tasks').inert = s.route !== s.base;
  });
  const sw = CAD.switchTo;
  CAD.switchTo = (id) => { sw(id); Wm.ids.forEach(Wm.fill); };

  function swap(id, sel) { // the detail window shows another thing: blink its title, refill
    Wm.fill(id);
    const el = Wm.el(id);
    if (Motion.on()) el.querySelector('.wb').animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0)' }], { duration: 260, easing: 'steps(10)' });
    Motion.count(el);
    document.querySelector(sel)?.focus({ preventScroll: true });
  }
  addEventListener('click', (e) => {
    const q = (x) => e.target.closest(x);
    let b;
    if ((b = q('[data-pick]'))) { st.account = b.dataset.pick; if (Mock.read().route !== 'accounts') return Mock.go('accounts'); Wm.fill('accounts'); swap('account', `button[data-pick="${st.account}"]`); }
    else if ((b = q('[data-project]'))) { st.project = b.dataset.project; Wm.fill('projects'); swap('project', `[data-project="${st.project}"]`); }
    else if ((b = q('[data-conv]'))) { st.conv = H.conversation(b.dataset.conv).project === 'sample-app' ? b.dataset.conv : 'c1'; if (Mock.read().route !== 'conversations') return Mock.go('conversations'); Wm.fill('list'); swap('reader', `[data-win="list"] [data-conv="${st.conv}"]`); }
    else if (q('[data-tidy]')) Wm.tidy();
  });
  addEventListener('keydown', (e) => {
    if (e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey || $('overlay').childElementCount) return;
    if (+e.key >= 1 && +e.key <= 5) return Mock.go(+e.key === 5 ? lastProject : TASKS[e.key - 1][0]);
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) { const ids = Desk.layout(document.body.dataset.page).map((l) => l[0]), i = ids.findIndex((k) => Wm.el(k).classList.contains('front')), n = ids[(i + step + ids.length) % ids.length]; Wm.focus(n); Wm.el(n).querySelector('.wb').focus({ preventScroll: true }); return; }
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key], win = document.querySelector('#desk .win.front');
    if (d && win) { const all = [...win.querySelectorAll('.wb button')], i = all.indexOf(document.activeElement); if (all.length && !e.target.closest('[data-win="reader"]')) { e.preventDefault(); all[i < 0 ? 0 : (i + d + all.length) % all.length].focus(); } }
  });
  TimeFacts.onTick(tick);
  Mock.start();
})();
