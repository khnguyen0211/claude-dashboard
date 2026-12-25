// The switch: this machine has ONE slot. The card in it goes back to the wallet, the new one goes in. Also Ctrl K.
(function () {
  const { esc, active, account } = H;
  const box = document.getElementById('overlay');
  let timers = [];
  const wait = (f, ms) => timers.push(setTimeout(f, ms));

  function openSwitch() {
    const from = active(), t = account(CAD.switchTarget), ready = CAD.accounts.filter((a) => a.state === 'ready'), to = t && t.state === 'ready' ? t : ready[0];
    box.innerHTML = `<div class="veil" data-close></div><section class="swap" role="dialog" aria-modal="true" aria-label="Switch account"><header><h1>Use ${esc(to.name)} on this machine</h1><button class="btn icon" data-close aria-label="Close">${icon('x')}</button></header>
      <div class="table"><div class="slot"><p class="lbl">This machine</p><div class="hole">${Cards.card(from)}</div></div><span class="arrow">${icon('arrowLeft')}</span><div class="slot"><p class="lbl">From your wallet</p><div class="hole soft">${Cards.card(to)}</div></div></div>
      <div class="deal"><div><h2>${CAD.running.length} Claude Code processes will close</h2><ul class="procs">${Parts.processes()}</ul><p class="mut">Conversations stay on disk. Resume them after the switch.</p></div><ol class="steps">${Parts.switchSteps(from, to).map((s) => `<li><i>${icon('check')}</i>${esc(s)}</li>`).join('')}</ol></div>
      <footer><span class="pickto">${ready.length > 1 ? `Or use ${ready.filter((a) => a !== to).map((a) => `<button class="btn" data-switch="${a.id}">${a.name}</button>`).join('')}` : ''}</span><button class="btn big" data-close>Cancel</button><button class="btn pri big" id="do-switch" style="--acc:${Cards.color(to.id)}">Close them and switch</button></footer></section>`;
    if (Motion.on()) box.querySelectorAll('.card').forEach((c, i) => c.animate([{ transform: `translateY(90px) rotate(${i ? 9 : -9}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 620, delay: 90 + i * 110, easing: 'cubic-bezier(.2,1.2,.3,1)', fill: 'backwards' }));
    const b = document.getElementById('do-switch');
    b.focus({ preventScroll: true });
    b.onclick = () => run(b, to);
  }
  function run(b, to) {
    const ms = Motion.on() ? 720 : 40, [a, c] = box.querySelectorAll('.hole .card'), li = [...box.querySelectorAll('.steps li')];
    const ra = a.getBoundingClientRect(), rc = c.getBoundingClientRect(), dx = rc.left - ra.left, dy = rc.top - ra.top;
    b.disabled = true;
    b.textContent = 'Switching…';
    box.querySelectorAll('.procs li').forEach((p, i) => wait(() => p.classList.add('gone'), 80 + i * ms * 0.25));
    const ease = 'cubic-bezier(.5,0,.15,1)';
    li.forEach((el, i) => wait(() => {
      li[i - 1]?.classList.add('done');
      el.classList.add('doing');
      if (!Motion.on()) return;
      if (i === 2) { a.style.zIndex = 3; a.animate([{ transform: 'none' }, { transform: `translate(${dx * 0.3}px, ${dy * 0.3 - 150}px) rotate(8deg) scale(1.04)`, offset: 0.5 }, { transform: `translate(${dx}px, ${dy + 26}px) rotate(3deg) scale(.96)` }], { duration: ms * 1.25, easing: ease, fill: 'forwards' }); }
      if (i === 3) { c.style.zIndex = 4; c.animate([{ transform: 'none' }, { transform: `translate(${-dx * 0.5}px, ${-dy * 0.5 + 46}px) rotate(-7deg) scale(1.07)`, offset: 0.45 }, { transform: `translate(${-dx}px, ${-dy}px)` }], { duration: ms * 1.25, easing: ease, fill: 'forwards' }); }
      if (i === 4) document.documentElement.style.setProperty('--acc', Cards.color(to.id));
    }, i * ms));
    wait(() => { li.at(-1).classList.add('done'); CAD.switchTo(to.id); Wallet.st.account = to.id; Motion.toast(`${to.name} is now in use on this machine`); Mock.go('home'); }, li.length * ms + (Motion.on() ? 260 : 0));
  }
  function openCommand() {
    box.innerHTML = `<div class="veil" data-close></div><section class="cmd" role="dialog" aria-modal="true" aria-label="Find"><label class="find">${icon('search')}<input placeholder="Project, account, conversation or action" aria-label="Find"></label><div role="listbox" class="results" aria-label="Results"></div><footer><span><kbd>↑</kbd> <kbd>↓</kbd> choose</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></footer></section>`;
    Parts.finder(box);
  }
  function close() { timers.forEach(clearTimeout); timers = []; box.innerHTML = ''; }
  window.Swap = { openSwitch, openCommand, close };
})();
