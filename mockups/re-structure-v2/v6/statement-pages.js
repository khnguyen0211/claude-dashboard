// v6 pages: left() = what the wallet column shows on this page, right() = the page. Exposes window.Wallet.
(function () {
  const { esc, level, active, project, convsOf, byDay, tailPath } = H;
  const { btn, pct, resets, left, limits, mainAction, moreActions } = Say;
  const { card } = Cards;
  const st = { account: 'personal', project: 'sample-app', conv: 'c1' };

  const bar = (l) => `<span class="bar ${l ? level(l.percent) : 'none'}"><i style="--p:${l ? l.percent / 100 : 0}" data-in="x"></i></span>`;
  const limit = (a, x, big = '') => `<div class="lim ${big}"><b>${x.name}${x.span ? ` <small>${x.span}</small>` : ''}</b>${pct(x.l, a.id + x.id)}${bar(x.l)}<p>${resets(x.l)}${left(x.l) ? `, ${left(x.l)}` : ''}</p></div>`;
  const inUse = (mini) => { const a = active(); return `<p class="lbl">This machine uses</p>${card(a, { tag: 'button', attrs: `data-go="accounts" ${mini ? 'data-mini' : ''} aria-label="${esc(a.name)}, open the wallet"`, note: mini ? `${a.session ? `Session ${a.session.percent}%` : 'No session'}, week ${a.week.percent}%` : '' })}`; };

  function machine() {
    const a = active();
    return `${inUse(false)}<div class="lims">${limits(a).map((x) => limit(a, x)).join('')}</div><div class="acts col">${btn('open', 'terminal', 'Open Claude', 'pri big')}${btn('resume', 'play', 'Resume a session', 'big')}</div>`;
  }
  /** All cards, overlapping as in a wallet; the chosen one is pulled out. */
  const stack = () => `<p class="lbl">Your wallet</p><div class="stack" role="listbox" aria-label="Accounts">${CAD.accounts.map((a, i) => card(a, { tag: 'button', attrs: `role="option" aria-selected="${a.id === st.account}" data-pick="${a.id}" data-i="${i}"`, note: a.state === 'disconnected' ? 'Signed out' : a.state === 'active' ? 'In use' : a.plan })).join('')}</div>${btn('connect', 'plus', 'Connect an account')}`;

  const activity = (list, withProject) => byDay(list).map((g) => `<h3>${g.day}</h3>${g.items.map((c) => `<button class="tx ${c.running ? 'run' : ''}" data-conv="${c.id}" data-in><span class="av">${esc(c.project[0].toUpperCase())}</span><span class="t"><b>${esc(c.title)}</b><small>${withProject ? c.project : c.branch}${c.branchedFrom ? `, forked at turn ${c.branchedFrom.turn}` : ''}</small></span><span class="amt"><b>${c.turns} turns</b><small>${c.running ? '<em>Running</em>' : c.at}</small></span></button>`).join('')}`).join('');

  function home() {
    const u = CAD.usage, max = Math.max(...u.daily.map((d) => d.v));
    return `<section><header class="sh"><h1>Other accounts</h1><button class="lk" data-go="accounts">Open wallet</button></header><div class="rows">${CAD.accounts.filter((a) => a.state !== 'active').map((a) => `<div class="acr ${a.state}" data-in><button data-pick="${a.id}" class="who">${card(a, { kind: 'thumb' })}<span><b>${esc(a.name)}</b><small>${a.plan}</small></span></button>${a.state === 'disconnected' ? '<p>Signed out. Log in again to use it.</p>' : `<div class="q"><span>Session</span>${pct(a.session, a.id + 's')}${bar(a.session)}</div><div class="q"><span>Week</span>${pct(a.week, a.id + 'w')}${bar(a.week)}</div>`}${a.state === 'ready' ? `<button class="btn" data-switch="${a.id}">Use</button>` : btn('reconnect', '', 'Reconnect')}</div>`).join('')}</div></section>
      <button class="spark" data-go="usage" data-in><span><small>Tokens today</small><b class="fig">${u.windows[0].total}</b></span><span><small>Last 7 days</small><b class="fig">${u.windows[1].total}</b></span><span class="sp14">${u.daily.map((d, i) => `<i class="${i === 13 ? 'hot' : ''}" style="--h:${d.v / max}" data-in="y"></i>`).join('')}</span></button>
      <section><header class="sh"><h1>Activity</h1><button class="lk" data-go="projects">All projects</button></header>${activity(CAD.conversations.slice(0, 7), true)}</section>`;
  }

  function accounts() {
    const a = H.account(st.account);
    return `<section class="acct" style="--k:${Cards.color(a.id)}"><header><div><h1 class="big">${esc(a.name)}</h1><p>${esc(a.email)}, ${a.plan}</p></div><span class="state ${a.state}">${a.state === 'active' ? 'In use on this machine' : CAD.stateLabel[a.state]}</span></header>
      <div class="bals">${limits(a).map((x) => limit(a, x, 'xl')).join('') || '<p class="mut">The token expired or was signed out. Reconnect with the same account to see its limits.</p>'}</div>
      <div class="acts">${mainAction(a, 'pri big')}${moreActions(a)}</div>
      <dl class="facts"><dt>Token vault</dt><dd><code>${esc(tailPath(a.vault, 1))}</code><button class="btn icon" data-act="path" aria-label="Copy path">${icon('copy')}</button></dd><dt>Folder for terminals</dt><dd><input placeholder="home" aria-label="Folder the terminal opens in"></dd></dl></section>`;
  }

  const projectList = () => `<p class="lbl">Projects</p><div class="plist">${CAD.projects.map((p) => `<button class="pl ${p.id === st.project ? 'cur' : ''} ${p.missing ? 'missing' : ''}" data-project="${p.id}"><span class="av">${esc(p.name[0].toUpperCase())}</span><span class="t"><b>${esc(p.name)}</b><small>${p.missing ? 'Folder missing' : p.running ? `${p.running} running` : p.last}</small></span>${p.pinned ? icon('star', 'star') : ''}</button>`).join('')}</div>${btn('add', 'plus', 'Add a project')}`;
  function projects() {
    const p = project(st.project), cs = convsOf(p.id);
    if (p.missing) return `<section><h1 class="big">${esc(p.name)}</h1><p class="mut">${esc(p.path)}</p><p class="gap">This folder moved or was deleted.</p><div class="acts">${btn('edit', 'folder', 'Fix the path', 'pri big')}</div></section>`;
    return `<section><h1 class="big">${esc(p.name)}</h1><p class="mut">${esc(p.path)}${p.branch ? `, branch ${esc(p.branch)}` : ''}</p><div class="acts gap">${btn('open', 'plus', 'New conversation', 'pri big')}${p.id === 'sample-app' ? '<button class="btn big" data-go="conversations">Open project</button>' : ''}${btn('vscode', 'vscode', 'VS Code')}${btn('explorer', 'external', 'Explorer')}${btn('edit', 'sliders', 'Edit')}</div>${cs.length ? activity(cs) : '<p class="mut">No conversation yet.</p>'}</section>`;
  }

  function usage() {
    const u = CAD.usage, max = Math.max(...u.daily.map((d) => d.v));
    return `<section><header class="sh"><h1>Token statement</h1><span class="mut">Whole machine, without cache reads</span></header>
      <div class="totals">${u.windows.map((w) => `<div data-in><small>${w.label}</small><b class="fig">${w.total}</b><small>${w.sessions} sessions, ${w.responses} responses</small></div>`).join('')}</div>
      <div class="bars">${u.daily.map((d, i) => `<div class="${i === 13 ? 'hot' : ''}" title="${d.d}: ${d.v}M"><b>${d.v || ''}</b><i style="--h:${d.v / max}" data-in="y"></i><small>${i === 13 ? 'Today' : +d.d.slice(0, 2)}</small></div>`).join('')}</div></section>
      <div class="two"><section><h2>By model, 7 days</h2>${u.byModel.map((m) => `<div class="lim"><b>${m.model.replace('claude-', '')}</b><b class="fig">${m.value}</b><span class="bar"><i style="--p:${m.share / 100}" data-in="x"></i></span><p>${m.share}%</p></div>`).join('')}</section><section><h2>Today</h2><ul class="parts">${u.todayParts.map((p) => `<li><span>${p.label}</span><b class="fig">${p.value}</b></li>`).join('')}</ul></section></div>
      <div class="two">${CAD.contributors.periods.map((p) => `<section><h2>What used your limit, ${p.label.toLowerCase()}</h2>${p.tips.map((t) => `<div class="tip"><b class="fig">${t.percent}%</b><p>${esc(t.text)}<small>${esc(t.detail)}</small></p></div>`).join('')}<p class="mut sm">${p.top.map((g) => `${g.kind}: ${g.items.map(([n, v]) => `${esc(n)} ${v}%`).join(', ')}`).join('<br>')}</p></section>`).join('')}</div>`;
  }

  const TABS = [['conversations', 'Conversations'], ['source', 'Source'], ['harness', 'Harness']];
  const tabs = (r) => `<nav class="seg" aria-label="Project">${TABS.map(([k, l]) => `<button data-go="${k}" ${k === r ? 'aria-current="page"' : ''}>${l}</button>`).join('')}</nav>`;
  const phead = (h, p, acts) => `<header class="ph"><div><h1>${h}</h1><p class="mut">${p}</p></div><div class="acts">${acts}</div></header>`;
  const convList = () => `<p class="lbl">sample-app</p>${tabs('conversations')}<label class="find">${icon('search')}<input placeholder="Find a conversation" aria-label="Find a conversation"></label><div class="clist">${byDay(convsOf('sample-app')).map((g) => `<h3>${g.day}</h3>${g.items.map((c) => `<button class="cl ${c.id === st.conv ? 'cur' : ''}" data-conv="${c.id}"><b>${esc(c.title)}</b><small>${c.running ? '<em>Running</em>, ' : ''}${c.at}, ${c.turns} turns</small>${c.starred ? icon('star', 'star') : ''}</button>`).join('')}`).join('')}</div>${btn('open', 'plus', 'New conversation')}`;
  function conversations() {
    const c = H.conversation(st.conv);
    return `${phead(esc(c.title), `${c.day} ${c.at}, branch ${c.branch}, ${c.turns} turns${c.running ? ', <em>running</em>' : ''}`, `${btn('resume', 'play', 'Resume', 'pri')}${btn('copy', 'fork', 'Fork')}<button class="btn icon" data-act="star" aria-label="Star">${icon('star')}</button><button class="btn icon" data-act="hide" aria-label="Hide">${icon('eye')}</button>`)}${c.id === 'c1' ? `<button class="btn older" data-act="refresh-older">Show ${CAD.olderTurns} earlier turns</button>${Parts.turns()}` : Say.unsampled}`;
  }
  const source = () => `${phead(CAD.openFile.path, `${CAD.openFile.size}, read only`, `${btn('vscode', 'vscode', 'Open in VS Code', 'pri')}${btn('path', 'copy', 'Copy path')}`)}<div class="code">${Parts.file()}</div>`;
  const harness = () => `${phead(CAD.harnessPreview.name, 'Claude Code reads this in every session of the project', btn('vscode', 'vscode', 'Open in VS Code', 'pri'))}<div class="code">${Parts.preview()}</div>`;
  const hlist = () => `<p class="lbl">sample-app</p>${tabs('harness')}<div class="clist">${CAD.harness.map((g) => `<h3>${g.group}</h3>${g.items.map((i) => `<button class="cl ${i.name === 'CLAUDE.md' ? 'cur' : ''}"><b>${esc(i.name)}</b><small>${esc(i.meta) || 'no arguments'}</small></button>`).join('')}`).join('')}</div>`;

  // homepage
  const clock = (t = TimeFacts.now()) => `${t.hh}:${t.mm}<small>${t.ss}</small>`;
  const date = (t = TimeFacts.now()) => `${t.weekday} ${t.dom} ${t.monthName} ${t.yearNum}`;
  const timeRow = () => `<ul class="time">${Say.time().map((x) => `<li><span>${x.name}</span><b class="fig">${x.p.toFixed(1)}%</b><span class="bar"><i style="--p:${x.p / 100}" data-in="x"></i></span><small>${x.note}</small></li>`).join('')}</ul>`;
  function start() {
    const a = active(), run = CAD.conversations.filter((c) => c.running).length;
    const rows = [['home', 'users', 'Claude Management', `${a.name} is in use, ${CAD.accounts.filter((x) => x.state === 'ready').length} more accounts ready`], ['projects', 'folder', 'Projects', `${CAD.projects.length} projects, ${run} conversations running`], ['usage', 'chart', 'Token usage', `${CAD.usage.windows[0].total} today`]];
    return `<div class="startp"><header><div><b class="clock">${clock()}</b><p>${date()}</p></div></header><nav class="apps" aria-label="Apps">${rows.map(([go, ic, n, s]) => `<button data-go="${go}" data-in>${icon(ic)}<span><b>${n}</b><small>${s}</small></span>${icon('arrowRight', 'go')}</button>`).join('')}</nav><ul class="soon">${Say.soon.map((u) => `<li>${icon(u.icon)}<b>${u.label}</b><small>Soon</small></li>`).join('')}</ul>${timeRow()}</div>`;
  }
  const lock = () => `<div class="lockp"><div class="flip">${Cards.back()}</div><div class="gate"><b class="clock">${clock()}</b><p>${date()}, ${TimeFacts.now().period.label.toLowerCase()}</p><button class="btn pri big" data-unlock>${icon('fingerprint')}Unlock with Windows Hello</button>${timeRow()}</div></div>`;

  const LEFT = { home: machine, start: machine, usage: machine, accounts: stack, projects: () => inUse(true) + projectList(), conversations: () => inUse(true) + convList(), source: () => `${inUse(true)}<p class="lbl">sample-app</p>${tabs('source')}<div class="clist">${Parts.tree()}</div>`, harness: () => inUse(true) + hlist() };
  const RIGHT = { home, start, usage, accounts, projects, conversations, source, harness };
  window.Wallet = { st, left: (r) => LEFT[r](), right: (r) => RIGHT[r](), lock, clock };
})();
