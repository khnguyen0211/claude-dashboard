// v12 Layers: four sheets in depth. The header of every sheet stays visible with its key figure; choosing one brings it
// forward (the others step back one by one). Sheets keep their state while they are behind.
(function () {
  const $ = (id) => document.getElementById(id), { esc } = H, { btn, resets } = Say, T = Tool;
  const ORDER = ['accounts', 'sessions', 'usage', 'activity'];
  const st = { front: 'accounts', pick: 'work', range: '7d', filter: 'all', kind: 'all' };
  let ready = false, last = null;
  const run = () => CAD.conversations.filter((c) => c.running).length;

  const HEAD = {
    accounts: ['users', 'Accounts', () => { const a = H.active(); return `${esc(a.name)} in use, session ${a.session ? a.session.percent + '%' : 'none'}, week ${a.week.percent}%`; }],
    sessions: ['chat', 'Sessions', () => `${run()} running, ${CAD.conversations.length} in ${CAD.projects.length} projects`],
    usage: ['chart', 'Usage', () => `${CAD.usage.windows[0].total} today, ${CAD.usage.windows[1].total} in 7 days`],
    activity: ['clock', 'Activity', () => `Last: ${T.LOG[0].what.toLowerCase()}, ${T.LOG[0].when}`],
  };
  const seg = (key, opts) => `<div class="seg" role="group">${opts.map(([k, l]) => `<button data-set="${key}:${k}" aria-pressed="${st[key] === k}">${l}</button>`).join('')}</div>`;

  function accounts() {
    const a = H.account(st.pick), ids = [st.pick, ...CAD.accounts.filter((x) => x.id !== st.pick && x.state !== 'disconnected').map((x) => x.id)];
    const cell = (x, l, k) => `<td class="lc"><div>${T.pc(l)}${T.bar(l)}</div><div>${T.spark(x.id, k)}<small>${l ? `${l.left} left` : 'no window'}</small></div></td>`;
    return `<div class="acg"><table class="tb mx"><thead><tr><th>Account</th><th>State</th><th>Session, last 24 h</th><th>Week, last 7 d</th><th>Next reset</th><th></th></tr></thead><tbody>${CAD.accounts.map((x) => {
      const next = [x.session, x.week].filter(Boolean).sort((p, q) => p.end - q.end)[0];
      return `<tr class="${x.id === st.pick ? 'on' : ''} ${x.state === 'active' ? 'use' : ''}" data-pick="${x.id}"><td><button data-pick="${x.id}"><b>${esc(x.name)}</b></button><small>${esc(x.email)}</small></td><td>${T.state(x)}<small>${x.plan}</small></td>${x.state === 'disconnected' ? '<td colspan="3" class="gone">Token expired or signed out. Log in again with the same account.</td>' : cell(x, x.session, 's') + cell(x, x.week, 'w') + `<td><span class="mono">${next.left}</span><small>${next === x.session ? 'session' : 'week'}, ${next.resets.replace(' · ', ' ')}</small></td>`}<td class="r">${x.state === 'active' ? btn('open', 'terminal', 'Open Claude', 'pri') : x.state === 'ready' ? `<button class="btn" data-switch="${x.id}">${icon('swap')}Use</button>` : btn('reconnect', 'key', 'Reconnect')}</td></tr>`;
    }).join('')}</tbody></table>
      <section class="low"><div class="hc"><header><h2>Limit history</h2><small>${esc(a.name)} in front, others behind</small><span class="sp"></span>${seg('range', [['24h', 'Session, 24 h'], ['7d', 'Week, 7 d']])}</header>${T.history(ids, st.range)}</div>
        <div class="det ${a.state === 'active' ? 'use' : ''}"><header><h2>${esc(a.name)}</h2><span class="sp"></span>${T.state(a)}</header><dl>${Say.limits(a).map((x) => `<dt>${x.name}</dt><dd>${T.bar(x.l)}${T.pc(x.l)}<small>${x.l?.progress || resets(x.l)}</small></dd>`).join('')}<dt>Vault</dt><dd class="v"><code>${esc(H.tailPath(a.vault, 1))}</code><button class="btn icon" data-act="path" aria-label="Copy path" title="Copy path">${icon('copy')}</button></dd></dl><div class="acts">${a.state === 'active' ? btn('resume', 'play', 'Resume a session') : ''}${a.state === 'ready' && !a.session ? btn('start', 'bolt', 'Start session') : ''}${a.state === 'disconnected' ? '' : btn('logout', 'logout', 'Sign out')}${btn('remove', 'x', 'Remove', 'bad')}</div></div></section></div>`;
  }
  function sessions() {
    const l = CAD.conversations.filter((c) => st.filter === 'all' || (st.filter === 'running' ? c.running : c.starred));
    return `<div class="tool">${seg('filter', [['all', `All ${CAD.conversations.length}`], ['running', `Running ${run()}`], ['starred', `Starred ${CAD.conversations.filter((c) => c.starred).length}`]])}<span class="sp"></span>${btn('add', 'folder', 'Add a project')}${btn('open', 'plus', 'New conversation', 'pri')}</div>
      <div class="two2"><table class="tb"><thead><tr><th></th><th>Conversation</th><th>Project</th><th>Branch</th><th class="r">Turns</th><th>Last activity</th><th></th></tr></thead><tbody>${l.map((c) => `<tr><td>${c.running ? '<i class="live"></i>' : c.starred ? icon('star', 'star') : ''}</td><td class="tl"><button data-later="Conversation"><b>${esc(c.title)}</b></button></td><td>${c.project}</td><td class="mono">${c.branch}</td><td class="mono r">${c.turns}</td><td class="mono">${c.day === 'Today' ? c.at : `${c.day} ${c.at}`}</td><td class="r">${btn('resume', 'play', 'Resume', 'sm')}</td></tr>`).join('')}</tbody></table><aside><h2>Processes</h2>${T.procs()}</aside></div>`;
  }
  function usage() {
    const u = CAD.usage;
    return `<div class="ug"><section class="hc"><header><h2>Tokens a day, in millions</h2><span class="sp"></span>${u.windows.map((w) => `<small>${w.label} <b class="num">${w.total}</b></small>`).join('')}</header><div class="big">${T.dayBars()}</div></section>
      <section><h2>By model, 7 days</h2>${u.byModel.map((m) => `<p class="mr"><b>${m.model.replace('claude-', '')}</b><span class="bar"><i style="width:${m.share}%"></i></span><span class="mono">${m.share}%</span><span class="mono r">${m.value}</span></p>`).join('')}<h2 class="gap">Today</h2><table class="tb"><tbody>${u.todayParts.map((p) => `<tr><td>${p.label}</td><td class="mono r">${p.value}</td></tr>`).join('')}</tbody></table></section>
      ${CAD.contributors.periods.map((p) => `<section><h2>What used your limit, ${p.label.toLowerCase()}</h2><small>${p.requests} requests, ${p.sessions} sessions</small>${p.tips.map((t) => `<p class="tip"><b class="pc">${t.percent}%</b><span>${esc(t.text)}<small>${esc(t.detail)}</small></span></p>`).join('')}<small>${p.top.map((g) => `${g.kind}: ${g.items.map(([n, v]) => `${esc(n)} ${v}%`).join(', ')}`).join('<br>')}</small></section>`).join('')}</div>`;
  }
  function activity() {
    const kinds = [['all', 'All'], ['switch', 'Switches'], ['terminal', 'Terminals'], ['session', 'Sessions started']], l = T.LOG.filter((x) => st.kind === 'all' || x.kind === st.kind);
    return `<div class="tool">${seg('kind', kinds)}</div><table class="tb"><thead><tr><th>When</th><th>What</th><th>On</th></tr></thead><tbody>${l.map((x) => `<tr><td class="mono">${x.when}</td><td><b>${x.what}</b></td><td>${x.on}</td></tr>`).join('')}</tbody></table>`;
  }
  const BODY = { accounts, sessions, usage, activity };

  $('main').innerHTML = ORDER.map((k) => `<section class="sheet" id="s-${k}" aria-label="${HEAD[k][1]}"><button class="sh" data-front="${k}"></button><div class="sb"></div></section>`).join('');
  /** Behind: header only, one step up and a little narrower each. The front sheet covers the rest. */
  function stack() {
    const back = ORDER.filter((k) => k !== st.front), n = back.length;
    [...back, st.front].forEach((k, i) => {
      const e = $(`s-${k}`), depth = n - i;
      e.style.setProperty('--d', depth);
      e.style.setProperty('--i', i);
      e.style.zIndex = i + 1;
      e.classList.toggle('front', depth === 0);
      e.querySelector('.sb').inert = depth > 0;
      e.querySelector('.sh').setAttribute('aria-expanded', depth === 0);
    });
  }
  function draw(...ks) {
    for (const k of ks.length ? ks : ORDER) {
      const e = $(`s-${k}`), [ic, name, sum] = HEAD[k], y = e.querySelector('.sb').scrollTop;
      e.querySelector('.sh').innerHTML = `${icon(ic)}<b>${name}</b><span>${sum()}</span><kbd>${ORDER.indexOf(k) + 1}</kbd>`;
      e.querySelector('.sb').innerHTML = BODY[k]();
      e.querySelector('.sb').scrollTop = y;
    }
  }
  function front(k, focus) {
    if (k === st.front) return;
    st.front = k;
    draw(k); stack();
    if (Motion.on()) $(`s-${k}`).querySelectorAll('tbody tr, .ug > section, .low > div').forEach((r, i) => r.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 160 + Math.min(i, 14) * 24, easing: 'ease-out', fill: 'backwards' }));
    if (focus) $(`s-${k}`).querySelector('.sh').focus({ preventScroll: true });
  }
  function bar(s) {
    $('bar').innerHTML = `<button class="logo" data-later="Homepage" aria-label="Homepage">${Brand.mark()}</button><b class="ttl">Claude accounts</b><button class="find" data-go="command">${icon('search')}<span>Find a project, account or conversation</span><kbd>Ctrl K</kbd></button><span class="sp"></span><button class="chip" data-front="accounts"><i></i><b>${H.active().email}</b></button><button class="btn icon" data-act="settings" aria-label="Terminal settings">${icon('sliders')}</button><button class="btn icon" data-theme-toggle aria-label="Light or dark">${icon(s.resolved === 'dark' ? 'sun' : 'moon')}</button><button class="btn icon" data-later="Lock screen" aria-label="Lock">${icon('lock')}</button>`;
    $('status').innerHTML = `<span>${run() ? `<i class="live"></i><b>${run()}</b> running` : 'Nothing running'}</span><span>${s.view === 'loading' ? `Limits from ${CAD.staleAt}, updating…` : `Limits read ${CAD.fetchedAt}`}</span><button class="rf" data-act="refresh">${icon('refresh')} Read again</button><span class="sp"></span><span><kbd>1–4</kbd> sheet</span><span><kbd>Tab</kbd> next</span><span><kbd>↑ ↓</kbd> account</span><span class="mono" data-clock>${Quiet.clock()}</span>`;
  }
  // the route menu of the review page also picks a sheet
  const SHEET_OF = { accounts: 'accounts', projects: 'sessions', conversations: 'sessions', usage: 'usage', home: 'accounts' };
  Mock.onChange((s) => {
    Quiet.cancel();
    $('overlay').innerHTML = '';
    if (SHEET_OF[s.route] && (!last || last.route !== s.route)) st.front = SHEET_OF[s.route];
    last = s;
    bar(s); draw(); stack();
    if (Motion.on() && !ready) ORDER.forEach((k, i) => $(`s-${k}`).animate([{ opacity: 0, translate: '0 60px' }, { opacity: 1, translate: '0 0' }], { duration: 520, delay: 60 + (k === st.front ? 3 : i) * 80, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
    ready = true;
    if (s.route === 'switch') { $('overlay').innerHTML = `<div class="veil" data-close></div><section class="dlg" role="dialog" aria-modal="true" aria-label="Switch account"><header class="ph"><h2>Switch account</h2><span class="sp"></span><button class="btn icon" data-close aria-label="Close">${icon('x')}</button></header>${T.swap()}</section>`; T.wireSwap(document.querySelector('.dlg')); }
    if (s.route === 'command') Quiet.command($('overlay'));
    document.body.classList.toggle('behind', ['switch', 'command'].includes(s.route));
    for (const id of ['bar', 'main', 'status']) $(id).inert = ['switch', 'command'].includes(s.route);
  });
  const sw = CAD.switchTo;
  CAD.switchTo = (id) => { sw(id); st.pick = id; };

  addEventListener('click', (e) => {
    const q = (x) => e.target.closest(x);
    let b;
    if ((b = q('[data-front]'))) front(b.dataset.front, true);
    else if (q('.btn, [data-go], [data-act], [data-theme-toggle]')) return;
    else if ((b = q('[data-pick]'))) { st.pick = b.dataset.pick; draw('accounts'); document.querySelector(`button[data-pick="${st.pick}"]`).focus({ preventScroll: true }); }
    else if ((b = q('[data-set]'))) { const [k, v] = b.dataset.set.split(':'); st[k] = v; draw(st.front); document.querySelector(`[data-set="${b.dataset.set}"]`).focus({ preventScroll: true }); }
    else if ((b = q('[data-later]'))) T.later(b.dataset.later);
  });
  addEventListener('click', (e) => { const b = e.target.closest('.btn[data-later]'); if (b) T.later(b.dataset.later); });
  addEventListener('keydown', (e) => {
    if (e.target.closest('input') || e.ctrlKey || e.metaKey || e.altKey || $('overlay').childElementCount) return;
    if (+e.key >= 1 && +e.key <= 4) front(ORDER[e.key - 1], true);
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (d && st.front === 'accounts') { e.preventDefault(); const i = CAD.accounts.findIndex((a) => a.id === st.pick); st.pick = CAD.accounts[(i + d + CAD.accounts.length) % CAD.accounts.length].id; draw('accounts'); document.querySelector(`button[data-pick="${st.pick}"]`).focus({ preventScroll: true }); }
  });
  Mock.start();
})();
