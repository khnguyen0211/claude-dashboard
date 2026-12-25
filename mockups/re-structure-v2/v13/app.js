// v13 Console: grouped side menu, page header with its actions, figures in one strip, tables, details in a drawer.
(function () {
  const { esc } = H, { btn, resets } = Say, T = Tool, A = Admin, st = A.st;
  const $ = (id) => document.getElementById(id);
  const MENU = [
    ['', [['home', 'today', 'Overview', () => '']]],
    ['Manage', [['accounts', 'users', 'Accounts', () => CAD.accounts.length], ['projects', 'chat', 'Sessions', () => CAD.conversations.length], ['usage', 'chart', 'Usage', () => '']]],
    ['Later', Say.soon.map((u) => [null, u.icon, u.label, () => 'soon'])],
  ];
  const TITLE = { home: 'Overview', accounts: 'Accounts', projects: 'Sessions', conversations: 'Sessions', usage: 'Usage' };
  function shell(s) {
    const a = H.active(), on = s.page === 'conversations' ? 'projects' : s.page;
    if (!$('side').childElementCount) $('side').innerHTML = '<div class="brand"></div><nav aria-label="Menu"></nav><div class="proj"></div><div class="who"></div>';
    $('side').querySelector('.brand').innerHTML = `<button data-later="Homepage" aria-label="Homepage">${Brand.mark()}<b>Claude accounts</b></button>`;
    // the menu stays mounted so its marker can glide
    const nav = $('side').querySelector('nav');
    nav.innerHTML = `<i class="mk"></i>${MENU.map(([g, l]) => `${g ? `<h3>${g}</h3>` : ''}${l.map(([r, ic, n, c]) => `<button ${r ? `data-go="${r}"` : 'disabled'} ${r === on ? 'aria-current="page"' : ''}>${icon(ic)}<span>${n}</span><em>${c()}</em></button>`).join('')}`).join('')}`;
    const cur = nav.querySelector('[aria-current]'), mk = nav.querySelector('.mk'), to = cur.offsetTop;
    mk.style.transform = `translateY(${to}px)`;
    if (Motion.on() && shell.y !== undefined && shell.y !== to) mk.animate([{ transform: `translateY(${shell.y}px)` }, { transform: `translateY(${to}px)` }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
    shell.y = to;
    $('side').querySelector('.proj').innerHTML = `<h3>Projects</h3>${CAD.projects.map((p) => `<button data-project="${p.id}" class="${st.project === p.id && on === 'projects' ? 'on' : ''} ${p.missing ? 'missing' : ''}"><span>${p.name}</span>${p.running ? '<i class="live"></i>' : ''}</button>`).join('')}`;
    $('side').querySelector('.who').innerHTML = `<button data-pick="${a.id}" class="chip"><i></i><b>${esc(a.email)}</b></button>`;
    const c = A.cur();
    $('bar').innerHTML = `<nav class="crumb" aria-label="Where you are"><button data-go="${on}">${TITLE[s.page]}</button>${s.page === 'conversations' && c ? `${icon('chevronRight')}<b>${esc(c.title)}</b>` : ''}</nav><span class="sp"></span>${A.find('Search projects, accounts, sessions')}<span class="sp"></span>${A.read(s)}${A.tools(s)}`;
  }
  const head = (t, sub, acts) => `<header class="pg" data-in><div><h1>${t}</h1><p>${sub}</p></div><div class="acts">${acts}</div></header>`;
  const box = (t, right, body, cls = '') => `<section class="panel ${cls}" data-in><header class="ph"><h2>${t}</h2><span class="sp"></span>${right}</header><div class="pb">${body}</div></section>`;
  const more = (r, l) => `<button class="lk" data-go="${r}">${l}</button>`;

  function home() {
    const a = H.active(), u = CAD.usage.windows, k = (l, v, sub, bar = '') => `<div><small>${l}</small><b class="v">${v}</b>${bar}<small>${sub}</small></div>`;
    return `${head('Overview', `${esc(a.name)} is in use on this machine`, `${btn('resume', 'play', 'Resume a session')}${btn('open', 'terminal', 'Open Claude', 'pri')}`)}
      <section class="kpi use" data-in>${k('Account in use', esc(a.name), `${esc(a.email)}, ${a.plan}`)}${k('Session, 5 hours', a.session ? `${a.session.percent}%` : 'Not started', resets(a.session), T.bar(a.session))}${k('Week, 7 days', `${a.week.percent}%`, resets(a.week), T.bar(a.week))}${k('Running', A.running().length, A.running().length ? `${CAD.running.length} Claude Code processes` : 'nothing to close')}${k('Tokens today', u[0].total, `${u[1].total} in 7 days`)}</section>
      <div class="g2">${box('Recent sessions', more('projects', 'All sessions'), A.sessions({ cols: ['mark', 'title', 'project', 't'], list: [...CAD.conversations].sort((x, y) => y.t - x.t).slice(0, innerHeight > 900 ? 13 : 8), sortable: false }))}
        ${box('Other accounts', more('accounts', 'All accounts'), A.accounts({ list: CAD.accounts.filter((x) => x !== a), cols: ['name', 'session', 'week', 'act'] }), 'slim')}
        ${box('Activity', '', A.log(5))}${box('Claude Code processes', '<small>closed by a switch</small>', T.procs())}</div>`;
  }
  const drawer = (title, acts, body) => `<aside class="drawer1" aria-label="${title}"><header class="ph"><h2>${title}</h2><span class="sp"></span><button class="btn icon" data-unselect aria-label="Close" title="Close (Esc)">${icon('x')}</button></header><div class="pb" data-keep="dr"><div class="acts">${acts}</div>${body}</div></aside>`;
  function accounts() {
    const a = st.pick && H.account(st.pick);
    return `${head('Accounts', `${CAD.accounts.length} accounts, ${CAD.accounts.filter((x) => x.state === 'ready').length} ready to use`, btn('connect', 'plus', 'Connect an account', 'pri'))}<div class="wd ${a ? 'open' : ''}"><section class="panel" data-in><div class="pb" data-keep="l">${A.accounts()}</div></section>
      ${a ? drawer(esc(a.name), `${A.act(a, a.state === 'ready' ? 'pri' : '')}${a.state === 'active' ? btn('resume', '', 'Resume') : ''}${a.state === 'ready' && !a.session ? btn('start', '', 'Start session') : ''}${a.state === 'disconnected' ? '' : btn('logout', '', 'Sign out')}${btn('remove', '', 'Remove', 'bad')}`, `<div class="lms ${a.state === 'active' ? 'use' : ''}">${A.limits(a)}</div>${a.state === 'disconnected' ? '' : A.history(a)}<h3>Details</h3>${A.vault(a)}`) : ''}</div>`;
  }
  function projects() {
    const c = A.cur(), p = st.project !== 'all' && H.project(st.project);
    return `${head(p ? p.name : 'Sessions', p ? `${esc(p.path)}${p.branch ? `, branch ${p.branch}` : ''}` : `${A.running().length} running, ${CAD.conversations.length} in ${CAD.projects.length} projects`, p ? `<button class="btn" data-later="Source">Source</button><button class="btn" data-later="Harness">Harness</button>${btn('vscode', '', 'VS Code')}${btn('open', 'plus', 'New conversation', 'pri')}` : `${btn('add', 'folder', 'Add a project')}${btn('open', 'plus', 'New conversation', 'pri')}`)}
      <div class="bar1" data-in>${A.search()}${A.projectPick()}${A.filters()}<span class="sp"></span><small>${A.rows().length} shown</small></div>
      <div class="wd ${c ? 'open' : ''}"><section class="panel" data-in><div class="pb" data-keep="l">${A.sessions({ cols: c ? ['mark', 'title', 'project', 't'] : ['mark', 'title', 'project', 'branch', 'turns', 'source', 't', 'act'] })}</div></section>
      ${c ? drawer(esc(c.title), A.sessionActs(c), `${A.facts(c)}<h3>Latest turns</h3><div class="reading">${A.turns(c)}</div>`) : ''}</div>`;
  }
  function conversations() {
    const c = A.cur() || CAD.conversations[0];
    return `${head(esc(c.title), `${c.running ? '<i class="live"></i>Running, ' : ''}${c.project}, ${c.day} ${c.at}`, A.sessionActs(c, false))}<div class="rd"><section class="panel" data-in><div class="pb reading" data-keep="r" tabindex="0">${A.turns(c)}</div></section>${box('Details', '', A.facts(c), 'pad')}</div>`;
  }
  const usage = () => `${head('Usage', 'Tokens on the whole machine, without cache reads', '')}<section class="kpi t3" data-in>${A.totals()}</section>
      <div class="ug">${box('Tokens a day, in millions', '<small>last 14 days</small>', T.dayBars(), 'chart1')}${box('Breakdown', '', A.models() + A.today())}${CAD.contributors.periods.map((p) => box(p.label, `<small>${p.requests} requests</small>`, A.advice(p))).join('')}</div>`;

  A.mount({ shell, pages: { home, accounts, projects, conversations, usage }, openOn: ['home'], state: { pick: 'work', sel: null },
    dialog: (b) => `<section class="dlg" role="dialog" aria-modal="true" aria-label="Switch account"><header class="ph"><h2>Switch account</h2><span class="sp"></span><button class="btn icon" data-close aria-label="Close">${icon('x')}</button></header>${b}</section>` });
})();
