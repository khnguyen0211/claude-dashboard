// v9: what every plane shows on every page. Slate.PAGES[route] = [[plane, tone 1–4, grid area, html()], …]; planes a–c persist.
(function () {
  const { esc, active, project, convsOf, byDay, tailPath, level } = H;
  const { btn, pct, resets, limits, mainAction, moreActions } = Say;
  const { st, meter, run, meta, stateWord } = Quiet;
  const plain = (h) => h.replace(/<svg.*?<\/svg>/g, '');

  /** A limit as a level: the tone rises to the used share, the figure stands on its edge. */
  const levelBox = (a, x) => `<div class="lv ${x.l ? level(x.l.percent) : 'none'} ${x.l && x.l.percent < 26 ? 'low-lv' : ''}" style="--p:${x.l ? x.l.percent : 0}"><i class="fill"></i><div class="cap">${pct(x.l, a.id + 'v' + x.id)}</div><div class="ft"><b>${x.name}</b><small>${x.l ? resets(x.l) : 'No window yet'}</small></div></div>`;
  const cv = (c, p, on) => `<button class="li ${on ? 'on' : ''}" data-conv="${c.id}" data-in><b>${esc(c.title)}</b><small>${run(c)}${meta(c, p)}</small></button>`;

  const inUse = () => {
    const a = active();
    return `<p class="k" data-in>In use on this machine</p><h1 data-in>${esc(a.name)}</h1><p class="sub" data-in>${esc(a.email)}, ${a.plan}</p>
      <div class="levels">${limits(a).map((x) => levelBox(a, x)).join('')}</div><div class="acts" data-in>${plain(btn('open', '', 'Open Claude', 'pri big') + btn('resume', '', 'Resume a session', 'big'))}</div>`;
  };
  const others = () => `<h2 data-in>Other accounts</h2>${CAD.accounts.filter((a) => a.state !== 'active').map((a) => `<div class="ac" data-in><button data-pick="${a.id}"><b>${esc(a.name)}</b><small>${a.state === 'disconnected' ? 'Signed out' : a.plan}</small></button>${a.state === 'disconnected' ? '<span></span><span></span>' : [['Session', a.session, 's'], ['Week', a.week, 'w']].map(([n, l, k]) => `<span class="q"><small>${n}</small>${pct(l, a.id + 'o' + k)}${meter(l)}</span>`).join('')}${a.state === 'ready' ? `<button class="btn" data-switch="${a.id}">Use</button>` : plain(btn('reconnect', '', 'Reconnect'))}</div>`).join('')}`;
  const recent = () => { const r = Quiet.recent(); return `<h2 data-in>${r.title}</h2>${r.list.map((c) => cv(c, true)).join('')}`; };

  /** Accounts: five standing planes. Each half is one limit, filled from the ground. */
  const standing = () => `<div class="five" role="listbox" aria-label="Accounts">${CAD.accounts.map((a) => `<button class="col ${a.id === st.account ? 'on' : ''} ${a.state}" role="option" aria-selected="${a.id === st.account}" data-pick="${a.id}"><span class="who"><b>${esc(a.name)}</b><small>${stateWord(a)}</small></span>${a.state === 'disconnected' ? '<span class="gone"><small>Log in again to see its limits</small></span>' : `<span class="pair">${levelBox(a, { id: 'as', name: 'Session', l: a.session })}${levelBox(a, { id: 'aw', name: 'Week', l: a.week })}</span>`}</button>`).join('')}</div>`;
  const detail = () => {
    const a = H.account(st.account);
    return `<div class="dt"><div data-in><h1>${esc(a.name)}</h1><p class="sub">${esc(a.email)}, ${a.plan}</p></div><dl data-in>${a.extra.map((l) => `<dt>${l.label.replace(' · ', ', ')}</dt><dd>${pct(l, a.id + 'dx')} used</dd>`).join('')}<dt>Token vault</dt><dd><code>${esc(tailPath(a.vault, 1))}</code></dd></dl><div class="acts" data-in>${plain(mainAction(a, 'pri big') + moreActions(a) + btn('path', '', 'Copy path') + btn('connect', '', 'Connect another'))}</div></div>`;
  };

  const plist = () => `<header class="hh"><h2>Projects</h2>${plain(btn('add', '', 'Add a project'))}</header>${CAD.projects.map((p) => `<button class="li ${p.id === st.project ? 'on' : ''}" data-project="${p.id}" data-in><b>${esc(p.name)}</b><small>${p.missing ? 'Folder missing' : `${p.running ? `<i class="live"></i>${p.running} running, ` : ''}${p.last}`}</small></button>`).join('')}`;
  const pone = () => {
    const p = project(st.project), cs = convsOf(p.id);
    return `<h1 data-in>${esc(p.name)}</h1><p class="sub" data-in>${esc(p.path)}${p.branch ? `, ${esc(p.branch)}` : ''}</p>${p.missing ? `<p class="gap">This folder moved or was deleted.</p><div class="acts">${plain(btn('edit', '', 'Fix the path', 'pri big'))}</div>` : `<div class="acts gap" data-in>${plain(btn('open', '', 'New conversation', 'pri big'))}${p.id === 'sample-app' ? '<button class="btn big" data-go="conversations">Open project</button>' : ''}${plain(btn('vscode', '', 'VS Code', 'big') + btn('explorer', '', 'Explorer', 'big') + btn('edit', '', 'Edit', 'big'))}</div>${cs.map((c) => cv(c)).join('') || '<p class="mut">No conversation yet.</p>'}`}`;
  };

  const u = CAD.usage, max = Math.max(...u.daily.map((x) => x.v));
  const chart = () => `<header class="hh"><h2>Tokens</h2><small>Whole machine, without cache reads</small></header><div class="sums">${u.windows.map((w) => `<div data-in><small>${w.label}</small><b class="fig">${w.total}</b><small>${w.sessions} sessions, ${w.responses} responses</small></div>`).join('')}</div><div class="chart">${u.daily.map((x, i) => `<div class="${i === 13 ? 'hot' : ''}" title="${x.d}: ${x.v}M"><span>${x.v || ''}</span><i style="--h:${(x.v / max).toFixed(4)}" data-in="y"></i><small>${i === 13 ? 'Today' : +x.d.slice(0, 2)}</small></div>`).join('')}</div>`;
  const models = () => `<h2 data-in>By model, 7 days</h2>${u.byModel.map((m) => `<p class="ln" data-in><span>${m.model.replace('claude-', '')}</span><small>${m.share}%</small><b>${m.value}</b></p>`).join('')}<h2 class="sp2" data-in>Today</h2>${u.todayParts.map((p) => `<p class="ln" data-in><span>${p.label}</span><b>${p.value}</b></p>`).join('')}`;
  const advice = () => CAD.contributors.periods.map((p) => `<h2 data-in>What used your limit, ${p.label.toLowerCase()}</h2>${p.tips.map((t) => `<p class="ln tip" data-in><b>${t.percent}%</b><span>${esc(t.text)}<small>${esc(t.detail)}</small></span></p>`).join('')}<p class="mut sm" data-in>${p.top.map((g) => `${g.kind}: ${g.items.map(([n, v]) => `${esc(n)} ${v}%`).join(', ')}`).join('<br>')}</p>`).join('');

  const clist = () => `<button class="back" data-go="projects">${icon('arrowLeft')}Projects</button><header class="hh"><h2 class="nm">sample-app</h2>${plain(btn('open', '', 'New'))}</header><label class="field">${icon('search')}<input placeholder="Find a conversation" aria-label="Find a conversation"></label>${byDay(convsOf('sample-app')).map((g) => `<h3>${g.day}</h3>${g.items.map((c) => cv(c, false, c.id === st.conv)).join('')}`).join('')}`;
  const rhead = (tab, h, p, acts) => `${Quiet.tabs(tab)}<header class="rh" data-in><h1>${h}</h1><p class="sub">${p}</p><div class="acts">${plain(acts)}</div></header>`;
  const reader = () => { const c = H.conversation(st.conv); return `<div class="rd">${rhead('conversations', esc(c.title), `${c.day} ${c.at}, ${c.branch}, ${c.turns} turns${c.running ? ', running' : ''}`, btn('resume', '', 'Resume', 'pri') + btn('copy', '', 'Fork') + btn('star', '', 'Star') + btn('hide', '', 'Hide'))}${c.id === 'c1' ? `<button class="btn quiet older" data-act="refresh-older">Show ${CAD.olderTurns} earlier turns</button>${Parts.turns()}` : Say.unsampled}</div>`; };
  const files = () => `<button class="back" data-go="projects">${icon('arrowLeft')}Projects</button><h2 class="nm">sample-app</h2>${Parts.tree()}`;
  const editor = () => `<div class="rd">${rhead('source', CAD.openFile.path, `${CAD.openFile.size}, read only`, btn('vscode', '', 'Open in VS Code', 'pri') + btn('path', '', 'Copy path'))}${Parts.file()}</div>`;
  const loads = () => `<button class="back" data-go="projects">${icon('arrowLeft')}Projects</button><h2 class="nm">sample-app</h2>${CAD.harness.map((g) => `<h3>${g.group}</h3>${g.items.map((i) => `<button class="li ${i.name === 'CLAUDE.md' ? 'on' : ''}"><b>${esc(i.name)}</b><small>${esc(i.meta) || 'no arguments'}</small></button>`).join('')}`).join('')}`;
  const pview = () => `<div class="rd">${rhead('harness', CAD.harnessPreview.name, 'Claude Code reads this in every session of the project', btn('vscode', '', 'Open in VS Code', 'pri'))}${Parts.preview()}</div>`;

  // ---- homepage: the plane itself is the day; the lighter tone has risen to "now" ----
  const day = (gate) => { const t = TimeFacts.now(); return `<div class="day" style="--p:${t.day.pct}"><i class="fill"></i><div class="cap"><small>${t.day.pct.toFixed(1)}% of the day, ${t.day.left} left</small></div></div><div class="when"><b data-clock>${Quiet.clock()}</b><p>${Quiet.date()}</p>${gate ? '<button class="btn pri big" data-unlock>Unlock with Windows Hello</button>' : ''}</div>`; };
  const apps = () => `<h2 data-in>Workspace</h2>${[['home', 'Claude Management', `${active().name} is in use, ${CAD.accounts.filter((a) => a.state === 'ready').length} more accounts ready`], ['projects', 'Projects', `${CAD.projects.length} projects, ${CAD.conversations.filter((c) => c.running).length} conversations running`], ['usage', 'Token usage', `${u.windows[0].total} today`]].map(([go, n, s]) => `<button class="app" data-go="${go}" data-in><b>${n}</b><small>${s}</small></button>`).join('')}<p class="later" data-in>${Say.soon.map((x) => x.label).join(', ')}: later</p>`;
  const times = () => `<ul class="time">${Say.time().filter((x) => x.name !== 'Day').map((x) => `<li data-in><span>${x.name}</span>${meter({ percent: x.p }, true)}<b class="fig">${x.p.toFixed(1)}%</b><small>${x.note}</small></li>`).join('')}</ul>`;

  function sheet() {
    const { from, to, others: o } = Quiet.pair();
    const half = (a, cls, w) => `<section class="hf ${cls}"><p class="k">${w}</p><h1>${esc(a.name)}</h1><p class="sub">${esc(a.email)}</p><p class="sub">Session ${a.session ? `${a.session.percent}% used` : 'not started'}, week ${a.week.percent}% used</p></section>`;
    return `<div class="swap" role="dialog" aria-modal="true" aria-label="Switch account">${half(from, 'from', 'In use now')}${half(to, 'to', 'Next')}<section class="low"><div><h2>${CAD.running.length} Claude Code processes will close</h2><ul class="procs">${Parts.processes()}</ul><p class="mut">Conversations stay on disk. Resume them after the switch.</p></div><div><ol class="steps">${Parts.switchSteps(from, to).map((s) => `<li>${esc(s)}</li>`).join('')}</ol>${Quiet.otherPicks(o)}<div class="acts"><button class="btn pri big" id="do-switch">Close them and switch</button><button class="btn big" data-close>Cancel</button></div></div></section></div>`;
  }

  // [plane, tone, 'row / col / row end / col end' on a 12 × 12 grid, content]
  const PAGES = {
    lock: [['a', 2, '1 / 1 / 13 / 13', () => day(true)]],
    start: [['a', 2, '1 / 1 / 13 / 7', () => day(false)], ['b', 3, '1 / 7 / 9 / 13', apps], ['c', 4, '9 / 7 / 13 / 13', times]],
    home: [['a', 2, '1 / 1 / 13 / 7', inUse], ['b', 3, '1 / 7 / 8 / 13', others], ['c', 4, '8 / 7 / 13 / 13', recent]],
    accounts: [['b', 1, '1 / 1 / 10 / 13', standing], ['a', 4, '10 / 1 / 13 / 13', detail]],
    projects: [['a', 2, '1 / 1 / 13 / 5', plist], ['b', 3, '1 / 5 / 13 / 13', pone]],
    usage: [['a', 2, '1 / 1 / 13 / 8', chart], ['b', 3, '1 / 8 / 13 / 10', models], ['c', 4, '1 / 10 / 13 / 13', advice]],
    conversations: [['a', 3, '1 / 1 / 13 / 5', clist], ['b', 2, '1 / 5 / 13 / 13', reader]],
    source: [['a', 3, '1 / 1 / 13 / 4', files], ['b', 2, '1 / 4 / 13 / 13', editor]],
    harness: [['a', 3, '1 / 1 / 13 / 4', loads], ['b', 2, '1 / 4 / 13 / 13', pview]],
  };
  window.Slate = { PAGES, sheet };
})();
