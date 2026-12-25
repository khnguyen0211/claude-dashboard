// Pieces the three quiet versions compose differently: hairline meter, limit line, conversation line, steps runner, a slow
// top-to-bottom entrance. Exposes window.Quiet.
(function () {
  const { esc, level } = H;
  const { pct, resets, left } = Say;
  const EASE = 'cubic-bezier(.2,.7,.1,1)';
  const st = { account: 'personal', project: 'sample-app', conv: 'c1' };
  /** p in 0..100 */
  const meter = (l, plain) => `<span class="m ${l && !plain ? level(l.percent) : ''}"><i style="--p:${l ? l.percent / 100 : 0}" data-in="x"></i></span>`;
  const limit = (a, x, cls = '') => `<div class="lim ${cls}"><span class="n">${x.name}${x.span ? ` <small>${x.span}</small>` : ''}</span>${pct(x.l, a.id + x.id)}${meter(x.l)}<p>${resets(x.l)}${left(x.l) ? `, ${left(x.l)}` : ''}</p></div>`;
  const run = (c) => (c.running ? '<i class="live"></i>' : '');
  const meta = (c, withProject) => `${withProject ? `${c.project}, ` : ''}${c.running ? 'running, ' : ''}${Say.when(c)}, ${c.turns} turns${c.branchedFrom ? `, forked at turn ${c.branchedFrom.turn}` : ''}`;
  const stateWord = (a) => ({ active: 'In use', ready: 'Ready', disconnected: 'Signed out', mismatch: 'Wrong account' })[a.state];
  const running = () => CAD.conversations.filter((c) => c.running);
  const recent = () => { const r = running(); return { title: r.length ? 'Running now' : 'Recent conversations', list: r.length ? r : CAD.conversations.slice(0, 3) }; };
  const clock = (t = TimeFacts.now()) => `${t.hh}:${t.mm}`;
  const date = (t = TimeFacts.now()) => `${t.weekday} ${t.dom} ${t.monthName} ${t.yearNum}`;

  /** Everything appears in reading order, slowly: lines draw, text fades. */
  function enter(root, { base = 60, span = 420, y = 10 } = {}) {
    if (!Motion.on() || !root) return;
    const top = root.getBoundingClientRect().top;
    for (const e of root.querySelectorAll('[data-in]')) {
      const r = e.getBoundingClientRect();
      if (r.top > innerHeight || r.bottom < 0) continue;
      const k = e.dataset.in, delay = base + Math.max(0, (r.top - top) / innerHeight) * span;
      if (k === 'x') e.animate([{ transform: 'scaleX(0)' }, { transform: getComputedStyle(e).transform }], { duration: 1100, delay, easing: EASE, fill: 'backwards' });
      else if (k === 'y') e.animate([{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 1000, delay: delay + (r.left / innerWidth) * 260, easing: EASE, fill: 'backwards' });
      else e.animate([{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: 'none' }], { duration: 700, delay, easing: EASE, fill: 'backwards' });
    }
  }
  /** Runs the five steps on <ol class="steps">; onStep(i) lets a version show its own picture of the move. */
  let timers = [];
  const wait = (f, ms) => timers.push(setTimeout(f, ms));
  function runSwitch(root, to, onStep = () => {}) {
    const ms = Motion.on() ? 760 : 40, li = [...root.querySelectorAll('.steps li')];
    root.querySelectorAll('.btn, [data-switch]').forEach((b) => (b.disabled = true));
    const go = root.querySelector('#do-switch');
    if (go) go.textContent = 'Switching…';
    root.querySelectorAll('.procs li').forEach((p, i) => wait(() => p.classList.add('gone'), 100 + i * ms * 0.25));
    li.forEach((e, i) => wait(() => { li[i - 1]?.classList.add('done'); e.classList.add('doing'); onStep(i, ms); }, i * ms));
    wait(() => { li.at(-1).classList.add('done'); CAD.switchTo(to.id); st.account = to.id; Motion.toast(`${to.name} is now in use on this machine`); Mock.go('home'); }, li.length * ms + (Motion.on() ? 250 : 0));
  }
  const cancel = () => { timers.forEach(clearTimeout); timers = []; };
  const pair = () => { const from = H.active(), t = H.account(CAD.switchTarget), ready = CAD.accounts.filter((a) => a.state === 'ready'); const to = t && t.state === 'ready' ? t : ready[0]; return { from, to, others: ready.filter((a) => a !== to) }; };
  const otherPicks = (others) => (others.length ? `<p class="or">Or use ${others.map((a) => `<button class="lk" data-switch="${a.id}">${a.name}</button>`).join(' or ')}</p>` : '');
  function command(box) {
    box.innerHTML = `<div class="veil" data-close></div><section class="cmd" role="dialog" aria-modal="true" aria-label="Find"><label class="field">${icon('search')}<input placeholder="Project, account, conversation or action" aria-label="Find"></label><div role="listbox" class="results" aria-label="Results"></div><footer><span><kbd>↑ ↓</kbd> choose</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></footer></section>`;
    Parts.finder(box);
  }
  /** Conversation links open sample-app's reader (only c1 has sampled turns). */
  const openConv = (id) => { st.conv = H.conversation(id).project === 'sample-app' ? id : 'c1'; };
  const tabs = (r) => `<nav class="tabs" aria-label="Project">${[['conversations', 'Conversations'], ['source', 'Source'], ['harness', 'Harness']].map(([k, l]) => `<button data-go="${k}" ${k === r ? 'aria-current="page"' : ''}>${l}</button>`).join('')}</nav>`;
  TimeFacts.onTick((t) => document.querySelectorAll('[data-clock]').forEach((e) => { const s = clock(t); if (e.textContent !== s) e.textContent = s; }));
  window.Quiet = { st, EASE, meter, limit, run, meta, stateWord, recent, clock, date, enter, runSwitch, cancel, pair, otherPicks, command, openConv, tabs, esc };
})();
