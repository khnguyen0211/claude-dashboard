// The machine: account vaults on the left, ~/.claude in the middle, projects on the right, wired for real. Only the active
// account's contact is closed. Dots run on a wire only where a Claude Code session is running. The switch happens here.
(function () {
  const { esc, active, level, account } = H;
  const pct = (l, k) => (l ? `<b class="fig ${level(l.percent)}"><span data-count="${l.percent}" data-key="${k}">${l.percent}</span>%</b>` : '<b class="fig none">—</b>');
  const bar = (l) => `<i class="mini ${l ? level(l.percent) : 'none'}" style="--p:${l ? l.percent / 100 : 0}"></i>`;
  let paths = {}, timers = [];

  function html() {
    const a = active();
    const nodes = CAD.accounts.map((x) => `<button class="node acc ${x.state}" data-acc="${x.id}" data-pick="${x.id}"><b>${esc(x.name)}</b><span class="plan">${x.state === 'disconnected' ? 'Signed out' : x.plan}</span>
        ${x.state === 'disconnected' ? '' : `<span class="ln">S ${bar(x.session)}${pct(x.session, 'm' + x.id + 's')}</span><span class="ln">W ${bar(x.week)}${pct(x.week, 'm' + x.id + 'w')}</span>`}</button>`).join('');
    const projs = CAD.projects.map((p) => `<div class="node prj ${p.missing ? 'missing' : ''} ${p.running ? 'run' : ''}" data-prj="${p.id}"><button data-go="${p.missing ? 'projects' : 'conversations'}"><b>${esc(p.name)}</b><span>${p.missing ? 'folder missing' : p.running ? `${p.running} running` : p.last}</span></button>${p.missing ? '' : `<button class="btn icon" data-act="open" aria-label="New conversation in ${esc(p.name)}">${icon('plus')}</button>`}</div>`).join('');
    return `<div class="wiring"><div class="col accs">${nodes}</div>
      <section class="machine"><header><code>~/.claude</code><span>active on this machine</span></header>
        <h1>${esc(a.name)}</h1><p>${esc(a.email)} · ${a.plan}</p>
        <div class="gauges">${[['Session', a.session], ['Week', a.week], ...a.extra.map((e) => [e.label, e])].map(([n, l]) => l ? `<div class="g ${level(l.percent)}"><span>${n}</span>${pct(l, 'big' + n)}<i style="--p:${l.percent / 100}"></i><small>resets ${l.resets}${l.progress ? ` · ${l.progress}` : ''}</small></div>` : `<div class="g"><span>${n}</span><b class="fig none">—</b><i style="--p:0"></i><small>No window yet. <button class="lk" data-act="start">Start session</button></small></div>`).join('')}</div>
        <div class="acts"><button class="btn pri" data-act="open">${icon('terminal')}Open Claude</button><button class="btn" data-act="resume">${icon('play')}Resume a session</button></div>
        <h2>${CAD.running.length && a.id === 'work' ? `${CAD.running.length} Claude Code processes` : 'No Claude Code process running'}</h2>
        <ul class="procs">${a.id === 'work' ? Parts.processes() : ''}</ul></section>
      <div class="col prjs">${projs}</div>
      <svg class="wires" aria-hidden="true"></svg><div class="pulses" aria-hidden="true"></div><div class="token" aria-hidden="true">${icon('key')}token</div></div>`;
  }

  /** Orthogonal cable with 45° corners. */
  function route(x1, y1, x2, y2, mx) {
    const dy = y2 - y1;
    if (Math.abs(dy) < 2) return `M${x1} ${y1}H${x2}`;
    const c = Math.min(12, Math.abs(dy) / 2, Math.abs(mx - x1), Math.abs(x2 - mx)), s = Math.sign(dy);
    return `M${x1} ${y1}H${mx - c}L${mx} ${y1 + s * c}V${y2 - s * c}L${mx + c} ${y2}H${x2}`;
  }

  function wire(root) {
    const box = root.querySelector('.wiring'), svg = root.querySelector('.wires'), m = root.querySelector('.machine');
    if (!box || getComputedStyle(svg).display === 'none') return;
    const L = (el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
    const M = L(m), out = [], pulses = [], tight = box.offsetWidth < 1000, step = tight ? 3 : 13;
    paths = {};
    const A = [...root.querySelectorAll('.acc')], P = [...root.querySelectorAll('.prj')];
    const spread = (n, i) => M.y + M.h / 2 + (i - (n - 1) / 2) * Math.min(46, (M.h - 60) / n);
    A.forEach((el, i) => {
      const r = L(el), y1 = r.y + r.h / 2, y2 = spread(A.length, i), x1 = r.x + r.w, gap = tight ? 24 : 52, x2 = M.x - gap;
      const mx = x1 + (x2 - x1) * 0.42 + Math.abs(i - (A.length - 1) / 2) * step;
      const on = el.classList.contains('active'), off = el.classList.contains('disconnected');
      const d = route(x1, y1, x2, y2, mx);
      paths[el.dataset.acc] = `${d}H${M.x}`;
      out.push(`<g class="w ${on ? 'on' : ''} ${off ? 'dead' : ''}" data-w="${el.dataset.acc}"><path class="case" d="${d}"/><path class="core" pathLength="1" d="${d}"/>
        <circle class="pin" cx="${x2}" cy="${y2}" r="4"/><line class="lever" x1="${x2}" y1="${y2}" x2="${M.x - 5}" y2="${y2}" style="transform-origin:${x2}px ${y2}px"/><circle class="pin" cx="${M.x - 4}" cy="${y2}" r="4"/></g>`);
    });
    P.forEach((el, i) => {
      const r = L(el), y2 = r.y + r.h / 2, y1 = spread(P.length, i), x1 = M.x + M.w, x2 = r.x;
      const mx = x2 - (x2 - x1) * 0.42 - Math.abs(i - (P.length - 1) / 2) * step;
      const d = route(x1, y1, x2, y2, mx), n = CAD.projects.find((p) => p.id === el.dataset.prj).running;
      out.push(`<g class="w p ${n ? 'on' : ''} ${el.classList.contains('missing') ? 'dead' : ''}"><path class="case" d="${d}"/><path class="core" pathLength="1" d="${d}"/></g>`);
      for (let k = 0; k < n; k++) pulses.push(`<i style="offset-path:path('${d}');animation-delay:${-k * 1.1 - i * 0.4}s"></i>`);
    });
    svg.setAttribute('viewBox', `0 0 ${box.offsetWidth} ${box.offsetHeight}`);
    svg.innerHTML = out.join('');
    root.querySelector('.pulses').innerHTML = pulses.join('');
  }

  const wait = (fn, ms) => timers.push(setTimeout(fn, ms));
  function targetOf() {
    const t = account(CAD.switchTarget);
    return t && t.state === 'ready' ? t : CAD.accounts.find((a) => a.state === 'ready');
  }
  /** Switch: the panel names what closes; the rest of the drawing dims so only the two wires and the machine are lit. */
  function openSwitch(root) {
    const from = active(), to = targetOf();
    root.classList.add('switching');
    root.querySelectorAll('.acc').forEach((n) => n.classList.toggle('lit', n.dataset.acc === from.id || n.dataset.acc === to.id));
    root.querySelector(`.w[data-w="${to.id}"]`)?.classList.add('next');
    const ready = CAD.accounts.filter((a) => a.state === 'ready');
    document.getElementById('overlay').innerHTML = `<section class="swpanel" role="dialog" aria-modal="true" aria-label="Switch account"><div class="t"><h1>${esc(from.name)} ${icon('arrowRight')} ${esc(to.name)}</h1>
        <p>${CAD.running.length} Claude Code processes will close. Conversations stay on disk.</p></div>
      <div class="pickto" role="group" aria-label="Account to use">${ready.map((a) => `<button class="btn" data-switch="${a.id}" aria-pressed="${a === to}">${a.name} <span>S ${a.session ? a.session.percent + '%' : '—'} W ${a.week.percent}%</span></button>`).join('')}</div>
      <ol class="steps">${Parts.switchSteps(from, to).map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      <div class="acts"><button class="btn" data-close>Cancel</button><button class="btn pri" id="do-switch">${icon('swap')}Close them and switch</button></div></section>`;
    document.getElementById('do-switch').onclick = (e) => run(root, from, to, e.currentTarget);
    document.getElementById('do-switch').focus({ preventScroll: true });
  }

  function travel(root, id, reverse, ms) {
    const t = root.querySelector('.token');
    if (!paths[id]) return;
    t.style.offsetPath = `path('${paths[id]}')`;
    t.animate([{ offsetDistance: reverse ? '100%' : '0%', opacity: 1 }, { offsetDistance: reverse ? '0%' : '100%', opacity: 1 }], { duration: ms, easing: 'cubic-bezier(.6,0,.3,1)' });
  }
  function run(root, from, to, b) {
    b.disabled = true;
    b.textContent = 'Switching…';
    document.querySelectorAll('.pickto .btn').forEach((x) => (x.disabled = true));
    const li = [...document.querySelectorAll('.steps li')], ms = Motion.on() ? 950 : 40;
    const acts = [
      () => { root.querySelector('.pulses').innerHTML = ''; root.querySelectorAll('.w.p.on').forEach((w) => w.classList.remove('on')); root.querySelectorAll('.procs li').forEach((p, i) => wait(() => p.classList.add('gone'), i * ms * 0.2)); },
      () => root.querySelector('.machine').classList.add('snap'),
      () => { travel(root, from.id, true, ms * 0.9); wait(() => root.querySelector(`.w[data-w="${from.id}"]`)?.classList.remove('on'), ms * 0.75); },
      () => { root.querySelector(`.w[data-w="${to.id}"]`)?.classList.add('on'); wait(() => travel(root, to.id, false, ms * 0.85), 60); },
      () => root.querySelector('.machine').classList.add('ok'),
    ];
    li.forEach((el, i) => wait(() => { li[i - 1]?.classList.replace('doing', 'done'); el.classList.add('doing'); if (Motion.on()) acts[i](); }, i * ms));
    wait(() => { CAD.switchTo(to.id); Motion.toast(`${to.name} is now active on this machine`); Mock.go('home'); }, li.length * ms);
  }
  function closeSwitch(root) { timers.forEach(clearTimeout); timers = []; root.classList.remove('switching'); root.querySelectorAll('.lit, .next').forEach((n) => n.classList.remove('lit', 'next')); }

  window.Machine = { html, wire, openSwitch, closeSwitch };
})();
