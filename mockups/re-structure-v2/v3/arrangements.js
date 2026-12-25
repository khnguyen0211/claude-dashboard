// Pages of v3 about accounts, tokens and time. Each is a heading that says what one dot is, then an arrangement of slots.
(function () {
  const { esc, level, active, tailPath } = H;
  const { slot } = Swarm;
  const st = { account: 'personal', accounts: 'account', usage: 'day', projects: 'project', conv: 'c1' };
  const btn = (act, ic, label, cls = '') => `<button class="btn ${cls}" data-act="${act}">${ic ? icon(ic) : ''}${label}</button>`;
  const tone = (a, l) => (level(l.percent) === 'warn' ? 'warn' : level(l.percent) === 'danger' ? 'bad' : a.state === 'active' ? 'live' : 'ink');
  const pct = (l, k) => (l ? `<b class="fig ${level(l.percent)}"><span data-count="${l.percent}" data-key="${k}">${l.percent}</span>%</b>` : '<b class="fig none">—</b>');
  /** One limit as 100 dots. */
  const hundred = (a, key, cols, l = a[key]) => (l ? slot(`${a.id}-${key}`, l.percent, 100, tone(a, l), `data-cols="${cols}"`) : slot(`${a.id}-${key}`, 0, 100, 'ink', `data-cols="${cols}"`));
  /** Heading = a sentence; the words after "by" regroup the dots. */
  function head(title, unit, name, options, extra = '') {
    const by = options ? `<div class="by" role="group" aria-label="Group by"><span>by</span>${options.map(([k, l]) => `<button data-by="${name}:${k}" aria-pressed="${st[name] === k}">${l}</button>`).join('')}</div>` : '';
    return `<div class="head"><h1>${title}</h1>${by}<p class="unit"><i></i>${unit}</p>${extra}</div>`;
  }

  const turnsSlot = (c, cols) => slot(c.id, c.turns, c.turns, c.running ? 'live' : 'ink', `data-cols="${Math.min(cols, c.turns)}" ${c.running ? 'data-live' : ''}`);
  const convTile = (c, cols = 10) => `<button class="tile" data-conv="${c.id}" title="${esc(c.title)}">${turnsSlot(c, cols)}<span><b>${esc(c.title)}</b><small>${c.running ? '<em>running</em> · ' : ''}${c.day === 'Today' ? c.at : c.day} · ${c.turns} turns</small></span></button>`;

  function home() {
    const a = active(), run = CAD.conversations.filter((c) => c.running), others = CAD.accounts.filter((x) => x !== a);
    const big = [['session', 'Session'], ['week', 'Week']].map(([k, n]) => `<figure class="big">${hundred(a, k, 10)}<figcaption><b>${n}</b>${pct(a[k], 'h' + k)}<span>${a[k] ? `resets ${a[k].resets}` : 'no window yet'}</span><small>${a[k] ? a[k].progress : ''}</small></figcaption></figure>`).join('');
    return `${head(`${esc(a.name)} is active on this machine`, '1 dot = 1% of a limit')}
      <div class="now"><section class="mine"><div class="bigs">${big}</div><div class="acts">${btn('open', 'terminal', 'Open Claude', 'pri')}${btn('resume', 'play', 'Resume a session')}<label class="folder">Folder<input placeholder="home" aria-label="Folder the terminal opens in"></label></div></section>
        <section class="rest"><h2>Other accounts</h2>${others.map((x) => `<div class="mate ${x.state}"><button data-pick="${x.id}"><b>${esc(x.name)}</b><small>${x.state === 'disconnected' ? 'signed out' : x.plan}</small></button>${x.state === 'disconnected' ? '<span class="gap"></span>' : `<div class="strips"><span>S</span>${hundred(x, 'session', 50)}${pct(x.session, 'o' + x.id + 's')}<span>W</span>${hundred(x, 'week', 50)}${pct(x.week, 'o' + x.id + 'w')}</div>`}${x.state === 'ready' ? `<button class="btn" data-switch="${x.id}">Use</button>` : btn('reconnect', '', 'Reconnect')}</div>`).join('')}</section></div>
      <section class="running"><h2>${run.length ? 'Running now' : 'Recent'} <small>1 dot = 1 turn</small></h2><div class="tiles">${(run.length ? run : CAD.conversations.slice(0, 3)).map((c) => `<div class="in"><em>${c.project}</em>${convTile(c, 12)}</div>`).join('')}</div></section>`;
  }

  function accounts() {
    const by = st.accounts;
    let body;
    if (by === 'account') {
      body = `<div class="cols">${CAD.accounts.map((a) => `<section class="acc ${a.state} ${a.id === st.account ? 'sel' : ''}"><button class="who" data-pick="${a.id}" aria-pressed="${a.id === st.account}"><b>${esc(a.name)}</b><span>${a.state === 'active' ? 'active' : a.state === 'disconnected' ? 'signed out' : a.plan}</span></button>
        ${a.state === 'disconnected' ? `<div class="lost"><p>Token expired or signed out.</p>${btn('reconnect', 'key', 'Reconnect', 'pri')}</div>` : [['session', 'Session'], ['week', 'Week']].map(([k, n]) => `<figure>${hundred(a, k, 10)}<figcaption><span>${n}</span>${pct(a[k], a.id + k)}<small>${a[k] ? `resets ${a[k].resets.replace(/ \w{3} ·/, '')}` : 'no window yet'}</small></figcaption></figure>`).join('')}</section>`).join('')}</div>`;
    } else {
      const all = CAD.accounts.flatMap((a) => [['session', 'Session'], ['week', 'Week']].filter(([k]) => a[k]).map(([k, n]) => ({ a, k, n, l: a[k] }))).sort((x, y) => x.l.end - y.l.end);
      body = `<div class="queue">${all.map(({ a, k, n, l }) => `<figure class="${k}"><figcaption><b class="when">${l.resets.replace(/^(\w{3}) (\d+) \w{3} · /, '$1 $2, ')}</b><span>in ${l.left}</span></figcaption>${hundred(a, k, 10)}<figcaption><button data-pick="${a.id}"><b>${esc(a.name)}</b></button> ${pct(l, a.id + k)}<small>${n}</small></figcaption></figure>`).join('')}</div>`;
    }
    return `${head(`${CAD.accounts.length} accounts`, '1 dot = 1% of a limit', 'accounts', [['account', 'account'], ['reset', 'next reset']], btn('connect', 'plus', 'Connect an account'))}${body}${detail()}`;
  }
  function detail() {
    const a = H.account(st.account);
    const act = a.state === 'active' ? btn('open', 'terminal', 'Open Claude', 'pri') : a.state === 'ready' ? `<button class="btn pri" data-switch="${a.id}">${icon('swap')}Use this account</button>${a.session ? '' : btn('start', 'bolt', 'Start session')}` : btn('reconnect', 'key', 'Reconnect', 'pri');
    return `<section class="detail"><div><h2>${esc(a.name)}</h2><p>${esc(a.email)} · ${a.plan}</p></div>
      ${a.extra.map((l) => `<div class="ex">${slot(`${a.id}-extra`, l.percent, 100, tone(a, l), 'data-cols="25"')}<p>${l.label} ${pct(l, a.id + 'x')}<br><small>resets ${l.resets}</small></p></div>`).join('')}
      <div class="vault"><small>Token vault</small><code>${esc(tailPath(a.vault, 1))}</code></div><div class="acts">${act}${btn('path', 'copy', 'Copy path')}${a.state === 'disconnected' ? '' : btn('logout', 'logout', 'Sign out')}${btn('remove', 'x', 'Remove', 'bad')}</div></section>`;
  }

  /** Tokens: 1 dot = 100K. "By day" and "by model" are the same 7 days of dots; "by kind" is today, cache reads included. */
  function usage() {
    const by = st.usage, u = CAD.usage;
    let body, n = 0;
    const tok = (count, c, extra) => { const h = `<i class="d" data-k="tok${n}" data-n="${count}" data-c="${c}" ${extra}></i>`; n++; return h; };
    if (by === 'day') {
      body = `<div class="days">${u.daily.map((d, i) => `<figure class="${i === 13 ? 'today' : ''}">${d.v ? tok(Math.round(d.v * 10), i === 13 ? 'live' : 'ink', 'data-cols="4" data-fill="up"') : '<i class="nil"></i>'}<figcaption><b class="fig">${d.v ? `${d.v}M` : '0'}</b><span>${i === 13 ? 'Today' : `${+d.d.slice(0, 2)}<i> Nov</i>`}</span></figcaption></figure>`).join('')}</div>`;
    } else {
      const rows = by === 'model' ? u.byModel.map((m) => [m.model, m.value, `${m.share}% of 7 days`, Math.round(parseFloat(m.value) * 10)]) : u.todayParts.map((p) => [p.label, p.value, 'today', Math.max(1, Math.round((parseFloat(p.value) * (p.value.endsWith('M') ? 10 : 0.01))))]);
      body = `<div class="piles">${rows.map(([a, v, s, c], i) => `<figure style="--w:${c}">${tok(c, i ? 'ink' : 'live', '')}<figcaption><b class="fig">${v}</b><span>${a}</span><small>${s}</small></figcaption></figure>`).join('')}</div>`;
    }
    const sums = `<dl class="sums">${u.windows.map((w) => `<div><dt>${w.label}</dt><dd><b class="fig">${w.total}</b><small>${w.sessions} sessions, ${w.responses} responses</small></dd></div>`).join('')}</dl>`;
    const why = CAD.contributors.periods.map((p, pi) => `<section><h2>What used your limit, ${p.label.toLowerCase()}<span class="info" title="${esc(CAD.contributors.note)}">i</span></h2>${p.tips.map((t, i) => `<div class="tip">${slot(`tip${pi}${i}`, t.percent, 100, 'ink', 'data-cols="50"')}<b class="fig">${t.percent}%</b><span>${esc(t.text)}<small>${esc(t.detail)}</small></span></div>`).join('')}<p class="top">${p.top.map((g) => `${g.kind}: ${g.items.map(([x, v]) => `${esc(x)} <b>${v}%</b>`).join(', ')}`).join('<br>')}</p></section>`).join('');
    return `${head('Tokens on this machine', '1 dot = 100K tokens', 'usage', [['day', 'day'], ['model', 'model'], ['kind', 'kind, today']])}<div class="tokens"><div class="stage">${body}</div>${sums}</div><div class="why">${why}</div>`;
  }

  /** The homepage: minutes are dots in the clock, the units of the day are dots in the rows, the apps show their own. */
  const UNITS = [['Hour', 60, (t) => t.m, (t) => t.hour], ['Day', 24, (t) => t.h, (t) => t.day], ['Week', 7, (t) => t.week.dayIndex - 1, (t) => t.week], ['Month', null, (t) => t.month.day - 1, (t) => t.month], ['Year', 12, (t) => t.monthIndex, (t) => t.year]];
  const units = (t) => `<ul class="units">${UNITS.map(([n, of, done, f]) => `<li><span>${n}</span>${slot(`u${n}`, done(t), of || t.month.days, 'ink', '')}<b class="fig">${f(t).pct.toFixed(1)}%</b></li>`).join('')}</ul>`;
  const clock = (t) => `<i class="d clockd" data-k="clk" data-text="${t.hh}:${t.mm}" data-c="ink" aria-label="${t.hh}:${t.mm}"></i>`;
  const secs = (t) => slot('sec', t.s, 60, 'live', 'data-cols="60"');
  const date = (t) => `<p class="date">${t.weekday} ${t.dom} ${t.monthName} ${t.yearNum}<span>${t.period.label} · week ${t.week.iso}</span></p>`;

  function start() {
    const t = TimeFacts.now(), a = active();
    return `<div class="start"><section class="time"><div>${clock(t)}<div class="secs">${secs(t)}</div></div>${date(t)}${units(t)}<div class="acts"><button class="btn icon" data-theme-toggle aria-label="Light or dark">${icon('sun')}</button><button class="btn icon" data-go="lock" aria-label="Lock">${icon('lock')}</button></div></section>
      <nav class="apps" aria-label="Apps"><button data-go="home"><b>Claude Management</b><small>${esc(a.name)} active · S ${a.session ? a.session.percent + '%' : '—'} W ${a.week.percent}%</small><span class="fan">${CAD.accounts.filter((x) => x.week).map((x) => `<span class="duo">${hundred(x, 'session', 10)}${hundred(x, 'week', 10)}<em>${esc(x.name)}</em></span>`).join('')}</span></button>
        <button data-go="projects"><b>Projects</b><small>${CAD.projects.length} projects · ${CAD.conversations.filter((c) => c.running).length} conversations running</small><span class="fan">${CAD.conversations.map((c) => turnsSlot(c, 6)).join('')}</span></button></nav>
      <ul class="soon">${CAD.upcoming.map((u) => `<li>${icon({ terminal: 'terminal', handbook: 'book', backup: 'archive' }[u.id])}<b>${u.label}</b><span>${u.note}</span><em>Soon</em></li>`).join('')}</ul></div>`;
  }
  function lock() {
    const t = TimeFacts.now();
    return `<div class="lock">${Brand.lockup()}<div class="face">${clock(t)}<div class="secs">${secs(t)}</div></div><div class="under">${date(t)}<button class="btn pri huge" data-unlock>${icon('fingerprint')}Unlock with Windows Hello</button>${units(t)}</div></div>`;
  }

  window.Units = { st, home, accounts, usage, start, lock, head, btn, convTile, turnsSlot, tone, clock, secs, units };
})();
