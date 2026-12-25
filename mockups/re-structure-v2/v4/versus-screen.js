// The switch as a versus screen: leaving account on the red side, next account on the light side, what will close in
// between. Confirming runs the five real steps; at the end the winner's side takes the whole screen. Also Ctrl K.
(function () {
  const { esc, active, account } = H;
  const box = document.getElementById('overlay');
  let timers = [];
  const wait = (f, ms) => timers.push(setTimeout(f, ms));

  function side(a, cls, label) {
    return `<section class="vs ${cls}"><div><p class="kicker">${label}</p><h1>${esc(a.name)}</h1><p class="sub">${esc(a.email)}</p>
      <dl><dt>Session</dt><dd>${a.session ? `${a.session.percent}% used` : 'Not started'}</dd><dt>Week</dt><dd>${a.week.percent}% used</dd></dl></div></section>`;
  }
  function openSwitch() {
    const from = active(), t = account(CAD.switchTarget), ready = CAD.accounts.filter((a) => a.state === 'ready'), to = t && t.state === 'ready' ? t : ready[0];
    box.innerHTML = `<div class="versus" role="dialog" aria-modal="true" aria-label="Switch account">${side(from, 'from', 'Leaving')}${side(to, 'to', 'Using next')}<span class="arrow">${icon('arrowRight')}</span>
      <div class="deal"><div class="closing"><h2>${CAD.running.length} Claude Code processes will close</h2><ul class="procs">${Parts.processes()}</ul><p>Conversations stay on disk. You can resume them after the switch.</p></div>
        <ol class="steps">${Parts.switchSteps(from, to).map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
        <footer><div class="pickto">${ready.length > 1 ? `<span>Or use</span>${ready.filter((a) => a !== to).map((a) => `<button class="btn" data-switch="${a.id}">${a.name}</button>`).join('')}` : ''}</div><button class="btn big" data-close>Cancel</button><button class="btn pri big" id="do-switch">${icon('swap')}Close them and switch</button></footer></div></div>`;
    const b = document.getElementById('do-switch');
    b.focus({ preventScroll: true });
    b.onclick = () => run(b, to);
  }
  function run(b, to) {
    const root = box.querySelector('.versus'), ms = Motion.on() ? 560 : 40;
    root.classList.add('busy');
    b.disabled = true;
    b.textContent = 'Switching…';
    const li = [...root.querySelectorAll('.steps li')];
    root.querySelectorAll('.procs li').forEach((p, i) => wait(() => p.classList.add('gone'), 60 + i * ms * 0.28));
    li.forEach((el, i) => wait(() => { li[i - 1]?.classList.add('done'); el.classList.add('doing'); }, i * ms));
    wait(() => { li.at(-1).classList.add('done'); root.classList.add('won'); root.querySelector('.to .kicker').textContent = 'Active on this machine'; }, li.length * ms);
    wait(() => { CAD.switchTo(to.id); Menu.st.account = to.id; Mock.go('home'); }, li.length * ms + (Motion.on() ? 1050 : 40));
  }
  function openCommand() {
    box.innerHTML = `<div class="veil" data-close></div><section class="cmd" role="dialog" aria-modal="true" aria-label="Find"><label class="find">${icon('search')}<input placeholder="Project, account, conversation or action" aria-label="Find"></label><div role="listbox" class="results" aria-label="Results"></div><footer><span><kbd>↑</kbd> <kbd>↓</kbd> choose</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></footer></section>`;
    Parts.finder(box);
  }
  function close() { timers.forEach(clearTimeout); timers = []; box.innerHTML = ''; }
  window.Versus = { openSwitch, openCommand, close };
})();
