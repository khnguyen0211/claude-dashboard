// Two sheets of v1: the switch (a sheet that is itself a small timeline: the now line crosses the five real steps) and Ctrl K.
(function () {
  const { esc, active, account } = H;
  const box = document.getElementById('overlay');
  let timers = [];
  const wait = (fn, ms) => timers.push(setTimeout(fn, ms));

  function openSwitch() {
    const from = active(), ready = CAD.accounts.filter((a) => a.state === 'ready');
    let to = account(CAD.switchTarget);
    if (!to || to.state !== 'ready') to = ready[0];
    const steps = Parts.switchSteps(from, to);
    const fig = (a) => `<div class="side"><span>${a === from ? 'Leaving' : 'Using next'}</span><b>${esc(a.name)}</b><small>${esc(a.email)}</small><p>Session <b>${a.session ? a.session.percent + '%' : 'not started'}</b> &nbsp; Week <b>${a.week.percent}%</b></p></div>`;
    box.innerHTML = `<div class="veil" data-close></div><section class="sheet sw" role="dialog" aria-modal="true" aria-label="Switch account">
      <header><h1>Use ${esc(to.name)} on this machine</h1><button class="btn icon" data-close aria-label="Close">${icon('x')}</button></header>
      <div class="pair">${fig(from)}${icon('arrowRight', 'big')}${fig(to)}<div class="other"><span>Other accounts ready</span>${ready.filter((a) => a !== to).map((a) => `<button class="btn" data-switch="${a.id}">${a.name}</button>`).join('')}</div></div>
      <div class="cols2"><div><h2>${CAD.running.length} Claude Code processes will close</h2><ul class="procs">${Parts.processes()}</ul><p class="mut">Conversations stay on disk; resume them after the switch.</p></div>
        <ol class="saga"><i class="head"></i>${steps.map((s) => `<li><b></b><span>${esc(s)}</span></li>`).join('')}</ol></div>
      <footer><button class="btn" data-close>Cancel</button><button class="btn pri" id="do-switch">${icon('swap')}Close them and switch</button></footer></section>`;
    box.querySelector('#do-switch').onclick = (e) => run(e.currentTarget, to);
    box.querySelector('#do-switch').focus({ preventScroll: true });
  }

  function run(b, to) {
    b.disabled = true;
    b.innerHTML = 'Switching…';
    const li = [...box.querySelectorAll('.saga li')], head = box.querySelector('.saga .head'), procs = [...box.querySelectorAll('.procs li')];
    const step = Motion.on() ? 620 : 60;
    li.forEach((el, i) => wait(() => {
      head.style.transform = `translateY(${el.offsetTop + 11}px)`;
      li[i - 1]?.classList.add('done');
      el.classList.add('doing');
      if (i === 0) procs.forEach((p, n) => wait(() => p.classList.add('gone'), n * step * 0.25));
    }, i * step));
    wait(() => {
      CAD.switchTo(to.id);
      Pages.sel.account = to.id;
      Motion.toast(`${to.name} is now active on this machine`);
      Mock.go('accounts');
    }, li.length * step + 200);
  }

  function openCommand() {
    box.innerHTML = `<div class="veil" data-close></div><section class="sheet cmd" role="dialog" aria-modal="true" aria-label="Find"><label class="find">${icon('search')}<input placeholder="Project, account, conversation or action" aria-label="Find" /></label><div role="listbox" class="results" aria-label="Results"></div>
      <footer class="keys"><span><kbd>↑</kbd> <kbd>↓</kbd> choose</span><span><kbd>Enter</kbd> open</span><span><kbd>Shift Enter</kbd> new conversation</span><span><kbd>Esc</kbd> close</span></footer></section>`;
    Parts.finder(box);
  }

  function close() { timers.forEach(clearTimeout); timers = []; box.innerHTML = ''; }
  box.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) Mock.close(); });
  window.Sheets = { openSwitch, openCommand, close };
})();
