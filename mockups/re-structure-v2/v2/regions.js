// What stands in each place of the plane. Accounts = two-sided bars around the name (session left, week right);
// projects = conversations hanging from each project's wire; usage = days flowing into models; a conversation = a wire
// of turns you can branch from. Exposes window.Regions[key]().
(function () {
  const { esc, level, convsOf, byDay, tailPath } = H;
  const { DAY, HOUR } = CAD.time;
  const sel = { account: 'personal', conv: 'c1' };
  const btn = (act, ic, label, cls = '') => `<button class="btn ${cls}" data-act="${act}">${ic ? icon(ic) : ''}${label}</button>`;
  const now = () => TimeFacts.now().date.getTime();
  const gone = (l, len) => Math.min(1, Math.max(0, (now() - l.start) / len));
  const pct = (l, k) => `<b class="fig ${level(l.percent)}"><span data-count="${l.percent}" data-key="${k}">${l.percent}</span>%</b>`;

  function wing(a, key, len, side) {
    const l = a[key];
    if (!l) return `<div class="wing ${side} empty"><div class="info"><span>${key === 'session' ? 'No window yet' : '—'}</span></div><div class="beam"></div></div>`;
    return `<div class="wing ${side}"><div class="info">${pct(l, a.id + key)}<span>resets ${l.resets.replace(' · ', ' ')}</span><small>${l.left} left</small></div>
      <div class="beam" title="${l.progress} gone, ${l.percent}% used"><i class="${level(l.percent)}" style="--p:${l.percent / 100}" data-in="${side === 'l' ? 'xr' : 'x'}"></i><u style="--g:${gone(l, len)}"></u></div></div>`;
  }
  function accounts() {
    const rows = CAD.accounts.map((a) => {
      const on = a.id === sel.account, dead = a.state === 'disconnected';
      const act = a.state === 'active' ? btn('open', 'terminal', 'Open Claude') : dead ? btn('reconnect', 'key', 'Reconnect', 'pri') : `<button class="btn ${on ? 'pri' : ''}" data-switch="${a.id}">${icon('swap')}Use this account</button>`;
      return `<li class="${a.state} ${on ? 'sel' : ''}"><div class="rw">${dead ? '<div class="wing l empty"><div class="info"><span>Token expired or signed out</span></div><div class="beam"></div></div>' : wing(a, 'session', 5 * HOUR, 'l')}
          <button class="who" data-pick="${a.id}" aria-expanded="${on}"><b>${esc(a.name)}</b><span>${esc(a.email)}</span><em>${a.plan} · ${CAD.stateLabel[a.state]}</em></button>
          ${dead ? '<div class="wing r empty"><div class="info"></div><div class="beam"></div></div>' : wing(a, 'week', 7 * DAY, 'r')}<div class="do">${act}</div></div>
        ${on ? detail(a) : ''}</li>`;
    }).join('');
    return `<div class="page accs-page"><div class="axis"><span>Session, 5 hours</span><b>Account</b><span>Week, 7 days</span><div class="do">${btn('connect', 'plus', 'Connect')}</div></div>
      <ul class="wings">${rows}</ul><p class="key"><i class="k-used"></i>used <u></u>time gone in the window</p></div>`;
  }
  function detail(a) {
    const extra = a.extra.map((l) => `<span class="x"><em>${l.label}</em>${pct(l, a.id + l.label)}<small>resets ${l.resets}</small></span>`).join('');
    return `<div class="detail" data-in>${extra}<span class="x"><em>Token vault</em><code>${esc(tailPath(a.vault, 1))}</code></span><div class="acts">${a.state === 'ready' && !a.session ? btn('start', 'bolt', 'Start session') : ''}${a.state === 'active' ? btn('resume', 'play', 'Resume a session') : ''}${btn('path', 'copy', 'Copy path')}${a.state === 'disconnected' ? '' : btn('logout', 'logout', 'Sign out')}${btn('remove', 'x', 'Remove', 'bad')}</div></div>`;
  }

  function projects() {
    const cols = CAD.projects.map((p) => {
      const cs = convsOf(p.id);
      return `<section class="hang ${p.missing ? 'missing' : ''} ${p.running ? 'run' : ''}" data-in><header><button data-go="${p.missing ? 'projects' : 'conversations'}"><b>${esc(p.name)}</b></button><button class="btn icon" data-act="edit" aria-label="Edit ${esc(p.name)}">${icon('more')}</button>
          <span title="${esc(p.path)}">${esc(tailPath(p.path, 1))}</span><span>${p.branch ? icon('branch') + esc(p.branch) : 'no git'} · ${p.last}</span></header>
        ${p.missing ? `<div class="note"><p>This folder moved or was deleted.</p>${btn('edit', 'folder', 'Fix the path', 'pri')}</div>` : `${btn('open', 'plus', 'New conversation')}
        <ol>${cs.map((c) => `<li class="${c.running ? 'run' : ''} ${c.branchedFrom ? 'forked' : ''}"><button data-conv="${c.id}"><b>${esc(c.title)}</b><span>${c.day === 'Today' ? c.at : c.day} · ${c.turns} turns${c.running ? ' · <em>running</em>' : ''}</span></button></li>`).join('') || '<li class="none"><span>No conversation yet</span></li>'}</ol>`}</section>`;
    }).join('');
    return `<div class="page prj-page"><div class="head"><h1>Projects</h1>${btn('add', 'plus', 'Add a project', 'pri')}</div><div class="bus">${cols}</div></div>`;
  }

  /** 7 days → 18.6M → 3 models: plain sums of the same tokens, so both sides have the same height. */
  function flow() {
    const days = CAD.usage.daily.slice(-7), W = 1000, H0 = 300, total = days.reduce((s, d) => s + d.v, 0), pad = 9;
    const unit = (H0 - pad * (days.length - 1)) / total;
    const mid = { y: (H0 - total * unit) / 2 };
    let y = 0, my = mid.y;
    const left = days.map((d, i) => {
      const h = Math.max(1.5, d.v * unit), y0 = y, m0 = my;
      y += h + pad; my += d.v * unit;
      const p = `M150 ${y0}C300 ${y0} 300 ${m0} 450 ${m0}V${m0 + d.v * unit}C300 ${m0 + d.v * unit} 300 ${y0 + h} 150 ${y0 + h}Z`;
      return { p, y: y0 + h / 2, label: d.d.slice(0, 2), v: d.v, today: i === 6 };
    });
    const models = CAD.usage.byModel, mp = 26, mu = (H0 - mp * 2) / 100;
    let ry = 0, my2 = mid.y;
    const right = models.map((m, i) => {
      const h = m.share * mu, mh = (m.share / 100) * total * unit, y0 = ry, m0 = my2;
      ry += h + mp; my2 += mh;
      return { p: `M550 ${m0}C700 ${m0} 700 ${y0} 850 ${y0}V${y0 + h}C700 ${y0 + h} 700 ${m0 + mh} 550 ${m0 + mh}Z`, y: y0 + h / 2, m, i };
    });
    const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Today'];
    return `<div class="flow"><svg viewBox="0 0 ${W} ${H0}" preserveAspectRatio="none" aria-hidden="true"><g class="in">${left.map((l) => `<path class="${l.today ? 'today' : ''}" d="${l.p}"/>`).join('')}</g><rect class="core" x="450" y="${mid.y}" width="100" height="${total * unit}"/><g class="outg">${right.map((r) => `<path class="m${r.i}" d="${r.p}"/>`).join('')}</g></svg>
      ${left.map((l, i) => `<span class="dl ${l.today ? 'today' : ''}" style="top:${(l.y / H0) * 100}%"><em>${wd[i]}</em><b class="fig">${l.v ? l.v + 'M' : '0'}</b></span>`).join('')}
      <span class="tot"><b class="fig">${CAD.usage.windows[1].total}</b><em>7 days</em></span>
      ${right.map((r) => `<span class="dr" style="top:${(r.y / H0) * 100}%"><b class="fig">${r.m.value}</b><em>${r.m.model.replace('claude-', '')} ${r.m.share}%</em></span>`).join('')}</div>`;
  }
  function usage() {
    const w = CAD.usage.windows;
    return `<div class="page use-page"><div class="head"><h1>Tokens</h1><dl class="sums">${[w[0], w[2]].map((x) => `<div><dt>${x.label}</dt><dd><b class="fig">${x.total}</b> <span>${x.sessions} sessions · ${x.responses} responses</span></dd></div>`).join('')}</dl></div>
      ${flow()}
      <div class="under"><section data-in><h2>Today</h2><ul class="parts">${CAD.usage.todayParts.map((p) => `<li><span>${p.label}</span><b class="fig">${p.value}</b></li>`).join('')}</ul></section>
        ${CAD.contributors.periods.map((p) => `<section data-in><h2>What used your limit, ${p.label.toLowerCase()}<span class="info-i" title="${esc(CAD.contributors.note)}">i</span></h2><ul class="tips">${p.tips.map((t) => `<li><b class="fig">${t.percent}%</b><span>${esc(t.text)} <small>${esc(t.detail)}</small></span></li>`).join('')}</ul><p class="top">${p.top.map((g) => `<span>${g.kind}: ${g.items.map(([n, v]) => `${esc(n)} <b>${v}%</b>`).join(', ')}</span>`).join('')}</p></section>`).join('')}</div></div>`;
  }

  const tabs = (on) => `<nav class="tabs" aria-label="Project"><b>sample-app</b>${[['conversations', 'Conversations'], ['source', 'Source'], ['harness', 'Harness']].map(([r, l]) => `<button data-go="${r}" ${r === on ? 'aria-current="page"' : ''}>${l}</button>`).join('')}<span class="sp"></span>${btn('vscode', 'vscode', 'VS Code')}${btn('explorer', 'external', 'Explorer')}${btn('open', 'plus', 'New', 'pri')}</nav>`;

  function conversations() {
    const c = H.conversation(sel.conv);
    const list = byDay(convsOf('sample-app')).map((g) => `<h3>${g.day}</h3>${g.items.map((x) => `<button class="row ${x.id === c.id ? 'cur' : ''} ${x.running ? 'run' : ''}" data-conv="${x.id}"><b>${esc(x.title)}</b><span>${x.at} · ${x.turns} turns · ${x.branch}${x.branchedFrom ? ` · from turn ${x.branchedFrom.turn}` : ''}</span>${x.starred ? icon('star', 'st') : ''}</button>`).join('')}`).join('');
    return `<div class="page pd">${tabs('conversations')}<div class="split"><aside class="list" tabindex="0"><label class="find">${icon('search')}<input placeholder="Find a conversation" aria-label="Find a conversation" /></label>${list}</aside>
      <section class="reader" tabindex="0"><header class="rh"><div><h1>${esc(c.title)}</h1><p>${c.day} ${c.at} · ${c.branch} · ${c.source}${c.running ? ' · <em>running</em>' : ''}</p></div><div class="acts">${btn('resume', 'play', 'Resume', 'pri')}${btn('copy', 'fork', 'Fork')}<button class="btn icon" data-act="star" aria-label="Star">${icon('star')}</button><button class="btn icon" data-act="hide" aria-label="Hide">${icon('eye')}</button></div></header>
        ${c.id === 'c1' ? `<div class="spine"><button class="older" data-act="refresh-older"><span>${'<i></i>'.repeat(CAD.olderTurns)}</span>${CAD.olderTurns} earlier turns</button>${Parts.turns()}<div class="tail">${btn('resume', 'play', 'Continue in a terminal')}</div></div>` : `<p class="unsampled">Turns of this conversation are not sampled in the mockup. <button class="btn" data-conv="c1">Open the sampled one</button></p>`}</section></div></div>`;
  }
  const source = () => `<div class="page pd">${tabs('source')}<div class="split"><aside class="list">${Parts.tree()}</aside><section class="reader" tabindex="0"><header class="rh"><div><h1>${CAD.openFile.path}</h1><p>${CAD.openFile.size} · read only</p></div><div class="acts">${btn('vscode', 'vscode', 'Open in VS Code')}${btn('path', 'copy', 'Copy path')}</div></header>${Parts.file()}</section></div></div>`;
  /** Everything Claude Code loads for the project, tapped onto one bus that runs into the session. */
  const harness = () => `<div class="page pd">${tabs('harness')}<div class="split"><aside class="list taps">${CAD.harness.map((g) => `<section data-in><h3>${g.group}</h3>${g.items.map((i) => `<button class="${i.name === 'CLAUDE.md' ? 'cur' : ''}"><b>${esc(i.name)}</b><span>${esc(i.meta)}</span></button>`).join('')}</section>`).join('')}</aside>
      <section class="reader" tabindex="0"><header class="rh"><div><h1>${CAD.harnessPreview.name}</h1><p>Claude Code reads this in every session of the project</p></div><div class="acts">${btn('vscode', 'vscode', 'Open in VS Code')}</div></header>${Parts.preview()}</section></div></div>`;

  window.Regions = { home: () => Machine.html(), accounts, projects, usage, conversations, source, harness, sel };
})();
