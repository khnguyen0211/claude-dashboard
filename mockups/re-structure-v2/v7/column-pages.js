// v7: list(route) = middle column, detail(route) = right column. Exposes window.Cols.
(function () {
  const { esc, active, project, convsOf, byDay, tailPath } = H;
  const { btn, limits, mainAction, moreActions } = Say;
  const { st, meter, limit, run, meta, stateWord, recent } = Quiet;

  /** One row of a list: name left, one fact right, one quiet line below. `on` rows get the gliding marker. */
  const item = (attrs, on, name, right, sub, extra = '') => `<button class="it ${on ? 'on' : ''}" ${attrs} data-in><b>${name}</b><span>${right}</span><small>${sub}</small>${extra}</button>`;
  const accItem = (a, on, attr) => item(`${attr}="${a.id}"`, on, esc(a.name), a.session || a.week ? `${a.week.percent}%` : '', a.state === 'disconnected' ? 'Signed out' : `${stateWord(a)}, session ${a.session ? `${a.session.percent}%` : 'not started'}, week ${a.week.percent}%`).replace('<span>', '<span hidden>');
  const convItem = (c, withProject, on) => item(`data-conv="${c.id}"`, on, esc(c.title), '', `${run(c)}${meta(c, withProject)}`).replace('<span></span>', '');

  const LIST = {
    home() {
      const r = recent();
      return `<h2>Switch to</h2>${CAD.accounts.filter((a) => a.state !== 'active').map((a) => accItem(a, false, 'data-pick')).join('')}<h2>${r.title}</h2>${r.list.map((c) => convItem(c, true)).join('')}`;
    },
    accounts: () => `<h2>Accounts</h2>${CAD.accounts.map((a) => accItem(a, a.id === st.account, 'data-pick')).join('')}<div class="foot">${btn('connect', 'plus', 'Connect an account')}</div>`,
    projects: () => `<h2>Projects</h2>${CAD.projects.map((p) => item(`data-project="${p.id}"`, p.id === st.project, esc(p.name), p.pinned ? 'Pinned' : '', p.missing ? 'Folder missing' : `${p.running ? `<i class="live"></i>${p.running} running, ` : ''}${p.last}`)).join('')}<div class="foot">${btn('add', 'plus', 'Add a project')}</div>`,
    usage: () => `<h2>Tokens</h2>${CAD.usage.windows.map((w) => `<div class="tot" data-in><small>${w.label}</small><b class="fig">${w.total}</b><small>${w.sessions} sessions, ${w.responses} responses</small></div>`).join('')}<h2>Today</h2><dl class="pairs">${CAD.usage.todayParts.map((p) => `<dt data-in>${p.label}</dt><dd class="fig" data-in>${p.value}</dd>`).join('')}</dl>`,
    conversations: () => `${back()}<label class="field">${icon('search')}<input placeholder="Find" aria-label="Find a conversation"></label>${byDay(convsOf('sample-app')).map((g) => `<h2>${g.day}</h2>${g.items.map((c) => convItem(c, false, c.id === st.conv)).join('')}`).join('')}<div class="foot">${btn('open', 'plus', 'New conversation')}</div>`,
    source: () => `${back()}${Parts.tree()}`,
    harness: () => `${back()}${CAD.harness.map((g) => `<h2>${g.group}</h2>${g.items.map((i) => item('', i.name === 'CLAUDE.md', esc(i.name), '', esc(i.meta) || 'no arguments').replace('<span></span>', '')).join('')}`).join('')}`,
    start: () => `<h2>Workspace</h2>${[['home', 'Claude Management', `${active().name} is in use`], ['projects', 'Projects', `${CAD.projects.length} projects, ${CAD.conversations.filter((c) => c.running).length} conversations running`], ['usage', 'Token usage', `${CAD.usage.windows[0].total} today`]].map(([go, n, s]) => item(`data-go="${go}"`, false, n, '', s, icon('arrowRight', 'go')).replace('class="it', 'class="it app').replace('<span></span>', '')).join('')}<h2>Later</h2>${Say.soon.map((u) => `<div class="it soon" data-in><b>${u.label}</b><small>${u.note}</small></div>`).join('')}`,
  };
  const back = () => `<button class="back" data-go="projects">${icon('arrowLeft')}Projects</button><h1 class="pj">sample-app</h1>`;

  const account = (a) => `<header class="hd" data-in><p>${a.state === 'active' ? 'In use on this machine' : a.state === 'ready' ? 'Ready to use' : 'Signed out'}</p><h1>${esc(a.name)}</h1><p>${esc(a.email)}, ${a.plan}</p></header>`;
  const lims = (a) => `<div class="lims">${limits(a).map((x) => limit(a, x).replace('class="lim', 'data-in class="lim')).join('')}</div>`;

  const DETAIL = {
    home() {
      const a = active();
      return `${account(a)}${lims(a)}<div class="acts" data-in>${btn('open', '', 'Open Claude', 'pri big')}${btn('resume', '', 'Resume a session', 'big')}</div><label class="field fold" data-in><span>Terminal opens in</span><input placeholder="home" aria-label="Folder the terminal opens in"></label>`;
    },
    accounts() {
      const a = H.account(st.account);
      return `${account(a)}${lims(a) === '<div class="lims"></div>' ? '<p class="lims mut">The token expired or was signed out. Reconnect with the same account to see its limits.</p>' : lims(a)}<div class="acts" data-in>${mainAction(a, 'pri big').replace(/<svg.*?<\/svg>/, '')}${moreActions(a).replace(/<svg.*?<\/svg>/g, '')}</div><dl class="facts" data-in><dt>Token vault</dt><dd><code>${esc(tailPath(a.vault, 1))}</code><button class="btn icon" data-act="path" aria-label="Copy path">${icon('copy')}</button></dd></dl>`;
    },
    projects() {
      const p = project(st.project), cs = convsOf(p.id);
      if (p.missing) return `<header class="hd" data-in><p>Folder missing</p><h1>${esc(p.name)}</h1><p>${esc(p.path)}</p></header><p class="lims mut">This folder moved or was deleted.</p><div class="acts">${btn('edit', '', 'Fix the path', 'pri big')}</div>`;
      return `<header class="hd" data-in><p>${p.running ? `${p.running} running` : `Last used ${p.last}`}</p><h1>${esc(p.name)}</h1><p>${esc(p.path)}${p.branch ? `, ${esc(p.branch)}` : ''}</p></header><div class="acts mid" data-in>${btn('open', '', 'New conversation', 'pri big')}${p.id === 'sample-app' ? '<button class="btn big" data-go="conversations">Open project</button>' : ''}${btn('vscode', '', 'VS Code', 'big')}${btn('explorer', '', 'Explorer', 'big')}${btn('edit', '', 'Edit', 'big')}</div>${cs.length ? cs.map((c) => convItem(c).replace('class="it', 'class="it wide')).join('') : '<p class="mut">No conversation yet.</p>'}`;
    },
    usage() {
      const u = CAD.usage, max = Math.max(...u.daily.map((d) => d.v));
      return `<h2 data-in>Last 14 days, in millions</h2><div class="chart">${u.daily.map((d, i) => `<div class="${i === 13 ? 'hot' : ''}" title="${d.d}: ${d.v}M"><span>${d.v || ''}</span><i style="--h:${(d.v / max).toFixed(4)}" data-in="y"></i><small>${i === 13 ? 'Today' : +d.d.slice(0, 2)}</small></div>`).join('')}</div>
        <div class="tri"><section><h2>By model, 7 days</h2>${u.byModel.map((m) => `<div class="lim" data-in><span class="n">${m.model.replace('claude-', '')}</span><b class="fig">${m.value}</b>${meter({ percent: m.share }, true)}<p>${m.share}%</p></div>`).join('')}</section>
        ${CAD.contributors.periods.map((p) => `<section><h2>What used your limit, ${p.label.toLowerCase()}</h2>${p.tips.map((t) => `<div class="tip" data-in><b class="fig">${t.percent}%</b><p>${esc(t.text)}<small>${esc(t.detail)}</small></p></div>`).join('')}<p class="mut sm" data-in>${p.top.map((g) => `${g.kind}: ${g.items.map(([n, v]) => `${esc(n)} ${v}%`).join(', ')}`).join('<br>')}</p></section>`).join('')}</div>`;
    },
    conversations() {
      const c = H.conversation(st.conv);
      return `${Quiet.tabs('conversations')}<header class="hd r" data-in><h1>${esc(c.title)}</h1><p>${c.day} ${c.at}, ${c.branch}, ${c.turns} turns${c.running ? ', running' : ''}</p><div class="acts">${btn('resume', '', 'Resume', 'pri')}${btn('copy', '', 'Fork')}${btn('star', '', 'Star')}${btn('hide', '', 'Hide')}</div></header>${c.id === 'c1' ? `<button class="btn quiet older" data-act="refresh-older">Show ${CAD.olderTurns} earlier turns</button>${Parts.turns()}` : Say.unsampled}`;
    },
    source: () => `${Quiet.tabs('source')}<header class="hd r" data-in><h1>${CAD.openFile.path}</h1><p>${CAD.openFile.size}, read only</p><div class="acts">${btn('vscode', '', 'Open in VS Code', 'pri')}${btn('path', '', 'Copy path')}</div></header>${Parts.file()}`,
    harness: () => `${Quiet.tabs('harness')}<header class="hd r" data-in><h1>${CAD.harnessPreview.name}</h1><p>Claude Code reads this in every session of the project</p><div class="acts">${btn('vscode', '', 'Open in VS Code', 'pri')}</div></header>${Parts.preview()}`,
    start: () => `<div class="when"><b class="big" data-clock>${Quiet.clock()}</b><p>${Quiet.date()}</p></div>${timeRows()}`,
  };
  const timeRows = () => `<ul class="time">${Say.time().map((x) => `<li data-in><span>${x.name}</span>${meter({ percent: x.p }, true)}<b class="fig">${x.p.toFixed(1)}%</b><small>${x.note}</small></li>`).join('')}</ul>`;
  const lock = () => `<div class="lock"><div class="when"><b class="big" data-clock>${Quiet.clock()}</b><p>${Quiet.date()}</p></div><button class="btn pri big" data-unlock>Unlock with Windows Hello</button>${timeRows()}</div>`;

  /** The switch takes the detail column: from → to, what closes, the five steps, one button. */
  function swap() {
    const { from, to, others } = Quiet.pair();
    return `<div class="swap" role="dialog" aria-label="Switch account"><header class="hd"><p>Switch this machine</p><h1><span class="a">${esc(from.name)}</span><i class="ln"></i><span class="b">${esc(to.name)}</span></h1><p>${esc(to.email)}, session ${to.session ? `${to.session.percent}% used` : 'not started'}, week ${to.week.percent}% used</p>${Quiet.otherPicks(others)}</header>
      <h2>${CAD.running.length} Claude Code processes will close</h2><ul class="procs">${Parts.processes()}</ul><p class="mut">Conversations stay on disk. Resume them after the switch.</p><ol class="steps">${Parts.switchSteps(from, to).map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      <div class="acts"><button class="btn pri big" id="do-switch">Close them and switch</button><button class="btn big" data-close>Cancel</button></div></div>`;
  }
  window.Cols = { list: (r) => LIST[r](), detail: (r) => DETAIL[r](), swap, lock };
})();
