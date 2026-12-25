// Pages of v1: every page is a set of lanes under the ruler (label | track). Exposes window.Pages[route]() → html.
(function () {
  const { esc, level, active, project, convsOf, byDay, tailPath } = H;
  const { DAY } = CAD.time;
  const sel = { account: 'personal', conv: 'c1' };
  const pct = (l, key) => (l ? `<b class="fig ${level(l.percent)}"><span data-count="${l.percent}" data-key="${key}">${l.percent}</span>%</b>` : '<b class="fig none">—</b>');
  const btn = (act, ic, label, cls = '') => `<button class="btn ${cls}" data-act="${act}">${ic ? icon(ic) : ''}${label}</button>`;

  /** A limit drawn as its window. Height = used, width = the window itself, so the now line shows how far in it is. */
  function windowBlock(a, key, name) {
    const l = a[key];
    if (!l) return '';
    return `<div class="win ${key} ${level(l.percent)} ${a.state === 'active' ? 'live' : ''}" data-t="${l.start}" data-t2="${l.end}" title="${name} ${l.percent}% · resets ${l.resets}">
      <i class="lv" style="--p:${l.percent / 100}" data-in="y"></i>
      <span class="stick"><b>${name}</b> ${l.percent}%<em> · resets ${l.resets} · ${l.left} left</em></span></div>`;
  }
  const flag = (l) => (l ? `<div class="flag" data-t="${l.end}"><span>${l.resets.replace(/ \w{3} ·/, '')}</span></div>` : '');
  const stateTag = (a) => `<span class="state ${a.state}">${CAD.stateLabel[a.state]}</span>`;

  function clip(c, row) {
    return `<button class="clip ${c.running ? 'run' : ''} ${c.id === sel.conv ? 'cur' : ''}" data-t="${c.t}" data-row="${row}" data-conv="${c.id}" title="${esc(c.title)} · ${c.day} ${c.at} · ${c.turns} turns"><i></i><span>${esc(c.title)}</span></button>`;
  }

  function accountLane(a) {
    const track = a.state === 'disconnected'
      ? `<div class="off">Signed out. ${btn('reconnect', 'key', 'Reconnect', 'pri')}</div>`
      : `${windowBlock(a, 'session', 'Session')}${windowBlock(a, 'week', 'Week')}${flag(a.week)}`;
    return `<div class="lane acct ${a.state}" data-in>
      <button class="lab" data-pick="${a.id}"><b>${esc(a.name)}</b>${a.state === 'active' ? '<span class="state active">Active</span>' : ''}<small>S ${pct(a.session, a.id + 's')} W ${pct(a.week, a.id + 'w')}</small></button>
      <div class="track">${track}</div></div>`;
  }

  function home() {
    return `<section class="lanes h-home">
      <h2 class="group">Accounts</h2>${CAD.accounts.map(accountLane).join('')}
      <h2 class="group">Projects</h2>${CAD.projects.map((p) => `<div class="lane proj ${p.missing ? 'missing' : ''}" data-in>
        <button class="lab" data-go="${p.missing ? 'projects' : 'conversations'}"><b>${esc(p.name)}</b>${p.running ? `<span class="run-n">${p.running} running</span>` : p.missing ? '<span class="run-n bad">folder missing</span>' : ''}</button>
        <div class="track">${convsOf(p.id).map((c) => clip(c, p.id)).join('')}</div></div>`).join('')}
      <h2 class="group">Tokens</h2><div class="lane tok" data-in><button class="lab" data-go="usage"><b class="fig">${CAD.usage.windows[0].total}</b><small>today</small></button><div class="track">${days(86)}</div></div>
    </section>`;
  }

  const maxDay = Math.max(...CAD.usage.daily.map((d) => d.v));
  const days = (h) => CAD.usage.daily.map((d, i, a) => `<div class="day ${i === a.length - 1 ? 'today' : ''}" data-t="${d.t}" data-t2="${d.t + DAY}" title="${d.d} · ${d.v}M"><i style="height:max(1px, ${((d.v / maxDay) * h).toFixed(1)}%)" data-in="y"></i><span>${d.v ? d.v + 'M' : '0'}</span></div>`).join('');

  function accounts() {
    const lanes = CAD.accounts.map((a) => {
      const track = a.state === 'disconnected'
        ? `<div class="off">Token expired or signed out. ${btn('reconnect', 'key', 'Reconnect', 'pri')}</div>`
        : `${a.session ? windowBlock(a, 'session', 'Session') : `<div class="off">No 5-hour window yet. ${btn('start', 'bolt', 'Start session')}</div>`}${windowBlock(a, 'week', 'Week')}`;
      const sel1 = a.id === sel.account;
      return `<div class="lane big acct ${a.state} ${sel1 ? 'sel' : ''}" data-in>
        <button class="lab" data-pick="${a.id}" aria-pressed="${sel1}"><b>${esc(a.name)}</b>${stateTag(a)}<small>${esc(a.email)}</small><small>${a.plan}</small></button>
        <div class="track">${track}</div></div>`;
    }).join('');
    return `<section class="lanes h-accounts">${lanes}</section>${inspector()}`;
  }

  function inspector() {
    const a = H.account(sel.account);
    const lim = [['Session', a.session], ['Week', a.week], ...a.extra.map((x) => [x.label, x])].filter(([, l]) => l);
    const main = a.state === 'active' ? btn('open', 'terminal', 'Open Claude', 'pri') + btn('resume', 'play', 'Resume a session')
      : a.state === 'ready' ? `<button class="btn pri" data-switch="${a.id}">${icon('swap')}Use this account</button>${a.session ? '' : btn('start', 'bolt', 'Start session')}`
      : btn('reconnect', 'key', 'Reconnect', 'pri');
    return `<aside class="inspect" data-in><div class="who"><h2>${esc(a.name)}</h2><p>${esc(a.email)} · ${a.plan}</p><div class="acts">${main}</div>
        ${a.state === 'active' ? `<label class="folder">Folder<input placeholder="home" aria-label="Folder the terminal opens in" /></label>` : ''}</div>
      <table class="limits"><thead><tr><th>Limit</th><th>Used</th><th>Window</th><th>Resets</th><th>Left</th></tr></thead><tbody>${
        lim.map(([n, l]) => `<tr><td>${n}</td><td>${pct(l, a.id + n)}</td><td>${l.progress || '—'}</td><td>${l.resets}</td><td>${l.left || '—'}</td></tr>`).join('') || '<tr><td colspan="5">Figures come back after reconnecting.</td></tr>'}</tbody></table>
      <div class="vault"><span>Token vault</span><code title="${esc(a.vault)}">${esc(tailPath(a.vault, 1))}</code>
        <div class="acts">${btn('path', 'copy', 'Copy path')}${a.state === 'disconnected' ? '' : btn('logout', 'logout', 'Sign out')}${btn('remove', 'x', 'Remove', 'bad')}</div>
        ${btn('connect', 'plus', 'Connect another account')}</div></aside>`;
  }

  function projects() {
    return `<section class="lanes h-projects">${CAD.projects.map((p) => {
      const cs = convsOf(p.id);
      return `<div class="lane big proj ${p.missing ? 'missing' : ''}" data-in style="--rows:${Math.min(3, Math.max(1, cs.length))}">
        <div class="lab"><button data-go="${p.missing ? 'projects' : 'conversations'}"><b>${esc(p.name)}</b></button>${p.pinned ? `<span class="pin" title="Pinned">${icon('star')}</span>` : ''}
          <small title="${esc(p.path)}">${esc(tailPath(p.path, 1))}</small><small>${p.branch ? icon('branch') + esc(p.branch) : 'no git'}</small></div>
        <div class="track">${p.missing ? `<div class="off">This folder moved or was deleted. ${btn('edit', 'folder', 'Fix the path', 'pri')}</div>` : cs.map((c, i) => clip(c, `${p.id}-${i % 3}`).replace('class="clip', `style="--r:${i % 3}" class="clip`)).join('')}
        </div>${p.missing ? '' : `<div class="lane-acts">${btn('open', 'plus', 'New')}<button class="btn icon" data-act="edit" aria-label="Edit ${esc(p.name)}">${icon('more')}</button></div>`}</div>`;
    }).join('')}</section>
      <div class="foot-acts" data-in>${btn('add', 'plus', 'Add a project', 'pri')}<span>Click a conversation to open it. Titles appear as you zoom in.</span></div>`;
  }

  function usage() {
    const now = Axis.now();
    const br = CAD.usage.windows.map((w, i) => {
      const from = i === 0 ? new Date(2026, 10, 22).getTime() : now - (i === 1 ? 7 : 30) * DAY;
      return `<div class="brk" style="--i:${i}" data-t="${from}" data-t2="${now}"><i data-in="x"></i></div><div class="brk-l" style="--i:${i}" data-t="${now}"><b class="fig">${w.total}</b> <span>${w.label}</span><small>${w.sessions} sessions · ${w.responses} responses</small></div>`;
    }).join('');
    const parts = CAD.usage.todayParts.map((p) => `<li><span>${p.label}</span><b class="fig">${p.value}</b></li>`).join('');
    return `<section class="lanes h-usage"><div class="lane cols"><div class="lab"><b>Tokens per day</b><small>input + output + cache write</small><ul class="parts">${parts}</ul><small>today, whole machine</small></div>
        <div class="track">${br}<div class="days">${days(96)}</div></div></div></section>
      <section class="below"><div class="models" data-in><h2>By model, 7 days</h2><div class="stack">${CAD.usage.byModel.map((m, i) => `<i style="flex:${m.share}" class="m${i}" data-in="x" title="${m.model} ${m.share}%"></i>`).join('')}</div>
        <ul>${CAD.usage.byModel.map((m, i) => `<li><i class="m${i}"></i><span>${m.model}</span><b class="fig">${m.value}</b><em>${m.share}%</em></li>`).join('')}</ul></div>
      ${CAD.contributors.periods.map(contributor).join('')}</section>`;
  }
  function contributor(p) {
    return `<div class="contrib" data-in><h2>What used your limit, ${p.label.toLowerCase()}<span class="info" title="${esc(CAD.contributors.note)}">i</span></h2><p class="mut">${p.requests} requests · ${p.sessions} sessions</p>
      <ul class="tips">${p.tips.map((t) => `<li><b class="fig">${t.percent}%</b><span>${esc(t.text)}<small>${esc(t.detail)}</small></span><i style="--p:${t.percent / 100}"></i></li>`).join('')}</ul>
      <dl>${p.top.map((g) => `<dt>${g.kind}</dt><dd>${g.items.map(([n, v]) => `${esc(n)} <b>${v}%</b>`).join(' &nbsp; ')}</dd>`).join('')}</dl></div>`;
  }

  /** Project pages keep the project's own lane under the ruler; the three tabs change what is below it. */
  function projectHead(tab) {
    const p = project('sample-app');
    const tabs = [['conversations', 'Conversations'], ['source', 'Source'], ['harness', 'Harness']];
    return `<section class="lanes h-strip"><div class="lane big proj strip"><div class="lab"><b>${p.name}</b><small title="${esc(p.path)}">${esc(tailPath(p.path, 1))}</small><small>${icon('branch')}${p.branch}</small></div>
        <div class="track">${convsOf(p.id).map((c, i) => clip(c, `s-${i % 2}`).replace('class="clip', `style="--r:${i % 2}" class="clip`)).join('')}</div></div></section>
      <nav class="tabs" aria-label="Project">${tabs.map(([r, l]) => `<button data-go="${r}" ${r === tab ? 'aria-current="page"' : ''}>${l}</button>`).join('')}
        <span class="sp"></span>${btn('vscode', 'vscode', 'VS Code')}${btn('explorer', 'external', 'Explorer')}${btn('open', 'plus', 'New conversation', 'pri')}</nav>`;
  }

  function conversations() {
    const c = H.conversation(sel.conv), last = CAD.turns.at(-1).n;
    const list = byDay(convsOf('sample-app')).map((g) => `<h3>${g.day}</h3>${g.items.map((x) => `<button class="row ${x.id === c.id ? 'cur' : ''}" data-conv="${x.id}" data-in><time>${x.at}</time><span><b>${esc(x.title)}</b><small>${x.running ? '<em class="run-n">Running</em> ' : ''}${x.turns} turns · ${x.branch}${x.source === 'Terminal' ? '' : ` · ${x.source}`}${x.branchedFrom ? ` · forked at turn ${x.branchedFrom.turn}` : ''}</small></span>${x.starred ? icon('star', 'st') : ''}</button>`).join('')}`).join('');
    const segs = Array.from({ length: c.turns }, (_, i) => `<button class="seg ${c.id === 'c1' && i + 1 > last - CAD.turns.length ? 'has' : ''}" data-seg="${i + 1}" aria-label="Turn ${i + 1}" data-in="y"><span>${i + 1}</span></button>`).join('');
    return `${projectHead('conversations')}<section class="split"><div class="list" tabindex="0"><label class="find">${icon('search')}<input placeholder="Find a conversation" aria-label="Find a conversation" /></label>${list}</div>
      <div class="reader"><header class="rh"><div><h1>${esc(c.title)}</h1><p>${c.day} ${c.at} · ${c.branch} · ${c.source}${c.running ? ' · <em class="run-n">Running</em>' : ''}</p></div>
        <div class="acts">${btn('resume', 'play', 'Resume', 'pri')}${btn('copy', 'fork', 'Fork')}<button class="btn icon" data-act="star" aria-label="Star">${icon('star')}</button><button class="btn icon" data-act="hide" aria-label="Hide">${icon('eye')}</button></div></header>
        <div class="segs" role="group" aria-label="Turns">${segs}</div>
        <div class="turns" tabindex="0">${c.id === 'c1' ? `<button class="btn older" data-act="refresh-older">${CAD.olderTurns} earlier turns</button>${Parts.turns()}` : `<p class="mut pad">Turns of this conversation are not sampled in the mockup. <button class="btn" data-conv="c1">Open the sampled one</button></p>`}</div></div></section>`;
  }

  const source = () => `${projectHead('source')}<section class="split"><div class="list">${Parts.tree()}</div><div class="reader"><header class="rh"><div><h1>${CAD.openFile.path}</h1><p>${CAD.openFile.size} · read only</p></div><div class="acts">${btn('vscode', 'vscode', 'Open in VS Code')}${btn('path', 'copy', 'Copy path')}</div></header><div class="turns code" tabindex="0">${Parts.file()}</div></div></section>`;

  const harness = () => `${projectHead('harness')}<section class="split"><div class="list">${CAD.harness.map((g) => `<h3>${g.group} <span>${g.items.length}</span></h3>${g.items.map((i) => `<button class="row hrow ${i.name === 'CLAUDE.md' ? 'cur' : ''}" data-in>${icon('fileText')}<span><b>${esc(i.name)}</b><small>${esc(i.meta) || 'no arguments'}</small></span></button>`).join('')}`).join('')}</div>
      <div class="reader"><header class="rh"><div><h1>${CAD.harnessPreview.name}</h1><p>Claude Code reads this in every session of the project</p></div><div class="acts">${btn('vscode', 'vscode', 'Open in VS Code')}</div></header><div class="turns code" tabindex="0">${Parts.preview()}</div></div></section>`;

  /** Homepage: nested rulers; unlocked, the apps are lanes of the real axis. */
  function start() {
    const act = active();
    const soon = CAD.upcoming.map((u) => `<div class="soon" data-in>${icon({ terminal: 'terminal', handbook: 'book', backup: 'archive' }[u.id])}<b>${u.label}</b><span>${u.note}</span><em>Soon</em></div>`).join('');
    return `<div class="cov start"><div class="cov-top"><div class="t"><b id="clock"></b><span id="date"></span></div><div class="acts">${tools()}</div></div><canvas id="rulers" aria-label="Hour, day, week, month and year so far"></canvas>
      <div class="apps"><div class="axis-lanes"><div class="lane app" data-in><button class="lab" data-go="home"><b>Claude Management</b><small>${CAD.accounts.length} accounts · ${act.name} active</small><small>S ${pct(act.session, 'st-s')} W ${pct(act.week, 'st-w')}</small></button><div class="track">${CAD.accounts.filter((a) => a.week).map((a, i) => windowBlock(a, 'week', a.name).replace('class="win', `style="--r:${i}" class="win mini`)).join('')}</div></div>
        <div class="lane app" data-in><button class="lab" data-go="projects"><b>Projects</b><small>${CAD.projects.length} projects</small><small>${CAD.conversations.filter((c) => c.running).length} conversations running</small></button><div class="track">${CAD.conversations.map((c, i) => clip(c, `a-${i % 4}`).replace('class="clip', `style="--r:${i % 4}" class="clip`)).join('')}</div></div></div>
        <div class="soons">${soon}</div></div></div>`;
  }
  const tools = () => `<button class="btn icon" data-theme-toggle aria-label="Light or dark">${icon('sun')}</button><button class="btn icon" data-go="lock" aria-label="Lock">${icon('lock')}</button>`;
  const lock = () => `<div class="cov lock"><div class="cov-top"><div class="t"><b id="clock"></b><span id="date"></span></div>${Brand.lockup()}</div><canvas id="rulers" aria-label="Hour, day, week, month and year so far"></canvas>
      <div class="gate"><button class="btn pri huge" data-unlock>${icon('fingerprint')}Unlock with Windows Hello</button></div></div>`;

  window.Pages = { home, accounts, projects, usage, conversations, source, harness, start, lock, sel };
})();
