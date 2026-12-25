// Pages of v4. Exposes window.Menu[route]().
(function () {
  const { esc, level, active, project, convsOf, byDay, tailPath } = H;
  const { btn, pct, resets, left, limits, mainAction, moreActions } = Say;
  const st = { account: 'personal', project: 'sample-app', conv: 'c1', item: 0 };

  /** Block meter: 20 slanted blocks, filled one after another. */
  const meter = (l, extra = '') => `<span class="meter ${!l ? 'none' : extra === 'plain' ? '' : level(l.percent)} ${extra}" style="--p:${l ? l.percent : 0}"><i></i></span>`;
  const limitRow = (a, x) => `<div class="lim"><div><b>${x.name}</b>${x.span ? `<small>${x.span}</small>` : ''}</div>${pct(x.l, a.id + x.id)}${meter(x.l)}<p>${resets(x.l)}${left(x.l) ? `, ${left(x.l)}` : ''}</p></div>`;

  const convRow = (c, showProject = true) => `<button class="conv ${c.running ? 'run' : ''}" data-conv="${c.id}" data-in="left"><b>${esc(c.title)}</b><span>${showProject ? `${c.project}, ` : ''}${Say.conv(c)}${c.branch && !showProject ? `, ${c.branch}` : ''}</span><em>${c.running ? 'Running' : Say.when(c)}</em></button>`;

  function home() {
    const a = active(), rest = CAD.accounts.filter((x) => x !== a), run = CAD.conversations.filter((c) => c.running);
    return `<div class="lobby"><section class="hero"><p class="kicker">Active on this machine</p><h1 data-fit>${esc(a.name)}</h1><p class="sub">${esc(a.email)}, ${a.plan}</p>
        <div class="lims">${limits(a).map((x) => limitRow(a, x)).join('')}</div>
        <div class="acts">${btn('open', 'terminal', 'Open Claude', 'pri big')}${btn('resume', 'play', 'Resume a session', 'big')}</div></section>
      <div class="side"><section><header><h2>Switch to</h2><button class="lk" data-go="accounts">All accounts</button></header>${rest.map((x) => x.state === 'disconnected'
        ? `<div class="mate off" data-in="left"><div class="nm"><b>${esc(x.name)}</b><small>Signed out</small></div><p>Log in again to use it</p>${btn('reconnect', '', 'Reconnect')}</div>`
        : `<div class="mate" data-in="left"><div class="nm"><b>${esc(x.name)}</b><small>${x.plan}</small></div><div class="mm"><span>Session</span>${meter(x.session)}${pct(x.session, x.id + 's')}<span>Week</span>${meter(x.week)}${pct(x.week, x.id + 'w')}</div><button class="btn" data-switch="${x.id}">Use</button></div>`).join('')}</section>
        <section><header><h2>${run.length ? 'Running now' : 'Recent conversations'}</h2><button class="lk" data-go="projects">All projects</button></header>${(run.length ? run : CAD.conversations.slice(0, 3)).map((c) => convRow(c)).join('')}</section></div></div>`;
  }

  function accounts() {
    return `<div class="title"><h1>Choose an account</h1>${btn('connect', 'plus', 'Connect an account')}</div>
      <div class="select" data-skew role="listbox" aria-label="Accounts">${CAD.accounts.map((a) => {
        const on = a.id === st.account;
        return `<section class="op ${a.state} ${on ? 'sel' : ''}" data-in="up"><button class="face" role="option" aria-selected="${on}" data-pick="${a.id}"><span class="tag">${CAD.stateLabel[a.state]}</span><b class="nm">${esc(a.name)}</b>
          ${on ? '' : a.state === 'disconnected' ? '<span class="pair">Log in again</span>' : `<span class="pair"><span><i>Session</i>${pct(a.session, a.id + 's')}${meter(a.session)}</span><span><i>Week</i>${pct(a.week, a.id + 'w')}${meter(a.week)}</span></span>`}</button>
          ${on ? `<div class="sheet"><p class="sub">${esc(a.email)}, ${a.plan}</p><div class="lims">${limits(a).map((x) => limitRow(a, x)).join('') || '<p>The token expired or was signed out. Reconnect with the same account.</p>'}</div>
            <div class="acts">${mainAction(a, 'pri big')}${moreActions(a)}</div><p class="vault">Token kept in <code>${esc(tailPath(a.vault, 1))}</code><button class="btn icon" data-act="path" aria-label="Copy path">${icon('copy')}</button></p></div>` : ''}</section>`;
      }).join('')}</div>`;
  }

  function projects() {
    const p = project(st.project), cs = convsOf(p.id);
    const list = CAD.projects.map((x) => `<button class="pj ${x.id === p.id ? 'sel' : ''} ${x.missing ? 'missing' : ''}" data-project="${x.id}" data-in="left"><b>${esc(x.name)}</b><span>${x.missing ? 'Folder missing' : x.running ? `${x.running} running` : x.last}</span>${x.pinned ? icon('star', 'pin') : ''}</button>`).join('');
    const body = p.missing ? `<p class="sub">This folder moved or was deleted.</p><div class="acts">${btn('edit', 'folder', 'Fix the path', 'pri big')}</div>`
      : `<p class="sub">${esc(p.path)}${p.branch ? `, branch ${esc(p.branch)}` : ''}</p><div class="acts">${btn('open', 'plus', 'New conversation', 'pri big')}${p.id === 'sample-app' ? '<button class="btn big" data-go="conversations">Open project</button>' : ''}${btn('vscode', 'vscode', 'VS Code')}${btn('explorer', 'external', 'Explorer')}${btn('edit', 'sliders', 'Edit')}</div>
        <h2>${cs.length} conversation${cs.length === 1 ? '' : 's'}</h2><div class="convs">${cs.map((c) => convRow(c, false)).join('') || '<p class="mut">Start the first one with New conversation.</p>'}</div>`;
    return `<div class="master"><aside><header class="title"><h1>Projects</h1>${btn('add', 'plus', 'Add')}</header>${list}</aside><section class="brief"><h1 class="huge">${esc(p.name)}</h1>${body}</section></div>`;
  }

  function usage() {
    const u = CAD.usage, max = Math.max(...u.daily.map((d) => d.v));
    return `<div class="title"><h1>Tokens</h1><p class="mut">Whole machine, without cache reads</p></div>
      <div class="score">${u.windows.map((w, i) => `<div class="${i ? '' : 'hot'}" data-in="left"><span>${w.label}</span><b class="fig">${w.total}</b><small>${w.sessions} sessions, ${w.responses} responses</small></div>`).join('')}</div>
      <div class="report"><section><h2>Last 14 days</h2><div class="bars">${u.daily.map((d, i) => `<div class="${i === 13 ? 'hot' : ''}" title="${d.d}: ${d.v}M"><b>${d.v || ''}</b><i style="--h:${d.v / max}" data-in="y"></i><span>${i === 13 ? 'Today' : +d.d.slice(0, 2)}</span></div>`).join('')}</div></section>
        <section><h2>By model, 7 days</h2>${u.byModel.map((m) => `<div class="mdl"><span>${m.model.replace('claude-', '')}</span><b class="fig">${m.value}</b>${meter({ percent: m.share }, 'plain')}<em>${m.share}%</em></div>`).join('')}<h2>Today</h2><ul class="parts">${u.todayParts.map((x) => `<li><span>${x.label}</span><b class="fig">${x.value}</b></li>`).join('')}</ul></section></div>
      <div class="report two">${CAD.contributors.periods.map((p) => `<section><h2>What used your limit, ${p.label.toLowerCase()}</h2>${p.tips.map((t) => `<div class="tip"><b class="fig">${t.percent}%</b><p>${esc(t.text)}<small>${esc(t.detail)}</small></p></div>`).join('')}<p class="mut">${p.top.map((g) => `${g.kind}: ${g.items.map(([n, v]) => `${esc(n)} ${v}%`).join(', ')}`).join('<br>')}</p></section>`).join('')}</div>`;
  }

  function shell(tab, aside, head, acts, body) {
    return `<div class="title pt"><h1>sample-app</h1><nav class="tabs" aria-label="Project">${[['conversations', 'Conversations'], ['source', 'Source'], ['harness', 'Harness']].map(([r, l]) => `<button data-go="${r}" ${r === tab ? 'aria-current="page"' : ''}><span>${l}</span></button>`).join('')}</nav><span class="sp"></span>${btn('vscode', 'vscode', 'VS Code')}${btn('open', 'plus', 'New conversation', 'pri')}</div>
      <div class="pbody"><aside class="list" tabindex="0">${aside}</aside><section class="reader" tabindex="0"><header class="rh"><div>${head}</div><div class="acts">${acts}</div></header>${body}</section></div>`;
  }
  function conversations() {
    const c = H.conversation(st.conv);
    const list = `<label class="find">${icon('search')}<input placeholder="Find a conversation" aria-label="Find a conversation"></label>${byDay(convsOf('sample-app')).map((g) => `<h3>${g.day}</h3>${g.items.map((x) => `<button class="row ${x.id === c.id ? 'cur' : ''}" data-conv="${x.id}" data-in="left"><b>${esc(x.title)}</b><span>${x.running ? '<em>Running</em>, ' : ''}${x.at}, ${x.turns} turns${x.branchedFrom ? `, forked at turn ${x.branchedFrom.turn}` : ''}</span>${x.starred ? icon('star', 'pin') : ''}</button>`).join('')}`).join('')}`;
    return shell('conversations', list, `<h2>${esc(c.title)}</h2><p>${c.day} ${c.at}, branch ${c.branch}, ${c.turns} turns${c.running ? ', <em>running</em>' : ''}</p>`,
      `${btn('resume', 'play', 'Resume', 'pri')}${btn('copy', 'fork', 'Fork')}<button class="btn icon" data-act="star" aria-label="Star">${icon('star')}</button><button class="btn icon" data-act="hide" aria-label="Hide">${icon('eye')}</button>`,
      c.id === 'c1' ? `<button class="btn older" data-act="refresh-older">Show ${CAD.olderTurns} earlier turns</button>${Parts.turns()}` : Say.unsampled);
  }
  const source = () => shell('source', Parts.tree(), `<h2>${CAD.openFile.path}</h2><p>${CAD.openFile.size}, read only</p>`, `${btn('vscode', 'vscode', 'Open in VS Code')}${btn('path', 'copy', 'Copy path')}`, Parts.file());
  const harness = () => shell('harness', CAD.harness.map((g) => `<h3>${g.group}</h3>${g.items.map((i) => `<button class="row ${i.name === 'CLAUDE.md' ? 'cur' : ''}" data-in="left"><b>${esc(i.name)}</b><span>${esc(i.meta) || 'no arguments'}</span></button>`).join('')}`).join(''), `<h2>${CAD.harnessPreview.name}</h2><p>Claude Code reads this in every session of the project</p>`, btn('vscode', 'vscode', 'Open in VS Code'), Parts.preview());

  // ---- homepage: a main menu; the slab follows the pointed item and the right side shows what is inside ----
  const items = () => {
    const a = active(), run = CAD.conversations.filter((c) => c.running);
    return [
      { go: 'home', name: 'Claude Management', line: `${a.name} is active`, view: `<h2>${esc(a.name)} is active</h2>${limits(a).slice(0, 2).map((x) => limitRow(a, x)).join('')}<p class="mut">${CAD.accounts.filter((x) => x.state === 'ready').length} more accounts ready to use</p>` },
      { go: 'projects', name: 'Projects', line: `${CAD.projects.length} projects, ${run.length} conversations running`, view: `<h2>${run.length ? 'Running now' : 'Recent'}</h2>${(run.length ? run : CAD.conversations.slice(0, 3)).map((c) => convRow(c)).join('')}` },
      { go: 'usage', name: 'Token usage', line: `${CAD.usage.windows[0].total} today`, view: `<h2>Tokens</h2><div class="score small">${CAD.usage.windows.map((w, i) => `<div class="${i ? '' : 'hot'}"><span>${w.label}</span><b class="fig">${w.total}</b></div>`).join('')}</div>` },
      ...Say.soon.map((u) => ({ name: u.label, line: u.note, soon: true, view: `<h2>${u.label}</h2><p class="sub">${u.note}. Not built yet.</p>` })),
    ];
  };
  const clock = (t = TimeFacts.now()) => `${t.hh}:${t.mm}<i>${t.ss}</i>`;
  const date = (t = TimeFacts.now()) => `${t.weekday} ${t.dom} ${t.monthName} ${t.yearNum}`;
  const timeRow = () => `<ul class="time">${Say.time().map((x) => `<li><span>${x.name}</span><b class="fig">${x.p.toFixed(1)}%</b>${meter({ percent: x.p }, 'plain')}<small>${x.note}</small></li>`).join('')}</ul>`;
  const start = () => `<div class="start"><header><div class="now"><b class="clock">${clock()}</b><span>${date()}</span></div>${Brand.lockup()}<div class="acts"><button class="btn icon" data-theme-toggle aria-label="Light or dark">${icon('sun')}</button><button class="btn icon" data-go="lock" aria-label="Lock">${icon('lock')}</button></div></header>
      <div class="mainmenu"><nav aria-label="Apps"><i class="slab"></i>${items().map((x, i) => `<button class="mi ${x.soon ? 'soon' : ''}" data-i="${i}" ${x.go ? `data-go="${x.go}"` : 'aria-disabled="true"'}><b>${x.name}</b><span>${x.soon ? 'Soon' : x.line}</span></button>`).join('')}</nav><section class="view" aria-live="polite"></section></div>${timeRow()}</div>`;
  const lock = () => `<div class="lock"><div class="bigclock"><b class="clock">${clock()}</b><span>${date()}, ${TimeFacts.now().period.label.toLowerCase()}</span></div><div class="gate">${Brand.lockup()}<button class="btn pri big" data-unlock>${icon('fingerprint')}Unlock with Windows Hello</button></div>${timeRow()}</div>`;

  window.Menu = { st, home, accounts, projects, usage, conversations, source, harness, start, lock, items, clock, meter };
})();
