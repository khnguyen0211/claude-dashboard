// v11 "TTY" — windows 0:sys (home: accounts / running / recent / tokens), 1:accounts (table / details / resets / log),
// 2:projects (fzf list / preview down / conversations) and 3:usage (daily bars / windows / by model / limits).
// Every figure comes from window.CAD; derived values are plain arithmetic and labelled as such.
(function () {
  const { esc, active, level } = H;
  const { ui, key, pane, meter, columns, shortModel, shortEmail } = TTY;

  const when = (c) => (c.day === 'Today' ? c.at : c.day === 'Yesterday' ? `yday ${c.at}` : c.day.replace(/ Nov$/, ''));
  const stateCell = (a) =>
    a.state === 'active' ? `<span class="st-act"><span class="dot"></span>active</span>` : a.state === 'disconnected' ? `<span class="st-dis">disconnected</span>` : `<span>ready</span>`;
  const extraShort = (a) => (a.extra[0] ? `<span>${esc(a.extra[0].label.replace('Week · ', 'W·'))} <b class="lv-${level(a.extra[0].percent)}">${a.extra[0].percent}%</b></span>` : `<span class="dim">--</span>`);
  const noSession = (a) => (a.state === 'disconnected' ? `<span class="dim">--</span>` : `<span class="dim">no window</span>`);
  const shortReset = (r) => r.replace(' · ', ' ');
  const starMark = (c) => `<span class="star ${c.starred ? '' : 'off'}" aria-label="${c.starred ? 'starred' : 'not starred'}">${icon('star')}</span>`;

  /* ----- account keys valid for a state (AccountPolicy-like, from the brief) ----- */
  function accountKeys(a) {
    if (a.state === 'active') return key('o|pen claude', 'data-act="open"') + key('r|esume', 'data-go="conversations"') + key('R|efresh', 'data-act="refresh"') + key('X| log out', 'data-act="logout"', 'danger');
    if (a.state === 'disconnected') return key('r|econnect', 'data-act="reconnect"', 'pri') + key('x| remove', 'data-act="remove"', 'danger');
    return key('s|witch to this', 'data-go="switch"', 'pri') + (a.session ? '' : key('n|ew session', 'data-act="start"')) + key('enter| details', 'data-go="accounts"') + key('x| remove', 'data-act="remove"', 'danger');
  }

  /* ================= 0:sys ================= */
  function homeAccounts() {
    const rows = CAD.accounts
      .map(
        (a) => `<button type="button" class="tr tr2 ${ui.cursor === a.id ? 'cur' : ''}" data-cursor="${a.id}" aria-pressed="${ui.cursor === a.id}">
          <span><b>${esc(a.name)}</b><span class="l2">${esc(a.email)}</span></span>
          <span>${stateCell(a)}<span class="l2">${esc(a.plan)}</span></span>
          <span>${a.session ? meter(a.session.percent, 10) : noSession(a)}<span class="l2">${a.session ? 'session 5h' : a.state === 'ready' ? '[n] start' : '&nbsp;'}</span></span>
          <span>${a.session ? esc(a.session.resets) : '<span class="dim">--</span>'}<span class="l2">${a.session ? `${esc(a.session.left)} left` : '&nbsp;'}</span></span>
          <span>${a.week ? meter(a.week.percent, 10) : '<span class="dim">--</span>'}<span class="l2">${a.week ? `↻ ${esc(shortReset(a.week.resets))}` : '&nbsp;'}</span></span>
          <span>${extraShort(a)}<span class="l2">${a.extra[0] ? `↻ ${esc(shortReset(a.extra[0].resets))}` : '&nbsp;'}</span></span></button>`
      )
      .join('');
    const body = `<div class="tbl acc-home" style="--cols: minmax(16ch,1fr) 12ch 17ch 11ch 17ch minmax(13ch,1fr)">
      <div class="tr th"><span>name</span><span>state</span><span>session</span><span>reset</span><span>week</span><span>extra</span></div>${rows}</div>`;
    const keys = key('s|witch', 'data-go="switch"') + key('n|ew session', 'data-act="start"') + key('r|econnect', 'data-act="reconnect"') + key('enter| details', 'data-go="accounts"') + key('c|onnect', 'data-act="connect"') + `<span class="sp">fetched ${esc(CAD.fetchedAt)}</span>`;
    return pane({ id: 'accounts', title: 'accounts', count: CAD.accounts.length, body, keys, num: true, cls: 'p-accounts' });
  }

  function homeRunning() {
    const runs = CAD.conversations.filter((c) => c.running);
    const conv = runs
      .map((c) => `<button type="button" class="tr" data-go="conversations"><span class="run"><span class="dot"></span>${esc(c.project)}</span><span>${esc(c.title)}</span><span class="dim">${esc(c.source)}</span><span class="dim">${esc(shortEmail(c.via))}</span><span class="r">${esc(c.at)}</span></button>`)
      .join('');
    const procs = CAD.running.map((p) => `<div class="tr"><span class="acc">${p.pid}</span><span>${esc(p.kind)}</span><span>${esc(p.label)}</span><span class="r">${esc(p.since)}</span></div>`).join('');
    const body = `<div class="lbl"><b>conversations</b> ${runs.length}</div>
      <div class="tbl run-conv" style="--cols: 13ch minmax(0,1fr) 8ch 8ch 5ch"><div class="tr th"><span>project</span><span>title</span><span>source</span><span>via</span><span class="r">last</span></div>${conv}</div>
      <div class="lbl"><b>claude code processes</b> ${CAD.running.length}</div>
      <div class="tbl procs" style="--cols: 6ch 9ch minmax(0,1fr) 5ch"><div class="tr th"><span>pid</span><span>kind</span><span>cmd</span><span class="r">since</span></div>${procs}</div>`;
    const keys = key('enter| open', 'data-go="conversations"') + key('o|pen claude', 'data-act="open"') + `<span class="sp">a switch closes all ${CAD.running.length}</span>`;
    return pane({ id: 'running', title: 'running', count: `${runs.length} + ${CAD.running.length}`, body, keys });
  }

  /** Git-log-like rows; c6 branched from c4 is drawn as a fork edge on a second lane. */
  function recentRows(list) {
    const fi = list.findIndex((c) => c.branchedFrom);
    const pi = fi >= 0 ? list.findIndex((c) => c.title === list[fi].branchedFrom.title) : -1;
    return list
      .map((c, i) => {
        let lane2 = '';
        if (pi >= 0 && i === pi) lane2 = '<span class="fork-out"></span>';
        else if (pi >= 0 && i > pi && i < fi) lane2 = '<span class="ln2"></span>';
        else if (i === fi) lane2 = '<span class="ln2 end"></span><span class="nd2"></span>';
        const node = i === fi ? '' : `<span class="nd ${c.running ? 'run' : ''}"></span>`;
        const fork = c.branchedFrom ? ` <span class="acc">${icon('fork')} turn ${c.branchedFrom.turn}</span>` : '';
        return `<button type="button" class="tr gl" data-go="conversations"><span class="gr ${i === 0 ? 'first' : ''} ${i === list.length - 1 ? 'last' : ''}">${node}${lane2}</span>
          <span class="dim">${esc(when(c))}</span><span>${esc(c.project)}</span><span class="path">${esc(c.branch)}</span><span>${esc(c.title)}${fork}</span><span class="r dim">${c.turns}t</span>${starMark(c)}</button>`;
      })
      .join('');
  }
  function homeRecent() {
    const body = `<div class="tbl rec" style="--cols: 4ch 10ch 13ch 16ch minmax(0,1fr) 4ch 2ch">
      <div class="tr th"><span></span><span>when</span><span>project</span><span>branch</span><span>title</span><span class="r">turns</span><span></span></div>${recentRows(CAD.conversations)}</div>`;
    const keys = key('enter| read', 'data-go="conversations"') + key('r|esume', 'data-act="resume"') + key('*| star', 'data-act="star"') + key('/| find', 'data-go="command"');
    return pane({ id: 'recent', title: 'recent', sub: 'conversations', count: CAD.conversations.length, body, keys, cls: 'p-recent' });
  }

  function dailyLabels(cw = '2ch', gap = '1ch', full = false) {
    return `<div class="col-lbls" style="gap:${gap}">${CAD.usage.daily.map((d, i) => `<span style="width:${cw}" class="${i === CAD.usage.daily.length - 1 ? 'acc' : ''}">${full ? d.d : d.d.slice(0, 2)}</span>`).join('')}</div>`;
  }
  function homeTokens() {
    const u = CAD.usage;
    const wins = u.windows.map((w) => `<div class="big"><span class="dim">${esc(w.label.toLowerCase())}</span><b>${esc(w.total)}</b><span class="dim">${w.sessions} sess · ${esc(w.responses)} resp</span></div>`).join('');
    const models = u.byModel.map((m) => `<div class="tr"><span>${esc(shortModel(m.model))}</span><span>${meter(m.share, 10, false)}</span><span class="r">${m.share}%</span><span class="r">${esc(m.value)}</span></div>`).join('');
    const body = `<div class="bigs">${wins}</div>
      <div class="lbl"><b>daily</b> 14 d · excl. cache read · M</div>
      <div class="spark">${columns(u.daily.map((d) => d.v), { rows: 4, rh: 13 })}${dailyLabels()}</div>
      <div class="lbl"><b>by model</b> 7 days</div>
      <div class="tbl" style="--cols: minmax(0,1fr) auto 4ch 6ch">${models}</div>`;
    return pane({ id: 'tokens', title: 'tokens', sub: 'from transcripts', body, num: true, keys: key('enter| usage', 'data-go="usage"') });
  }

  function home() {
    return `<div class="wgrid w-home">${homeAccounts()}${homeRunning()}${homeRecent()}${homeTokens()}</div>`;
  }

  /* ================= 1:accounts ================= */
  function accTable() {
    const rows = CAD.accounts
      .map((a) => {
        const s = a.session, w = a.week, x = a.extra[0];
        return `<button type="button" class="tr tr2 ${ui.cursor === a.id ? 'cur' : ''}" data-cursor="${a.id}" aria-pressed="${ui.cursor === a.id}">
          <span><b>${esc(a.name)}</b><span class="l2">${esc(a.email)}</span></span>
          <span>${esc(a.plan)}<span class="l2">&nbsp;</span></span>
          <span>${stateCell(a)}<span class="l2">${a.state === 'active' ? 'in ~/.claude' : a.state === 'ready' ? 'in vault' : 'log in again'}</span></span>
          <span>${s ? meter(s.percent, 14) : noSession(a)}<span class="l2">${s ? `↻ ${esc(s.resets)} · ${esc(s.left)} left` : a.state === 'ready' ? '[n] start session' : '&nbsp;'}</span></span>
          <span>${w ? meter(w.percent, 14) : '<span class="dim">--</span>'}<span class="l2">${w ? `↻ ${esc(w.resets)}` : '&nbsp;'}</span></span>
          <span>${x ? `${esc(x.label)}` : '<span class="dim">--</span>'}<span class="l2">${x ? meter(x.percent, 8) : '&nbsp;'}</span></span>
        </button>`;
      })
      .join('');
    const body = `<div class="tbl acc-full" style="--cols: minmax(16ch,1.2fr) 8ch 13ch 21ch 21ch minmax(14ch,1fr)">
      <div class="tr th"><span>name / email</span><span>plan</span><span>state</span><span>session 5h</span><span>week</span><span>extra</span></div>${rows}</div>`;
    const keys = key('j|/k move') + key('s|witch', 'data-go="switch"') + key('n|ew session', 'data-act="start"') + key('r|econnect', 'data-act="reconnect"') + key('c|onnect account', 'data-act="connect"') + key('R|efresh all', 'data-act="refresh"');
    return pane({ id: 'table', title: 'accounts', count: CAD.accounts.length, body, keys, num: true });
  }

  function accDetails() {
    const a = H.account(ui.cursor) || active();
    const s = a.session, w = a.week;
    const kv = (k, v) => `<div class="kv"><span class="dim">${k}</span><span>${v}</span></div>`;
    const startH = s ? `${String((+s.resets.slice(0, 2) + 19) % 24).padStart(2, '0')}${s.resets.slice(2)}` : '';
    const via = CAD.conversations.filter((c) => c.via === a.email);
    const body = `<div class="kvs">
        ${kv('name', `<b>${esc(a.name)}</b>`)}${kv('email', esc(a.email))}${kv('plan', esc(a.plan))}${kv('state', stateCell(a))}${kv('home', `<span class="path">${esc(a.vault)}</span>`)}
      </div>
      <div class="lbl"><b>session</b> 5 h</div>
      ${s ? `<div class="kv big-m"><span>${meter(s.percent, 22)}</span></div>${kv('resets', `${esc(s.resets)} · ${esc(s.left)} left`)}${kv('started', `${startH} <span class="dim">(reset − 5h)</span>`)}` : `<div class="kv"><span class="dim">no 5-hour window yet</span></div>`}
      <div class="lbl"><b>week</b></div>
      ${w ? `<div class="kv big-m"><span>${meter(w.percent, 22)}</span></div>${kv('resets', `${esc(w.resets)} · ${esc(w.left)} left`)}` : `<div class="kv"><span class="dim">--</span></div>`}
      <div class="lbl"><b>extra limits</b> ${a.extra.length}</div>
      ${a.extra.map((x) => `${kv(esc(x.label), meter(x.percent, 12))}${kv('resets', esc(x.resets))}`).join('') || `<div class="kv"><span class="dim">none</span></div>`}
      <div class="lbl"><b>conversations via ${esc(shortEmail(a.email))}</b> ${via.length}</div>
      ${via.map((c) => `<div class="kv"><span class="dim">${esc(when(c))}</span><span>${esc(c.title)}</span></div>`).join('') || `<div class="kv"><span class="dim">none</span></div>`}`;
    return pane({ id: 'details', title: `details: ${a.id}`, body, keys: accountKeys(a), num: true, cls: 'p-details' });
  }

  function accLog() {
    const rows = CAD.accounts.map((a) => {
      const res = a.state === 'disconnected' ? `<span class="st-dis">skipped · disconnected</span>` : a.session ? `ok · S ${a.session.percent}% W ${a.week.percent}%` : `ok · no window · W ${a.week.percent}%`;
      return `<div class="tr"><span class="dim">${esc(CAD.fetchedAt)}</span><span class="acc">refresh</span><span>${esc(a.id)}</span><span>${res}</span></div>`;
    });
    rows.push(`<div class="tr"><span class="dim">today</span><span class="acc">switch</span><span>work</span><span>from personal · identity ok</span></div>`);
    const body = `<div class="tbl lg" style="--cols: 6ch 8ch 9ch minmax(0,1fr)">${rows.join('')}</div>`;
    return pane({ id: 'log', title: 'log', sub: '/usage refreshes · switches', body, count: rows.length, keys: key('R|efresh now', 'data-act="refresh"') });
  }

  /** Every limit reset of every account, in time order (job 1: when is it worth switching). */
  function accResets() {
    const order = (r) => {
      const m = r.match(/(\d{2}) Nov · (\d{2}):(\d{2})/);
      return m ? +m[1] * 1440 + +m[2] * 60 + +m[3] : 22 * 1440 + +r.slice(0, 2) * 60 + +r.slice(3, 5);
    };
    const list = [];
    for (const a of CAD.accounts) {
      if (a.session) list.push({ a, what: 'session', at: a.session.resets, p: a.session.percent });
      if (a.week) list.push({ a, what: 'week', at: a.week.resets, p: a.week.percent });
      for (const x of a.extra) list.push({ a, what: x.label.replace('Week · ', 'week·').toLowerCase(), at: x.resets, p: x.percent });
    }
    list.sort((x, y) => order(x.at) - order(y.at));
    const rows = list
      .map((r) => `<div class="tr"><span>${esc(r.at.includes('Nov') ? shortReset(r.at).replace(' Nov', '') : `today ${r.at}`)}</span><span class="${r.a.state === 'active' ? 'st-act' : ''}">${esc(r.a.id)}</span><span class="dim">${esc(r.what)}</span><span>${meter(r.p, 6)}</span></div>`)
      .join('');
    return pane({ id: 'resets', title: 'resets', sub: 'soonest first', count: list.length, body: `<div class="tbl rs" style="--cols: 11ch 9ch minmax(0,1fr) 13ch">${rows}</div>`, num: true });
  }

  function accounts() {
    return `<div class="wgrid w-accounts">${accTable()}${accDetails()}${accResets()}${accLog()}</div>`;
  }

  /* ================= 2:projects ================= */
  function projects() {
    const list = [...CAD.projects].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    const rows = list
      .map(
        (p) => `<button type="button" class="tr ${ui.project === p.id ? 'cur' : ''}" data-project="${p.id}">
        <span class="mk">${p.missing ? '<b class="st-dis">!</b>' : ui.project === p.id ? '<b class="acc">&gt;</b>' : ' '}</span>
        <span><b>${esc(p.name)}</b>${p.pinned ? ' <span class="tag">pin</span>' : ''}</span>
        <span>${p.missing ? `<span class="st-dis">missing</span> <span class="dim">${esc(p.path)}</span> <span class="fixk">[f]ix path</span>` : `<span class="path">${esc(p.path)}</span>`}</span>
        <span class="path">${p.branch ? esc(p.branch) : '<span class="dim">--</span>'}</span>
        <span>${p.running ? `<span class="run"><span class="dot"></span>${p.running}</span>` : '<span class="dim">0</span>'}</span>
        <span class="r">${H.convsOf(p.id).length}</span>
        <span class="r dim">${esc(p.last)}</span></button>`
      )
      .join('');
    const listBody = `<div class="fzf-in"><span class="acc">&gt;</span> <span class="cursor" aria-hidden="true"></span><span class="tn2 dim">${list.length}/${list.length} · pinned first</span></div>
      <div class="tbl prj-list" style="--cols: 2ch 20ch minmax(0,1fr) 15ch 4ch 5ch 15ch"><div class="tr th"><span></span><span>name</span><span>path</span><span>branch</span><span>run</span><span class="r">conv</span><span class="r">last</span></div>${rows}</div>`;
    const listKeys = key('j|/k move') + key('enter| conversations', 'data-go="conversations"') + key('o|pen claude here', 'data-act="open"') + key('a|dd project', 'data-act="add"') + key('p|in', 'data-act="pin"') + key('e|dit name / folder', 'data-act="edit"') + key('f|ix path', 'data-act="fix"') + key('x| remove', 'data-act="remove"', 'danger');
    return `<div class="wgrid w-projects">
      ${pane({ id: 'list', title: 'projects', sub: 'fzf', count: CAD.projects.length, body: listBody, keys: listKeys })}
      ${preview()}
      ${projConvs()}
    </div>`;
  }

  /** fzf --preview-window=down: facts, harness counts and running conversations of the project under the cursor. */
  function preview() {
    const p = H.project(ui.project) || CAD.projects[0];
    const runs = H.convsOf(p.id).filter((c) => c.running);
    const kv = (k, v) => `<div class="kv"><span class="dim">${k}</span><span>${v}</span></div>`;
    const harness = p.id === 'sample-app' ? `<div class="lbl"><b>harness</b> .claude + root</div><div class="hsum">${CAD.harness.map((g) => `<button type="button" class="hs" data-go="harness"><span class="dim">${esc(g.group.toLowerCase())}</span> <b>${g.items.length}</b></button>`).join('')}</div>` : '';
    const running = `<div class="lbl"><b>running</b> ${runs.length}</div>${runs.map((c) => `<button type="button" class="tr" data-go="conversations"><span class="run"><span class="dot"></span>${esc(c.at)}</span><span>${esc(c.title)}</span><span class="dim">${esc(c.source)}</span></button>`).join('') || '<div class="tr dim">none</div>'}`;
    const body = `<div class="kvs">${kv('path', `<span class="${p.missing ? 'st-dis' : 'path'}">${esc(p.path)}</span>`)}${p.missing ? kv('', '<span class="st-dis">folder not found</span>') : ''}${kv('branch', p.branch ? `<span class="path">${esc(p.branch)}</span>` : '--')}${kv('last', esc(p.last))}${kv('pinned', p.pinned ? 'yes' : 'no')}</div>
      ${harness}<div class="tbl" style="--cols: 7ch minmax(0,1fr) 8ch">${running}</div>`;
    const keys = p.missing ? key('f|ix path', 'data-act="fix"', 'pri') + key('x| remove', 'data-act="remove"', 'danger') : key('o|pen claude here', 'data-act="open"', 'pri') + key('enter| conversations', 'data-go="conversations"');
    return pane({ id: 'preview', title: `preview: ${p.name}`, body, keys, cls: 'p-preview' });
  }

  function projConvs() {
    const p = H.project(ui.project) || CAD.projects[0];
    const groups = H.byDay(H.convsOf(p.id));
    const body = groups.length
      ? groups
          .map(
            (g) => `<div class="lbl"><b>${esc(g.day.toLowerCase())}</b> ${g.items.length}</div>${g.items
              .map((c) => `<button type="button" class="tr" data-go="conversations"><span>${c.running ? '<span class="run"><span class="dot"></span></span>' : ''}</span><span class="dim">${esc(c.at)}</span><span>${esc(c.title)}${c.branchedFrom ? ` <span class="acc">${icon('fork')} ${c.branchedFrom.turn}</span>` : ''}</span><span class="path">${esc(c.branch)}</span><span class="dim">${esc(c.source)}</span><span class="dim">${esc(shortEmail(c.via))}</span><span class="r dim">${c.turns}t</span>${starMark(c)}</button>`)
              .join('')}`
          )
          .join('')
      : '<div class="tr dim">no conversations yet</div>';
    return pane({ id: 'convs', title: `conversations: ${p.name}`, count: H.convsOf(p.id).length, body: `<div class="tbl pv-conv" style="--cols: 2ch 6ch minmax(0,1fr) 16ch 8ch 9ch 4ch 2ch">${body}</div>`, keys: key('enter| read', 'data-go="conversations"') + key('r|esume', 'data-act="resume"') + key('*| star', 'data-act="star"'), cls: 'p-convs' });
  }

  /* ================= 3:usage ================= */
  function usage() {
    const u = CAD.usage;
    const axis = Math.ceil(Math.max(...u.daily.map((d) => d.v)) + 0.5); // 7 M
    // columns grow with the pane; each column is drawn as stacked character rows (16 px), height in % of the axis
    const last = u.daily.length - 1;
    const cols = u.daily
      .map((d, i) => `<div class="ucol">${d.v ? `<span class="col ${i === last ? 'today' : ''}" style="--cw:100%;--rh:16px;--c:${i};height:${((d.v / axis) * 100).toFixed(2)}%"><span class="uv ${i === last ? 'acc' : ''}">${d.v}</span></span>` : '<span class="col zero" style="--cw:100%"><span class="uv">0</span></span>'}</div>`)
      .join('');
    const xl = u.daily.map((d, i) => `<span class="ud ${i === last ? 'acc' : ''}">${d.d.slice(0, 2)}<span class="mm">${d.d.slice(2)}</span></span>`).join('');
    const yl = [6, 4, 2, 0].map((v) => `<span style="bottom:${((v / axis) * 100).toFixed(2)}%">${v}M</span>`).join('');
    const grid = [2, 4, 6].map((v) => `<i style="bottom:${((v / axis) * 100).toFixed(2)}%"></i>`).join('');
    const dailyBody = `<div class="uchart"><div class="yax">${yl}</div><div class="ubars">${grid}${cols}</div><span></span><div class="xax">${xl}</div></div>`;
    const winRows = u.windows.map((w) => `<div class="tr"><span>${esc(w.label.toLowerCase())}</span><b class="r">${esc(w.total)}</b><span class="r">${w.sessions}</span><span class="r">${esc(w.responses)}</span></div>`).join('');
    const parts = u.todayParts.map((p) => `<div class="tr"><span>${esc(p.label.toLowerCase())}</span><b class="r">${esc(p.value)}</b></div>`).join('');
    const sideBody = `<div class="tbl" style="--cols: minmax(0,1fr) 8ch 10ch 11ch"><div class="tr th"><span>window</span><span class="r">tokens</span><span class="r">sessions</span><span class="r">responses</span></div>${winRows}</div>
      <div class="lbl"><b>today</b> by part</div><div class="tbl" style="--cols: minmax(0,1fr) 8ch"><div class="tr th"><span>part</span><span class="r">tokens</span></div>${parts}</div>`;
    const models = u.byModel.map((m) => `<div class="tr"><span>${esc(shortModel(m.model))}</span><span>${meter(m.share, 24, false)}</span><span class="r">${m.share}%</span><b class="r">${esc(m.value)}</b></div>`).join('');
    const lim = CAD.accounts
      .map((a) => `<div class="tr tr2"><span><span class="${a.state === 'active' ? 'st-act' : ''}">${esc(a.name)}</span><span class="l2">${esc(a.plan)}</span></span>
        <span>${a.session ? meter(a.session.percent, 10) : noSession(a)}<span class="l2">${a.session ? `↻ ${esc(a.session.resets)} · ${esc(a.session.left)}` : '&nbsp;'}</span></span>
        <span>${a.week ? meter(a.week.percent, 10) : '<span class="dim">--</span>'}<span class="l2">${a.week ? `↻ ${esc(shortReset(a.week.resets))}` : '&nbsp;'}</span></span></div>`)
      .join('');
    return `<div class="wgrid w-usage">
      ${pane({ id: 'daily', title: 'daily tokens', sub: '14 d · excl. cache read', count: `axis ${axis}M`, body: dailyBody, num: true, cls: 'p-daily', keys: `<span class="dim">today ${esc(u.daily.at(-1).v)}M · max ${Math.max(...u.daily.map((d) => d.v))}M · ${u.daily.filter((d) => !d.v).length} idle days</span><span class="sp">from transcripts</span>` })}
      ${pane({ id: 'windows', title: 'windows', body: sideBody, num: true })}
      ${pane({ id: 'models', title: 'by model', sub: '7 days', count: u.windows[1].total, body: `<div class="tbl" style="--cols: minmax(0,1fr) 26ch 4ch 6ch">${models}</div>`, num: true })}
      ${pane({ id: 'limits', title: 'limits', sub: '/usage', count: `fetched ${CAD.fetchedAt}`, body: `<div class="tbl" style="--cols: minmax(8ch,1fr) 17ch 17ch"><div class="tr th"><span>account</span><span>session 5h</span><span>week</span></div>${lim}</div>`, num: true, keys: key('enter| accounts', 'data-go="accounts"') + key('s|witch', 'data-go="switch"') })}
    </div>`;
  }

  window.SysWin = { home, accounts, projects, usage, recentRows, when, starMark };
})();
