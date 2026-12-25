// v10 Cockpit: one screen, six panels around the gauge. Choosing an account re-aims the gauge and the history chart.
(function () {
  const $ = (id) => document.getElementById(id), { esc } = H, { btn, resets } = Say, T = Tool;
  const st = { pick: 'work', range: '24h', low: 'history' };
  const NAV = [['home', 'Monitor'], ['accounts', 'Accounts'], ['projects', 'Projects'], ['usage', 'Usage']];
  let ready = false;

  function bar(s) {
    $('bar').innerHTML = `<button class="logo" data-later="Homepage" aria-label="Homepage">${Brand.mark()}</button><nav aria-label="Pages">${NAV.map(([, l], i) => `<button ${i ? `data-later="${l}"` : 'aria-current="page"'}>${l}</button>`).join('')}</nav>
      <button class="find" data-go="command">${icon('search')}<span>Find a project, account or conversation</span><kbd>Ctrl K</kbd></button><span class="sp"></span><button class="chip" data-pick="${H.active().id}" title="In use on this machine"><i></i><b>${H.active().email}</b></button>
      <button class="btn icon" data-act="settings" aria-label="Terminal settings">${icon('sliders')}</button><button class="btn icon" data-theme-toggle aria-label="Light or dark">${icon(s.resolved === 'dark' ? 'sun' : 'moon')}</button><button class="btn icon" data-later="Lock screen" aria-label="Lock">${icon('lock')}</button>`;
  }
  const panel = (id, title, right, body, cls = '') => `<section class="panel ${cls}" id="p-${id}" aria-label="${title}"><header class="ph"><h2>${title}</h2>${right}</header><div class="pb">${body}</div></section>`;
  const seg = (key, opts) => `<div class="seg" role="group">${opts.map(([k, l]) => `<button data-set="${key}:${k}" aria-pressed="${st[key] === k}">${l}</button>`).join('')}</div>`;

  const accounts = () => panel('accounts', 'Accounts', `<span class="n">${CAD.accounts.length}</span><span class="sp"></span><button class="btn icon" data-act="connect" aria-label="Connect an account" title="Connect an account">${icon('plus')}</button>`,
    CAD.accounts.map((a) => `<button class="acc ${a.id === st.pick ? 'on' : ''} ${a.state === 'active' ? 'use' : ''}" data-pick="${a.id}" aria-pressed="${a.id === st.pick}"><b>${esc(a.name)}</b>${T.state(a)}${a.state === 'disconnected' ? '<span class="gone">Log in again to see its limits</span>' : `<span class="l">Session</span>${T.bar(a.session)}${T.pc(a.session)}<span class="l">Week</span>${T.bar(a.week)}${T.pc(a.week)}`}</button>`).join(''));

  function gauge() {
    const a = H.account(st.pick), lim = Say.limits(a), s = a.session;
    const acts = a.state === 'active' ? btn('open', 'terminal', 'Open Claude', 'pri') + btn('resume', 'play', 'Resume a session') : a.state === 'ready' ? `<button class="btn pri" data-switch="${a.id}">${icon('swap')}Use this account</button>${s ? '' : btn('start', 'bolt', 'Start session')}` : btn('reconnect', 'key', 'Reconnect', 'pri');
    return panel('gauge', esc(a.name), `<small>${esc(a.email)}, ${a.plan}</small><span class="sp"></span>${T.state(a)}`,
      `<div class="dial ${a.state === 'active' ? 'use' : ''}"><div class="ring">${T.gauge(a)}<div class="mid"><b class="num" ${s ? `data-count="${s.percent}" data-key="g"` : ''}>${s ? s.percent : '0'}</b><span>% of session</span><small>${s ? `${s.left} left` : a.state === 'disconnected' ? 'signed out' : 'not started'}</small></div></div>
        <div class="read">${lim.map((x, i) => `<div class="rl"><i class="k k${i}"></i><div><b>${x.name}</b><small>${x.l ? resets(x.l) : 'No 5-hour window yet'}</small></div>${T.pc(x.l)}<small class="w">${x.l?.progress || ''}</small></div>`).join('') || '<p class="empty">Token expired or signed out. Reconnect with the same account.</p>'}<p class="hint"><i class="nt"></i>how much of the window has passed</p>
        <div class="acts">${acts}${a.state === 'disconnected' ? '' : btn('logout', 'logout', 'Sign out')}<button class="btn icon" data-act="path" title="Copy the token vault path" aria-label="Copy the token vault path">${icon('copy')}</button></div></div></div>`, 'main');
  }
  const ids = () => [st.pick, ...CAD.accounts.filter((a) => a.id !== st.pick && a.state !== 'disconnected').map((a) => a.id)];
  const low = () => panel('low', st.low === 'history' ? 'Limit history' : 'Activity', `${st.low === 'history' ? `<small>${esc(H.account(st.pick).name)}, others behind</small>` : ''}<span class="sp"></span>${st.low === 'history' ? seg('range', [['24h', 'Session, 24 h'], ['7d', 'Week, 7 d']]) : ''}${seg('low', [['history', 'Chart'], ['log', 'Log']])}`, st.low === 'history' ? T.history(ids(), st.range) : T.log());
  const running = () => {
    const r = Quiet.recent();
    return panel('run', 'Running', `<span class="n">${CAD.conversations.filter((c) => c.running).length}</span><span class="sp"></span><small>a switch closes them</small>`, `${T.procs()}<h3 class="sub">${r.title === 'Running now' ? 'Conversations' : r.title}</h3>${r.list.map((c) => `<button class="cv" data-later="Conversation"><b>${c.running ? '<i class="live"></i>' : ''}${esc(c.title)}</b><small>${c.project}, ${c.branch}</small><small class="mono">${c.turns} turns</small></button>`).join('')}`);
  };
  const projects = () => panel('projects', 'Projects', `<span class="n">${CAD.projects.length}</span><span class="sp"></span><button class="btn icon" data-act="add" aria-label="Add a project" title="Add a project">${icon('plus')}</button>`,
    CAD.projects.map((p) => `<div class="pj ${p.missing ? 'missing' : ''}"><button data-later="Project"><b>${esc(p.name)}</b><small>${p.missing ? 'Folder missing' : `${p.branch}, ${p.last}`}</small></button>${p.running ? `<span class="rn"><i class="live"></i>${p.running}</span>` : ''}<button class="btn icon" data-act="${p.missing ? 'edit' : 'open'}" title="${p.missing ? 'Fix the path' : 'New conversation'}" aria-label="${p.missing ? 'Fix the path' : 'New conversation'}">${icon(p.missing ? 'folder' : 'plus')}</button></div>`).join(''));
  const tokens = () => panel('tokens', 'Tokens', `<span class="sp"></span>${CAD.usage.windows.map((w) => `<small>${w.label} <b class="num">${w.total}</b></small>`).join('')}`, T.dayBars());

  function all() { $('main').innerHTML = accounts() + gauge() + running() + projects() + low() + tokens(); }
  function swapPanel(id, html) { const o = $(`p-${id}`); o.outerHTML = html; return $(`p-${id}`); }

  function status(s) {
    const a = H.active();
    $('status').innerHTML = `<span><b>${esc(a.name)}</b> in use</span><span>${s.view === 'loading' ? `Limits from ${CAD.staleAt}, updating…` : `Limits read ${CAD.fetchedAt}`}</span><button class="rf" data-act="refresh">${icon('refresh')} Read again</button><span class="sp"></span><span><kbd>↑ ↓</kbd> account</span><span><kbd>Enter</kbd> use it</span><span><kbd>R</kbd> range</span><span><kbd>L</kbd> log</span><span class="mono" data-clock>${Quiet.clock()}</span>`;
    $('status').querySelector('.rf').classList.add('fetchedwrap');
  }
  Mock.onChange((s) => {
    Quiet.cancel();
    $('overlay').innerHTML = '';
    bar(s); status(s);
    all();
    if (Motion.on() && !ready) document.querySelectorAll('.panel').forEach((p, i) => p.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: i * 60, easing: 'ease-out', fill: 'backwards' }));
    if (!ready) Motion.count($('main'));
    ready = true;
    if (s.route === 'switch') {
      $('overlay').innerHTML = `<div class="veil" data-close></div><section class="dlg" role="dialog" aria-modal="true" aria-label="Switch account"><header class="ph"><h2>Switch account</h2></header>${T.swap()}</section>`;
      T.wireSwap(document.querySelector('.dlg'));
    }
    if (s.route === 'command') Quiet.command($('overlay'));
    for (const id of ['bar', 'main', 'status']) $(id).inert = ['switch', 'command'].includes(s.route);
  });
  const sw = CAD.switchTo;
  CAD.switchTo = (id) => { sw(id); st.pick = id; };

  function pick(id, focus) {
    // keep the rings of the old gauge as the start of the new ones: the needle moves, it is not redrawn
    const old = [...document.querySelectorAll('.rv')].map((r) => r.getAttribute('stroke-dasharray'));
    st.pick = id;
    swapPanel('accounts', accounts()); swapPanel('gauge', gauge()); swapPanel('low', low());
    if (Motion.on()) document.querySelectorAll('.rv').forEach((r, i) => r.animate([{ strokeDasharray: old[i] || '0 200' }, { strokeDasharray: r.getAttribute('stroke-dasharray') }], { duration: 900, easing: 'cubic-bezier(.3,.9,.2,1)' }));
    Motion.count($('p-gauge'));
    if (focus) document.querySelector(`#p-accounts [data-pick="${id}"]`).focus({ preventScroll: true });
  }
  addEventListener('click', (e) => {
    const q = (x) => e.target.closest(x);
    let b;
    if ((b = q('[data-pick]'))) pick(b.dataset.pick, !!q('#p-accounts'));
    else if ((b = q('[data-set]'))) { const [k, v] = b.dataset.set.split(':'); st[k] = v; swapPanel('low', low()); document.querySelector(`[data-set="${b.dataset.set}"]`)?.focus({ preventScroll: true }); }
    else if ((b = q('[data-later]'))) T.later(b.dataset.later);
  });
  addEventListener('keydown', (e) => {
    if (e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey || $('overlay').childElementCount) return;
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key], i = CAD.accounts.findIndex((a) => a.id === st.pick);
    if (d) { e.preventDefault(); pick(CAD.accounts[(i + d + CAD.accounts.length) % CAD.accounts.length].id, true); }
    if (e.key === 'Enter' && e.target.closest('#p-accounts, body') && !e.target.closest('.btn') && CAD.accounts[i].state === 'ready') { e.preventDefault(); CAD.switchTarget = st.pick; Mock.go('switch'); }
    if (e.key === 'r') { st.range = st.range === '24h' ? '7d' : '24h'; st.low = 'history'; swapPanel('low', low()); }
    if (e.key === 'l') { st.low = st.low === 'log' ? 'history' : 'log'; swapPanel('low', low()); }
  });
  Mock.start();
})();
