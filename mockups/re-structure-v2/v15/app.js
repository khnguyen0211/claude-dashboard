// v15 Admin: dark menu that folds, light workspace. Overview = what needs attention, the account in use, two tables.
(function () {
  const { esc } = H, { btn } = Say, T = Tool, A = Admin, st = A.st;
  const $ = (id) => document.getElementById(id);
  const MENU = [['home', 'home', 'Overview'], ['accounts', 'users', 'Accounts'], ['projects', 'folder', 'Projects'], ['usage', 'chart', 'Usage']];
  const TITLE = { home: 'Overview', accounts: 'Accounts', projects: 'Projects', conversations: 'Session', usage: 'Usage' };
  let folded = false;

  function shell(s) {
    const a = H.active(), on = s.page === 'conversations' ? 'projects' : s.page, need = A.attention().length;
    document.body.classList.toggle('folded', folded);
    $('side').innerHTML = `<button class="brand" data-later="Homepage" aria-label="Homepage">${Brand.mark()}<b>Claude accounts</b></button>
      <div class="now use"><small>In use on this machine</small><button data-pick="${a.id}"><b>${esc(a.name)}</b><span>${esc(a.email)}</span></button><div class="nl"><span>Session</span>${T.bar(a.session)}${T.pc(a.session)}<span>Week</span>${T.bar(a.week)}${T.pc(a.week)}</div></div>
      <nav aria-label="Menu">${MENU.map(([r, ic, l]) => `<button data-go="${r}" title="${l}" ${r === on ? 'aria-current="page"' : ''}>${icon(ic)}<span>${l}</span>${r === 'home' && need ? `<em>${need}</em>` : ''}</button>`).join('')}${Say.soon.map((u) => `<button disabled title="${u.label}, later">${icon(u.icon)}<span>${u.label}</span><em class="s">soon</em></button>`).join('')}</nav>
      <button class="fold" data-fold aria-expanded="${!folded}" title="${folded ? 'Unfold the menu' : 'Fold the menu'}">${icon('chevronLeft')}<span>Fold menu</span></button>`;
    $('bar').innerHTML = `<h1>${TITLE[s.page]}</h1><span class="sp"></span>${A.find('Search')}${A.read(s)}<i class="vr"></i>${A.tools(s)}<button class="chip"><i></i><b>${esc(a.email)}</b></button>`;
  }
  const sec = (t, sub, right, body, cls = '') => `<section class="panel ${cls}" data-in><header class="ph"><div><h2>${t}</h2>${sub ? `<small>${sub}</small>` : ''}</div><span class="sp"></span>${right}</header><div class="pb">${body}</div></section>`;

  function home() {
    const a = H.active(), at = A.attention(), run = A.running();
    const list = [...CAD.conversations].sort((x, y) => y.t - x.t).slice(0, innerHeight > 900 ? 12 : 5);
    return `${sec('Needs attention', '', `<small>${at.length} items</small>`, at.length ? `<ul class="att">${at.map(([lv, ic, t, sub, act]) => `<li class="${lv}">${icon(ic)}<b>${esc(t)}</b><span>${esc(sub)}</span>${act}</li>`).join('')}</ul>` : '<p class="empty">Nothing. Every account and folder is fine.</p>')}
      <section class="panel cur use" data-in><div class="id"><small>Account in use</small><b>${esc(a.name)}</b><span>${esc(a.email)}, ${a.plan}</span><div class="acts">${btn('open', 'terminal', 'Open Claude', 'pri')}${btn('resume', 'play', 'Resume a session')}</div></div><div class="ls">${A.limits(a)}</div></section>
      <div class="h2c">${sec('Accounts', 'Choose one to use next', `<button class="lk" data-go="accounts">Manage</button>`, A.accounts({ list: CAD.accounts.filter((x) => x !== a), cols: ['name', 'session', 'week', 'act'] }))}
      ${sec('Recent sessions', run.length ? `${run.length} running` : '', `<button class="lk" data-go="projects">All sessions</button>`, A.sessions({ cols: ['mark', 'title', 'project', 't'], list, sortable: false }))}</div>`;
  }
  /** Accounts read like a settings page: list at the left, titled sections at the right, dangerous things last. */
  function accounts() {
    const a = H.account(st.pick || H.active().id);
    const block = (t, sub, body, cls = '') => `<section class="set ${cls}"><div><h2>${t}</h2><p>${sub}</p></div><div>${body}</div></section>`;
    return `<div class="md"><section class="panel lst" data-in><header class="ph"><h2>${CAD.accounts.length} accounts</h2><span class="sp"></span>${btn('connect', 'plus', 'Connect')}</header><div class="pb" data-keep="l"><table class="tb"><tbody>${CAD.accounts.map((x) => `<tr data-key="a-${x.id}" data-pick="${x.id}" class="${x.id === a.id ? 'on' : ''} ${x.state === 'active' ? 'use' : ''}"><td><button data-pick="${x.id}" data-fid="a-${x.id}"><b>${esc(x.name)}</b></button>${T.state(x)}<small>${x.state === 'disconnected' ? 'Log in again' : `Session ${x.session ? `${x.session.percent}%` : 'none'}, week ${x.week.percent}%`}</small></td></tr>`).join('')}</tbody></table></div></section>
      <section class="panel sets" data-in><header class="hd"><div><b>${esc(a.name)}</b><span>${esc(a.email)}, ${a.plan}</span></div><span class="sp"></span>${T.state(a)}${A.act(a, 'pri')}</header><div class="pb" data-keep="d">
        ${block('Limits', 'Read from /usage. Includes claude.ai and other machines.', `<div class="lms ${a.state === 'active' ? 'use' : ''}">${A.limits(a)}</div>${a.state === 'ready' && !a.session ? btn('start', 'bolt', 'Start session') : ''}`)}
        ${a.state === 'disconnected' ? '' : block('History', 'How the limit filled up.', A.history(a), a.state === 'active' ? 'use' : '')}
        ${block('Token vault', 'Where this token rests while another account is in use.', `<p class="fx"><code>${esc(a.vault)}</code></p><div class="acts">${btn('path', 'copy', 'Copy path')}</div>`)}
        ${block('Sign out or remove', 'Removing asks for Windows Hello.', `<div class="acts">${a.state === 'disconnected' ? '' : btn('logout', 'logout', 'Sign out')}${btn('remove', 'x', 'Remove account', 'bad')}</div>`)}</div></section></div>`;
  }
  const projects = () => `<div class="bar1" data-in>${A.search()}${A.filters()}<span class="sp"></span>${btn('add', 'folder', 'Add a project')}${btn('open', 'plus', 'New conversation', 'pri')}</div><section class="panel grow" data-in><div class="pb" data-keep="g">${A.sessions({ grouped: true, cols: ['mark', 'title', 'branch', 'turns', 'source', 't', 'act'] })}</div></section>`;
  function conversations() {
    const c = A.cur() || CAD.conversations[0];
    return `<header class="sh1" data-in><button class="btn" data-go="projects">${icon('arrowLeft')}Projects</button><h2>${esc(c.title)}</h2>${c.running ? '<span class="stt active"><i></i>Running</span>' : ''}<span class="sp"></span>${A.sessionActs(c, false)}</header><div class="rd"><section class="panel" data-in><div class="pb reading" data-keep="r" tabindex="0">${A.turns(c)}</div></section>${sec('Details', '', '', A.facts(c), 'pad')}</div>`;
  }
  const usage = () => `<section class="panel tot" data-in>${A.totals()}</section>${sec('Tokens a day', 'Millions, last 14 days, whole machine, without cache reads', '', T.dayBars(), 'ch')}<div class="g4">${[A.models(), A.today(), ...CAD.contributors.periods.map(A.advice)].map((x) => `<section class="panel" data-in><div class="pb">${x}</div></section>`).join('')}</div>`;

  addEventListener('click', (e) => { if (e.target.closest('[data-fold]')) { folded = !folded; document.body.classList.toggle('folded', folded); const b = document.querySelector('[data-fold]'); b.setAttribute('aria-expanded', !folded); } });
  A.mount({ shell, pages: { home, accounts, projects, conversations, usage }, openOn: ['home', 'projects'], state: { pick: 'work', sel: null },
    dialog: (b) => `<section class="dlg" role="dialog" aria-modal="true" aria-label="Switch account"><header class="ph"><h2>Switch account</h2><span class="sp"></span><button class="btn icon" data-close aria-label="Close">${icon('x')}</button></header>${b}</section>` });
})();
