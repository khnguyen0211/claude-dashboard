// v14 Workspace: top menu, a grid grouped by project, a fixed inspector, a dock at the bottom that can be resized.
(function () {
  const { esc } = H, { btn } = Say, T = Tool, A = Admin, st = A.st;
  const $ = (id) => document.getElementById(id);
  const NAV = [['home', 'Workspace'], ['accounts', 'Accounts'], ['usage', 'Usage']];
  let dockH = 232, dockShut = false;

  function shell(s) {
    const a = H.active(), on = ['projects', 'conversations'].includes(s.page) ? 'home' : s.page;
    $('bar').innerHTML = `<button class="logo" data-later="Homepage" aria-label="Homepage">${Brand.mark()}</button><nav aria-label="Menu">${NAV.map(([r, l]) => `<button data-go="${r}" ${r === on ? 'aria-current="page"' : ''}>${l}</button>`).join('')}</nav><span class="sp"></span>${A.find('Go to project, account, session')}<span class="sp"></span>
      <div class="inuse use"><button class="chip" data-pick="${a.id}"><i></i><b>${esc(a.name)}</b></button><small>Session</small>${T.bar(a.session)}${T.pc(a.session)}<small>Week</small>${T.bar(a.week)}${T.pc(a.week)}</div>${A.tools(s)}`;
    $('status').innerHTML = `<span>${A.running().length ? `<i class="live"></i><b>${A.running().length}</b> running` : 'Nothing running'}</span><span><b>${A.rows().length}</b> of ${CAD.conversations.length} sessions</span>${A.read(s)}<span class="sp"></span><span><kbd>/</kbd> filter</span><span><kbd>↑ ↓</kbd> select</span><span><kbd>1</kbd> <kbd>2</kbd> <kbd>4</kbd> pages</span><span class="mono" data-clock>${Quiet.clock()}</span>`;
  }
  /** The toolbar changes with the selection, as in any grid tool. */
  const toolbar = (c) => `<div class="tl1">${A.search()}${A.filters()}${A.projectPick()}<span class="sp"></span>${c ? A.sessionActs(c) : ''}<i class="vr"></i>${btn('add', 'folder', 'Add project')}${btn('open', 'plus', 'New')}</div>`;

  function inspector(c) {
    if (!c) return '<aside class="insp"><p class="empty">Select a session to see it here.</p></aside>';
    const tabs = [['turns', 'Turns'], ['facts', 'Details']];
    return `<aside class="insp" aria-label="Selected session"><header class="ph"><h2>${esc(c.title)}</h2></header><div class="tabs1">${tabs.map(([k, l]) => `<button data-set="tab:${k}" data-fid="t-${k}" aria-pressed="${st.tab === k}">${l}</button>`).join('')}<span class="sp"></span>${c.running ? '<span class="stt run"><i></i>Running</span>' : ''}</div><div class="pb reading" data-keep="insp">${st.tab === 'facts' ? A.facts(c) : A.turns(c)}</div></aside>`;
  }
  function dock() {
    const tabs = [['accounts', 'Accounts', CAD.accounts.length], ['procs', 'Processes', A.running().length ? CAD.running.length : 0], ['log', 'Activity', '']];
    const body = { accounts: () => A.accounts({ cols: ['name', 'state', 'session', 'week', 'next', 'act'] }), procs: T.procs, log: () => A.log() }[st.dock]();
    return `<section class="dock ${dockShut ? 'shut' : ''}" style="--h:${dockH}px" aria-label="Dock"><div class="grip" role="separator" aria-label="Resize dock" tabindex="0"></div><div class="tabs1">${tabs.map(([k, l, n]) => `<button data-set="dock:${k}" data-fid="d-${k}" aria-pressed="${st.dock === k && !dockShut}">${l}${n === '' ? '' : ` <em>${n}</em>`}</button>`).join('')}<span class="sp"></span><button class="btn icon" data-dock aria-expanded="${!dockShut}" title="${dockShut ? 'Open the dock' : 'Close the dock'}" aria-label="${dockShut ? 'Open the dock' : 'Close the dock'}">${icon('chevronDown', dockShut ? 'up' : '')}</button></div><div class="pb" data-keep="dock">${body}</div></section>`;
  }
  function home() {
    const c = A.cur();
    return `${toolbar(c)}<div class="grid1"><section class="cells" data-keep="grid">${A.sessions({ grouped: true, cols: ['mark', 'title', 'branch', 'turns', 't'] })}</section>${inspector(c)}${dock()}</div>`;
  }
  /** Accounts side by side: one column per account, one row per fact. Easier to compare than cards. */
  function accounts() {
    const L = CAD.accounts, row = (n, f, cls = '') => `<tr class="${cls}"><th>${n}</th>${L.map((a) => `<td class="${a.id === st.pick ? 'on' : ''} ${a.state === 'active' ? 'use' : ''}">${a.state === 'disconnected' && cls === 'lim' ? '<span class="mut">no data</span>' : f(a)}</td>`).join('')}</tr>`;
    const lim = (l) => (l ? `<b class="pc big ${H.level(l.percent)}">${l.percent}%</b>${T.bar(l)}<small>${Say.resets(l)}<br>${l.left ? `${l.left} left` : ''}</small>` : '<span class="mut">No window yet</span>');
    const a = H.account(st.pick || H.active().id);
    return `<div class="tl1"><h1>Accounts</h1><small>${L.length} accounts, side by side</small><span class="sp"></span>${btn('connect', 'plus', 'Connect an account', 'pri')}</div>
      <div class="cmp-w" data-keep="cmp"><table class="cmp"><thead><tr><th></th>${L.map((x) => `<th class="${x.id === a.id ? 'on' : ''}"><button data-pick="${x.id}" data-fid="c-${x.id}"><b>${esc(x.name)}</b><small>${esc(x.email)}</small></button></th>`).join('')}</tr></thead><tbody>
        ${row('State', (x) => T.state(x))}${row('Plan', (x) => x.plan)}${row('Session, 5 hours', (x) => lim(x.session), 'lim')}${row('Week, 7 days', (x) => lim(x.week), 'lim')}${row('Week, Opus', (x) => (x.extra[0] ? lim(x.extra[0]) : '<span class="mut">none</span>'), 'lim')}${row('Token vault', (x) => `<code>${esc(H.tailPath(x.vault, 1))}</code>`)}
        ${row('', (x) => `<div class="stackb">${A.act(x)}${x.state === 'ready' && !x.session ? btn('start', 'bolt', 'Start session') : ''}${x.state === 'active' ? btn('resume', '', 'Resume a session') : ''}${x.state === 'disconnected' ? '' : btn('logout', '', 'Sign out', 'ghost')}${btn('remove', '', 'Remove', 'bad ghost')}</div>`, 'do')}</tbody></table>
        ${a.state === 'disconnected' ? '' : `<section class="hs ${a.state === 'active' ? 'use' : ''}"><h2>${esc(a.name)}</h2>${A.history(a)}</section>`}</div>`;
  }
  function conversations() {
    const c = A.cur() || CAD.conversations[0];
    return `<div class="tl1"><button class="btn" data-go="home">${icon('arrowLeft')}Workspace</button><h1>${esc(c.title)}</h1>${c.running ? '<span class="stt run"><i></i>Running</span>' : ''}<span class="sp"></span>${A.sessionActs(c, false)}</div><div class="one"><div class="reading" data-keep="r" tabindex="0">${A.turns(c)}</div><aside>${A.facts(c)}</aside></div>`;
  }
  const usage = () => `<div class="tl1"><h1>Usage</h1><small>Tokens on the whole machine, without cache reads</small></div><div class="us" data-keep="u"><section class="tot">${A.totals()}</section><section class="ch"><h2>Tokens a day, in millions</h2><div class="cbox">${T.dayBars()}</div></section><section class="tbs">${A.models()}${A.today()}${CAD.contributors.periods.map(A.advice).join('')}</section></div>`;

  addEventListener('click', (e) => {
    if (e.target.closest('[data-dock]')) A.update(() => { dockShut = !dockShut; });
    else if (e.target.closest('.dock [data-set]') && dockShut) A.update(() => { dockShut = false; });
  });
  function after() {
    const g = document.querySelector('.grip');
    if (!g) return;
    const set = (h) => { dockH = Math.max(110, Math.min(innerHeight - 300, h)); g.parentElement.style.setProperty('--h', `${dockH}px`); };
    g.onpointerdown = (e) => { const y = e.clientY, h = dockH; g.setPointerCapture(e.pointerId); g.onpointermove = (m) => set(h + y - m.clientY); g.onpointerup = () => { g.onpointermove = null; }; };
    g.onkeydown = (e) => { const d = { ArrowUp: 24, ArrowDown: -24 }[e.key]; if (d) { e.preventDefault(); set(dockH + d); } };
  }
  A.mount({ shell, after, pages: { home, projects: home, accounts, conversations, usage }, state: { sel: 'c1', pick: 'work', tab: 'turns' },
    dialog: (b) => `<section class="dlg" role="dialog" aria-modal="true" aria-label="Switch account"><header class="ph"><h2>Switch account</h2><span class="sp"></span><button class="btn icon" data-close aria-label="Close">${icon('x')}</button></header>${b}</section>` });
})();
