// What is inside every window of v5. Win[id] = { title, icon, body(), foot?() }.
(function () {
  const { esc, level, active, project, convsOf, byDay, tailPath } = H;
  const { btn, pct, resets, left, limits, mainAction, moreActions } = Say;
  const st = { account: 'personal', project: 'sample-app', conv: 'c1' };
  /** Pixel progress bar: 25 squares */
  const bar = (l) => `<span class="pb ${l ? level(l.percent) : 'none'}" style="--p:${l ? l.percent : 0}"><i></i></span>`;
  const limit = (a, x) => `<div class="lim"><b>${x.name}${x.span ? ` <small>${x.span}</small>` : ''}</b>${pct(x.l, a.id + x.id)}${bar(x.l)}<p>${resets(x.l)}${left(x.l) ? `, ${left(x.l)}` : ''}</p></div>`;
  const conv = (c, withProject) => `<button class="line ${c.id === st.conv && !withProject ? 'cur' : ''}" data-conv="${c.id}">${pixel('chat')}<span><b>${esc(c.title)}</b><small>${withProject ? `${c.project}, ` : ''}${Say.when(c)}, ${c.turns} turns${c.branchedFrom ? `, forked at turn ${c.branchedFrom.turn}` : ''}</small></span>${c.running ? '<em class="tagr">Running</em>' : ''}${c.starred && !withProject ? icon('star', 'star') : ''}</button>`;
  const state = (a) => `<em class="st ${a.state}">${CAD.stateLabel[a.state]}</em>`;

  const Win = {
    machine: {
      title: 'This machine', icon: 'computer',
      body() {
        const a = active();
        return `<div class="me"><div class="screen">${pixel('computer', 'xl')}<div><p>Claude Code uses</p><h1>${esc(a.name)}</h1><p>${esc(a.email)}<br>${a.plan}</p></div></div>
          ${limits(a).map((x) => limit(a, x)).join('')}<div class="acts">${btn('open', 'terminal', 'Open Claude', 'pri')}${btn('resume', 'play', 'Resume a session')}</div>
          <label class="field">Folder<input placeholder="home" aria-label="Folder the terminal opens in"></label></div>`;
      },
    },
    others: {
      title: 'Other accounts', icon: 'users',
      body: () => `<table class="grid"><thead><tr><th>Account</th><th>Session</th><th>Week</th><th></th></tr></thead><tbody>${CAD.accounts.filter((a) => a.state !== 'active').map((a) => `<tr><td><b>${esc(a.name)}</b><small>${a.plan}</small></td>${a.state === 'disconnected' ? '<td colspan="2">Signed out. Log in again to use it.</td>' : `<td>${pct(a.session, a.id + 's')}${bar(a.session)}</td><td>${pct(a.week, a.id + 'w')}${bar(a.week)}</td>`}<td>${a.state === 'ready' ? `<button class="btn" data-switch="${a.id}">Use</button>` : btn('reconnect', '', 'Reconnect')}</td></tr>`).join('')}</tbody></table>`,
    },
    running: {
      title: () => (CAD.conversations.some((c) => c.running) ? 'Running now' : 'Recent conversations'), icon: 'chat',
      body: () => { const r = CAD.conversations.filter((c) => c.running); return (r.length ? r : CAD.conversations.slice(0, 3)).map((c) => conv(c, true)).join(''); },
    },
    accounts: {
      title: 'Accounts', icon: 'users',
      body: () => `<table class="grid big"><thead><tr><th>Account</th><th>State</th><th>Session, 5 hours</th><th>Week, 7 days</th></tr></thead><tbody>${CAD.accounts.map((a) => `<tr class="pick ${a.id === st.account ? 'sel' : ''}" data-pick="${a.id}"><td><button data-pick="${a.id}" aria-pressed="${a.id === st.account}"><b>${esc(a.name)}</b></button><small>${esc(a.email)}</small></td><td>${state(a)}<small>${a.plan}</small></td>${a.state === 'disconnected' ? '<td colspan="2">Token expired or signed out</td>' : [a.session, a.week].map((l, i) => `<td>${pct(l, a.id + 'swx'[i])}${bar(l)}<small>${resets(l)}</small></td>`).join('')}</tr>`).join('')}</tbody></table>`,
      foot: () => `${btn('connect', 'plus', 'Connect an account')}<span>Click a row to see everything about it</span>`,
    },
    account: {
      title: () => H.account(st.account).name, icon: 'key',
      body() {
        const a = H.account(st.account);
        return `<div class="me"><h1>${esc(a.name)}</h1><p>${esc(a.email)}<br>${a.plan} ${state(a)}</p>${limits(a).map((x) => limit(a, x)).join('') || '<p>Reconnect with the same account; the token vault is still here.</p>'}
          <div class="acts">${mainAction(a)}</div><div class="acts">${moreActions(a)}</div><div class="vault">${pixel('folder')}<p>Token vault<br><code>${esc(tailPath(a.vault, 1))}</code></p><button class="btn" data-act="path">Copy path</button></div></div>`;
      },
    },
    projects: {
      title: 'Projects', icon: 'folder',
      body: () => `<div class="files">${CAD.projects.map((p) => `<button class="fi ${p.id === st.project ? 'sel' : ''} ${p.missing ? 'missing' : ''}" data-project="${p.id}">${pixel('folder', 'l')}<b>${esc(p.name)}</b><small>${p.missing ? 'Folder missing' : p.running ? `${p.running} running` : p.last}</small></button>`).join('')}</div>`,
      foot: () => `${btn('add', 'plus', 'Add a project')}<span>${CAD.projects.length} projects</span>`,
    },
    project: {
      title: () => project(st.project).name, icon: 'folder',
      body() {
        const p = project(st.project), cs = convsOf(p.id);
        if (p.missing) return `<div class="me"><h1>${esc(p.name)}</h1><p>${esc(p.path)}</p><p>This folder moved or was deleted.</p><div class="acts">${btn('edit', 'folder', 'Fix the path', 'pri')}</div></div>`;
        return `<div class="me"><h1>${esc(p.name)}</h1><p>${esc(p.path)}${p.branch ? `, branch ${esc(p.branch)}` : ''}</p><div class="acts">${btn('open', 'plus', 'New conversation', 'pri')}${p.id === 'sample-app' ? '<button class="btn" data-go="conversations">Open project</button>' : ''}${btn('vscode', 'vscode', 'VS Code')}${btn('explorer', 'external', 'Explorer')}</div></div><h2>${cs.length ? 'Conversations' : 'No conversation yet'}</h2>${cs.map((c) => conv(c, true).replace(`${c.project}, `, '')).join('')}`;
      },
    },
    tokens: {
      title: 'Tokens', icon: 'chart',
      body() {
        const u = CAD.usage, max = Math.max(...u.daily.map((d) => d.v));
        return `<div class="sums">${u.windows.map((w) => `<div><span>${w.label}</span><b class="fig">${w.total}</b><small>${w.sessions} sessions<br>${w.responses} responses</small></div>`).join('')}</div>
          <h2>Last 14 days, in millions</h2><div class="cols">${u.daily.map((d, i) => `<div class="${i === 13 ? 'hot' : ''}" title="${d.d}: ${d.v}M"><b>${d.v || ''}</b><i style="--n:${Math.round((d.v / max) * 16)}"></i><span>${i === 13 ? 'Today' : +d.d.slice(0, 2)}</span></div>`).join('')}</div>`;
      },
      foot: () => '<span>Whole machine, without cache reads</span>',
    },
    models: {
      title: 'By model', icon: 'chart',
      body: () => `<p class="note">Last 7 days</p>${CAD.usage.byModel.map((m) => `<div class="lim"><b>${m.model.replace('claude-', '')}</b><b class="fig">${m.value}</b><span class="pb" style="--p:${m.share}"><i></i></span><p>${m.share}%</p></div>`).join('')}<h2>Today</h2><table class="grid slim"><tbody>${CAD.usage.todayParts.map((p) => `<tr><td>${p.label}</td><td><b class="fig">${p.value}</b></td></tr>`).join('')}</tbody></table>`,
    },
    advice: {
      title: 'What used your limit', icon: 'file',
      body: () => CAD.contributors.periods.map((p) => `<h2>${p.label}</h2><p class="note">${p.requests} requests, ${p.sessions} sessions</p>${p.tips.map((t) => `<div class="tip"><b class="fig">${t.percent}%</b><p>${esc(t.text)}<small>${esc(t.detail)}</small></p></div>`).join('')}<p class="note">${p.top.map((g) => `${g.kind}: ${g.items.map(([n, v]) => `${esc(n)} ${v}%`).join(', ')}`).join('<br>')}</p>`).join(''),
    },
    list: {
      title: 'sample-app', icon: 'folder',
      body: () => `<label class="field">${icon('search')}<input placeholder="Find a conversation" aria-label="Find a conversation"></label>${byDay(convsOf('sample-app')).map((g) => `<h2>${g.day}</h2>${g.items.map((c) => conv(c)).join('')}`).join('')}`,
      foot: () => btn('open', 'plus', 'New conversation'),
    },
    reader: {
      title: () => H.conversation(st.conv).title, icon: 'chat',
      body() { const c = H.conversation(st.conv); return c.id === 'c1' ? `<button class="btn older" data-act="refresh-older">Show ${CAD.olderTurns} earlier turns</button>${Parts.turns()}` : Say.unsampled; },
      foot() { const c = H.conversation(st.conv); return `${btn('resume', 'play', 'Resume', 'pri')}${btn('copy', 'fork', 'Fork')}${btn('star', 'star', 'Star')}${btn('hide', 'eye', 'Hide')}<span>${c.day} ${c.at}, branch ${c.branch}, ${c.turns} turns</span>`; },
    },
    files: { title: 'Files', icon: 'folder', body: () => Parts.tree(), foot: () => `${btn('explorer', 'external', 'Explorer')}` },
    editor: { title: CAD.openFile.path, icon: 'file', body: () => Parts.file(), foot: () => `${btn('vscode', 'vscode', 'Open in VS Code', 'pri')}${btn('path', 'copy', 'Copy path')}<span>${CAD.openFile.size}, read only</span>` },
    loads: { title: 'Claude Code loads', icon: 'archive', body: () => CAD.harness.map((g) => `<h2>${g.group}</h2>${g.items.map((i) => `<button class="line ${i.name === 'CLAUDE.md' ? 'cur' : ''}">${pixel('file')}<span><b>${esc(i.name)}</b><small>${esc(i.meta) || 'no arguments'}</small></span></button>`).join('')}`).join('') },
    preview: { title: CAD.harnessPreview.name, icon: 'file', body: () => Parts.preview(), foot: () => `${btn('vscode', 'vscode', 'Open in VS Code', 'pri')}<span>Read in every session of the project</span>` },
    clock: {
      title: 'Clock', icon: 'clock',
      body() { const t = TimeFacts.now(); return `<div class="clock"><b>${t.hh}<i>:</i>${t.mm}<small>${t.ss}</small></b><p>${t.weekday} ${t.dom} ${t.monthName} ${t.yearNum}</p><p>${t.period.label}, ${t.period.left} left of it</p></div>`; },
    },
    calendar: {
      title: () => TimeFacts.calendar().title, icon: 'file',
      body() { const c = TimeFacts.calendar(); return `<table class="cal"><thead><tr><th>Wk</th>${c.head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${c.weeks.map((w) => `<tr><th>${w.iso}</th>${w.days.map((d) => `<td class="${d.out ? 'out' : ''} ${d.today ? 'today' : ''}">${d.d}</td>`).join('')}</tr>`).join('')}</tbody></table>`; },
    },
    time: { title: 'Time gone', icon: 'clock', body: () => Say.time().map((x) => `<div class="lim"><b>${x.name}</b><b class="fig">${x.p.toFixed(1)}%</b><span class="pb" style="--p:${x.p}"><i></i></span><p>${x.note}</p></div>`).join('') },
    apps: {
      title: 'Workspace', icon: 'computer',
      body() {
        const a = active();
        const big = [['home', 'computer', 'Claude Management', `${a.name} active, session ${a.session ? a.session.percent + '%' : 'not started'}, week ${a.week.percent}%`], ['projects', 'folder', 'Projects', `${CAD.projects.length} projects, ${CAD.conversations.filter((c) => c.running).length} conversations running`], ['usage', 'chart', 'Token usage', `${CAD.usage.windows[0].total} today`]];
        return `<div class="launch">${big.map(([go, ic, n, s]) => `<button data-go="${go}">${pixel(ic, 'xl')}<span><b>${n}</b><small>${s}</small></span></button>`).join('')}</div><div class="soon">${Say.soon.map((u) => `<div>${pixel(u.icon, 'l')}<b>${u.label}</b><small>Soon</small></div>`).join('')}</div>`;
      },
    },
    login: {
      title: 'Welcome back', icon: 'key',
      body() { const t = TimeFacts.now(); return `<div class="login">${pixel('hand', 'xxl')}<div class="clock"><b>${t.hh}<i>:</i>${t.mm}<small>${t.ss}</small></b><p>${t.weekday} ${t.dom} ${t.monthName} ${t.yearNum}, ${t.period.label.toLowerCase()}</p></div><button class="btn pri big" data-unlock>${icon('fingerprint')}Unlock with Windows Hello</button></div>`; },
    },
  };
  /** Tidy layout per page, in % of the desktop: [window, x, y, w, h]; the first one is the main window. */
  const LAYOUT = {
    lock: [['login', 25, 7, 50, 52], ['time', 25, 62, 50, 34]],
    start: [['apps', 0, 0, 58, 100], ['clock', 59, 0, 41, 36], ['calendar', 59, 38, 22, 62], ['time', 82, 38, 18, 62]],
    home: [['machine', 0, 0, 43, 100], ['others', 44, 0, 56, 56], ['running', 44, 58, 56, 42]],
    accounts: [['accounts', 0, 0, 65, 100], ['account', 66, 0, 34, 100]],
    projects: [['projects', 0, 0, 38, 100], ['project', 39, 0, 61, 100]],
    usage: [['tokens', 0, 0, 48, 100], ['models', 49, 0, 21, 100], ['advice', 71, 0, 29, 100]],
    conversations: [['list', 0, 0, 30, 100], ['reader', 31, 0, 69, 100]],
    source: [['files', 0, 0, 26, 100], ['editor', 27, 0, 73, 100]],
    harness: [['loads', 0, 0, 30, 100], ['preview', 31, 0, 69, 100]],
  };
  /** Narrow screens (tablet): windows under each other instead of three thin columns. */
  const NARROW = {
    ...LAYOUT,
    lock: [['login', 6, 6, 88, 42], ['time', 6, 51, 88, 24]],
    start: [['apps', 0, 0, 100, 50], ['clock', 0, 52, 58, 20], ['calendar', 0, 74, 58, 26], ['time', 60, 52, 40, 48]],
    home: [['machine', 0, 0, 100, 47], ['others', 0, 49, 100, 29], ['running', 0, 80, 100, 20]],
    accounts: [['accounts', 0, 0, 100, 47], ['account', 0, 49, 100, 51]],
    usage: [['tokens', 0, 0, 100, 48], ['models', 0, 50, 36, 50], ['advice', 38, 50, 62, 50]],
    conversations: [['list', 0, 0, 36, 100], ['reader', 38, 0, 62, 100]],
  };
  window.Desk = { Win, layout: (r) => (innerWidth <= 1000 ? NARROW : LAYOUT)[r], st };
})();
