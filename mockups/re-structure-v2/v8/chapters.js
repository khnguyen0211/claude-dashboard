// v8 text: the four chapters of the main document, the project document, title page, switch sheet. Exposes window.Folio.
(function () {
  const { esc, active, convsOf, byDay, tailPath } = H;
  const { btn, pct, resets, left, limits, mainAction, moreActions } = Say;
  const { st, meter, run, meta, stateWord } = Quiet;
  const plain = (html) => html.replace(/<svg.*?<\/svg>/g, '');
  /** open rows: at most one account and one project at a time */
  const open = { account: null, project: 'sample-app' };

  const fig = (a, x) => `<div class="lim" data-in><p class="n">${x.name}${x.span ? `, ${x.span}` : ''}</p>${pct(x.l, a.id + x.id)}${meter(x.l)}<p class="s">${resets(x.l)}${left(x.l) ? `<br>${left(x.l)}` : ''}</p></div>`;
  const convLine = (c) => `<button class="cv" data-conv="${c.id}"><span>${run(c)}${esc(c.title)}</span><small>${meta(c)}</small></button>`;

  function now() {
    const a = active(), r = Quiet.recent();
    return `<section class="ch" id="ch-home"><p class="eyebrow" data-in>In use on this machine</p><h1 data-in>${esc(a.name)}</h1><p class="lead" data-in>${esc(a.email)}, ${a.plan}</p>
      <div class="figs">${limits(a).map((x) => fig(a, x)).join('')}</div>
      <div class="acts" data-in>${plain(btn('open', '', 'Open Claude', 'pri big') + btn('resume', '', 'Resume a session', 'big'))}<label class="field"><span>Opens in</span><input placeholder="home" aria-label="Folder the terminal opens in"></label></div>
      <h3 data-in>${r.title}</h3>${r.list.map((c) => `<div data-in>${convLine(c).replace('<small>', `<small>${c.project}, `)}</div>`).join('')}</section>`;
  }

  function accounts() {
    return `<section class="ch" id="ch-accounts"><header class="ct" data-in><h2>Accounts</h2>${plain(btn('connect', '', 'Connect an account'))}</header>
      <div class="th"><span>Account</span><span>Session, 5 hours</span><span>Week, 7 days</span><span></span></div>${CAD.accounts.map((a) => {
        const on = open.account === a.id;
        const cell = (l, k) => `<span class="c">${pct(l, a.id + k)}${meter(l)}<small>${l ? resets(l) : 'No window yet'}</small></span>`;
        return `<article class="row ${on ? 'on' : ''} ${a.state}" data-in><div class="top"><button class="nm" data-pick="${a.id}" aria-expanded="${on}"><b>${esc(a.name)}</b><small>${stateWord(a)}</small></button>${a.state === 'disconnected' ? '<span class="c wide"><small>The token expired or was signed out</small></span>' : cell(a.session, 'cs') + cell(a.week, 'cw')}<span class="do">${a.state === 'active' ? '<small>In use</small>' : a.state === 'ready' ? `<button class="btn" data-switch="${a.id}">Use</button>` : plain(btn('reconnect', '', 'Reconnect'))}</span></div>
          <div class="fold"><div><div class="inner"><p>${esc(a.email)}, ${a.plan}</p>${a.extra.map((l) => `<p>${l.label.replace(' · ', ', ')}: ${pct(l, a.id + 'cx')} used, ${resets(l).toLowerCase().replace('resets', 'resets')}</p>`).join('')}<p>Token vault <code>${esc(tailPath(a.vault, 1))}</code></p><div class="acts">${plain(mainAction(a) + moreActions(a))}${plain(btn('path', '', 'Copy path'))}</div></div></div></div></article>`;
      }).join('')}</section>`;
  }

  function projects() {
    return `<section class="ch" id="ch-projects"><header class="ct" data-in><h2>Projects</h2>${plain(btn('add', '', 'Add a project'))}</header>${CAD.projects.map((p) => {
      const on = open.project === p.id, cs = convsOf(p.id);
      return `<article class="row pr ${on ? 'on' : ''}" data-in><div class="top"><button class="nm" data-project="${p.id}" aria-expanded="${on}"><b>${esc(p.name)}</b><small>${p.missing ? 'Folder missing' : `${p.running ? `<i class="live"></i>${p.running} running, ` : ''}${p.last}`}</small></button><span class="path">${esc(tailPath(p.path, 2))}${p.branch ? `, ${esc(p.branch)}` : ''}</span><span class="do">${p.missing ? plain(btn('edit', '', 'Fix the path')) : plain(btn('open', '', 'New conversation'))}</span></div>
        <div class="fold"><div><div class="inner">${p.missing ? '<p>This folder moved or was deleted.</p>' : `${cs.slice(0, 5).map(convLine).join('') || '<p>No conversation yet.</p>'}<div class="acts">${p.id === 'sample-app' ? `<button class="btn" data-go="conversations">Open project, ${cs.length} conversations</button>` : ''}${plain(btn('vscode', '', 'VS Code') + btn('explorer', '', 'Explorer') + btn('edit', '', 'Edit'))}</div>`}</div></div></div></article>`;
    }).join('')}</section>`;
  }

  function usage() {
    const u = CAD.usage, max = Math.max(...u.daily.map((d) => d.v));
    return `<section class="ch" id="ch-usage"><header class="ct" data-in><h2>Usage</h2><small>Tokens on the whole machine, without cache reads</small></header>
      <div class="figs">${u.windows.map((w) => `<div class="lim" data-in><p class="n">${w.label}</p><b class="fig">${w.total}</b><p class="s">${w.sessions} sessions<br>${w.responses} responses</p></div>`).join('')}</div>
      <figure class="chart">${u.daily.map((d, i) => `<div class="${i === 13 ? 'hot' : ''}" title="${d.d}: ${d.v}M"><span>${d.v || ''}</span><i style="--h:${(d.v / max).toFixed(4)}" data-in="y"></i><small>${i === 13 ? 'Today' : +d.d.slice(0, 2)}</small></div>`).join('')}<figcaption>Millions of tokens a day, last 14 days</figcaption></figure>
      <div class="two"><section><h3>By model, 7 days</h3>${u.byModel.map((m) => `<p class="ln" data-in><span>${m.model.replace('claude-', '')}</span><small>${m.share}%</small><b class="fig">${m.value}</b></p>`).join('')}</section><section><h3>Today</h3>${u.todayParts.map((p) => `<p class="ln" data-in><span>${p.label}</span><b class="fig">${p.value}</b></p>`).join('')}</section>
      ${CAD.contributors.periods.map((p) => `<section><h3>What used your limit, ${p.label.toLowerCase()}</h3>${p.tips.map((t) => `<p class="ln tip" data-in><b class="fig">${t.percent}%</b><span>${esc(t.text)}<small>${esc(t.detail)}</small></span></p>`).join('')}<p class="s">${p.top.map((g) => `${g.kind}: ${g.items.map(([n, v]) => `${esc(n)} ${v}%`).join(', ')}`).join('<br>')}</p></section>`).join('')}</div></section>`;
  }
  const main = () => now() + accounts() + projects() + usage();

  // ---- project document ----
  const list = () => byDay(convsOf('sample-app')).map((g) => `<h3>${g.day}</h3>${g.items.map((c) => `<button class="tl ${c.id === st.conv ? 'on' : ''}" data-conv="${c.id}">${esc(c.title)}<small>${run(c)}${c.at}, ${c.turns} turns</small></button>`).join('')}`).join('');
  const head = (h, p, acts, tab) => `${Quiet.tabs(tab)}<header class="rh" data-in><h1>${h}</h1><p class="lead">${p}</p><div class="acts">${plain(acts)}</div></header>`;
  function conversations() {
    const c = H.conversation(st.conv);
    return `<section class="ch rd">${head(esc(c.title), `${c.day} ${c.at}, branch ${c.branch}, ${c.turns} turns${c.running ? ', running' : ''}`, btn('resume', '', 'Resume', 'pri') + btn('copy', '', 'Fork') + btn('star', '', 'Star') + btn('hide', '', 'Hide'), 'conversations')}${c.id === 'c1' ? `<button class="btn quiet older" data-act="refresh-older">Show ${CAD.olderTurns} earlier turns</button>${Parts.turns()}` : Say.unsampled}</section>`;
  }
  const source = () => `<section class="ch rd">${head(CAD.openFile.path, `${CAD.openFile.size}, read only`, btn('vscode', '', 'Open in VS Code', 'pri') + btn('path', '', 'Copy path'), 'source')}${Parts.file()}</section>`;
  const harness = () => `<section class="ch rd">${head(CAD.harnessPreview.name, 'Claude Code reads this in every session of the project', btn('vscode', '', 'Open in VS Code', 'pri'), 'harness')}${Parts.preview()}</section>`;
  const TOC = {
    main: () => [['home', 'Now'], ['accounts', 'Accounts'], ['projects', 'Projects'], ['usage', 'Usage']].map(([r, l]) => `<button class="tc" data-go="${r}" data-ch="${r}">${l}</button>`).join(''),
    conversations: () => `${back}<h2>sample-app</h2>${plain(btn('open', '', 'New conversation'))}${list()}`,
    source: () => `${back}<h2>sample-app</h2>${Parts.tree()}`,
    harness: () => `${back}<h2>sample-app</h2>${CAD.harness.map((g) => `<h3>${g.group}</h3>${g.items.map((i) => `<button class="tl ${i.name === 'CLAUDE.md' ? 'on' : ''}">${esc(i.name)}<small>${esc(i.meta) || 'no arguments'}</small></button>`).join('')}`).join('')}`,
  };
  const back = `<button class="tc back" data-go="projects">${icon('arrowLeft')}All projects</button>`;

  // ---- title page ----
  const times = () => `<ul class="time">${Say.time().map((x) => `<li data-in><span>${x.name}</span><b class="fig">${x.p.toFixed(1)}%</b>${meter({ percent: x.p }, true)}<small>${x.note}</small></li>`).join('')}</ul>`;
  const when = () => `<div class="when"><b data-clock data-in>${Quiet.clock()}</b><p data-in>${Quiet.date()}</p></div>`;
  function start() {
    const rows = [['home', 'Claude Management', `${active().name} is in use, ${CAD.accounts.filter((a) => a.state === 'ready').length} more accounts ready`], ['projects', 'Projects', `${CAD.projects.length} projects, ${CAD.conversations.filter((c) => c.running).length} conversations running`], ['usage', 'Token usage', `${CAD.usage.windows[0].total} today`]];
    return `<section class="title">${when()}<nav class="index" aria-label="Apps">${rows.map(([go, n, s]) => `<button data-go="${go}" data-in><b>${n}</b><i></i><small>${s}</small></button>`).join('')}${Say.soon.map((u) => `<div data-in><b>${u.label}</b><i></i><small>Soon</small></div>`).join('')}</nav>${times()}</section>`;
  }
  const lock = () => `<section class="title locked">${when()}<div data-in><button class="btn pri big" data-unlock>Unlock with Windows Hello</button></div>${times()}</section>`;

  function sheet() {
    const { from, to, others } = Quiet.pair();
    const s = (a, w) => `<div><small>${w}</small><h2>${esc(a.name)}</h2><p>${a.session ? `${a.session.percent}% of the session used` : 'Session not started'}<br>${a.week.percent}% of the week used</p></div>`;
    return `<div class="veil" data-close></div><section class="sheet" role="dialog" aria-modal="true" aria-label="Switch account"><h1>Change the account in use</h1><div class="pair">${s(from, 'From')}<svg viewBox="0 0 120 20" aria-hidden="true"><path pathLength="1" d="M0 10H112M104 3l9 7-9 7"/></svg>${s(to, 'To')}</div>${Quiet.otherPicks(others)}
      <div class="cols"><div><h3>${CAD.running.length} Claude Code processes will close</h3><ul class="procs">${Parts.processes()}</ul><p class="s">Conversations stay on disk. Resume them after the switch.</p></div><ol class="steps">${Parts.switchSteps(from, to).map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>
      <div class="acts end"><button class="btn big" data-close>Cancel</button><button class="btn pri big" id="do-switch">Close them and switch</button></div></section>`;
  }
  window.Folio = { open, main, conversations, source, harness, TOC, start, lock, sheet };
})();
