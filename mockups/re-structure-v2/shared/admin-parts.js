// Parts of the admin versions (v13–v15): tables, detail blocks and ONE behaviour for sorting, filtering, selecting and
// keyboard use. Every version composes them in its own layout and calls Admin.mount({ shell, pages, … }).
(function () {
  const { esc, convsOf, tailPath } = H, { btn, resets } = Say, T = Tool;
  const st = { project: 'all', filter: 'all', sort: 't', dir: -1, sel: null, q: '', pick: null, tab: 'turns', kind: 'all', range: '7d', closed: {}, dock: 'accounts' };
  const running = () => CAD.conversations.filter((c) => c.running);
  const when = (c) => (c.day === 'Today' ? c.at : `${c.day.replace(/ Nov$/, '')} ${c.at}`);

  function rows() {
    const q = Parts.plain(st.q);
    return CAD.conversations.filter((c) => (st.project === 'all' || c.project === st.project) && (st.filter === 'all' || (st.filter === 'running' ? c.running : c.starred)) && (!q || Parts.plain(`${c.title} ${c.project} ${c.branch}`).includes(q)))
      .sort((a, b) => (a[st.sort] > b[st.sort] ? 1 : a[st.sort] < b[st.sort] ? -1 : 0) * st.dir);
  }
  const mark = (c) => (c.running ? '<i class="live" title="Running"></i>' : c.starred ? icon('star', 'star') : '<i class="dot"></i>');
  const COL = {
    mark: ['', (c) => `<td class="k-mark">${mark(c)}</td>`],
    title: ['Session', (c) => `<td class="k-title"><button data-row="${c.id}" data-fid="r-${c.id}">${esc(c.title)}</button></td>`],
    project: ['Project', (c) => `<td class="k-project">${c.project}</td>`],
    branch: ['Branch', (c) => `<td class="k-branch"><span class="mono">${c.branch}</span></td>`],
    turns: ['Turns', (c) => `<td class="k-turns mono r">${c.turns}</td>`],
    source: ['Opened in', (c) => `<td class="k-source">${c.source}</td>`],
    t: ['Last activity', (c) => `<td class="k-t mono">${when(c)}</td>`],
    act: ['', () => `<td class="k-act r">${btn('resume', '', 'Resume', 'sm')}</td>`],
  };
  const th = (k, sortable) => { const [l] = COL[k]; return `<th class="k-${k} ${k === 'turns' ? 'r' : ''}" ${l && sortable ? `aria-sort="${st.sort === k ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'}"` : ''}>${l && sortable ? `<button data-sort="${k}" data-fid="s-${k}">${l}${st.sort === k ? icon('chevronDown', st.dir > 0 ? 'up' : '') : ''}</button>` : l}</th>`; };
  const tr = (c, cols) => `<tr data-key="${c.id}" data-row="${c.id}" class="${c.id === st.sel ? 'on' : ''}">${cols.map((k) => COL[k][1](c)).join('')}</tr>`;

  /** Sessions table. grouped = one collapsible group per project (a tree table). */
  function sessions({ cols = ['mark', 'title', 'project', 'branch', 'turns', 't', 'act'], list = rows(), sortable = true, grouped = false } = {}) {
    const narrow = innerWidth <= 640 ? ['project', 'branch', 'source', 'act'] : innerWidth <= 1100 ? ['branch', 'source'] : [];
    cols = cols.filter((k) => !narrow.includes(k));
    if (!list.length) return '<p class="empty">Nothing matches. <button class="lk" data-reset>Clear the filter</button></p>';
    let body = '';
    if (grouped) for (const p of CAD.projects) {
      const l = list.filter((c) => c.project === p.id), shut = st.closed[p.id];
      if (!l.length && (st.q || st.filter !== 'all' || st.project !== 'all')) continue;
      body += `<tr class="gr" data-key="g-${p.id}"><td colspan="${cols.length}"><div><button data-group="${p.id}" data-fid="g-${p.id}" aria-expanded="${!shut}">${icon('chevronDown', shut ? 'shut' : '')}<b>${p.name}</b></button><span>${p.missing ? '<em class="badt">Folder missing</em>' : `${l.length} session${l.length === 1 ? '' : 's'}`}</span><span class="mono pth">${esc(tailPath(p.path, 2))}</span><span class="sp"></span>${p.missing ? btn('edit', '', 'Fix the path', 'sm') : `${btn('vscode', '', 'VS Code', 'sm ghost')}${btn('open', 'plus', 'New', 'sm ghost')}`}</div></td></tr>${shut ? '' : l.map((c) => tr(c, cols)).join('')}`;
    } else body = list.map((c) => tr(c, cols)).join('');
    return `<table class="tb ses"><thead><tr>${cols.map((k) => th(k, sortable)).join('')}</tr></thead><tbody>${body}</tbody></table>`;
  }
  const count = (f) => CAD.conversations.filter((c) => (st.project === 'all' || c.project === st.project) && (f === 'all' || (f === 'running' ? c.running : c.starred))).length;
  const filters = () => `<div class="seg" role="group" aria-label="Show">${[['all', 'All'], ['running', 'Running'], ['starred', 'Starred']].map(([k, l]) => `<button data-set="filter:${k}" data-fid="f-${k}" aria-pressed="${st.filter === k}">${l} ${count(k)}</button>`).join('')}</div>`;
  const search = (hint = 'Filter sessions') => `<label class="flt">${icon('search')}<input data-q data-fid="q" value="${esc(st.q)}" placeholder="${hint}" aria-label="${hint}"><kbd>/</kbd></label>`;
  const projectPick = () => `<label class="sel"><span>Project</span><select data-project-select data-fid="ps" aria-label="Project"><option value="all">All projects</option>${CAD.projects.map((p) => `<option ${st.project === p.id ? 'selected' : ''} value="${p.id}">${p.name}</option>`).join('')}</select>${icon('chevronDown')}</label>`;

  /** Facts + turns of one session. */
  const facts = (c) => `<dl class="facts"><dt>Project</dt><dd>${c.project}</dd><dt>Branch</dt><dd class="mono">${c.branch}</dd><dt>Turns</dt><dd>${c.turns}</dd><dt>Opened in</dt><dd>${c.source}</dd><dt>Last activity</dt><dd>${c.day} ${c.at}</dd>${c.branchedFrom ? `<dt>Forked from</dt><dd>${esc(c.branchedFrom.title)}, turn ${c.branchedFrom.turn}</dd>` : ''}</dl>`;
  const turns = (c) => (c.id === 'c1' ? `<button class="btn quiet older" data-act="refresh-older">Show ${CAD.olderTurns} earlier turns</button>${Parts.turns()}` : `<p class="empty">Turns are sampled for one session only. <button class="lk" data-row="c1">Open that one</button></p>`);
  const sessionActs = (c, open = true) => `${btn('resume', 'play', 'Resume', 'pri')}${btn('copy', 'fork', 'Fork')}${open ? `<button class="btn" data-open="${c.id}">Open</button>` : `${btn('star', 'star', 'Star')}${btn('hide', 'eye', 'Hide')}`}`;
  const cur = () => CAD.conversations.find((c) => c.id === st.sel);

  // ---- accounts ----
  const meter = (l) => `<span class="mt">${T.bar(l)}${T.pc(l)}</span>`;
  const limit = (a, x) => `<div class="lm"><b>${x.name}</b>${T.pc(x.l)}${T.bar(x.l)}<small>${resets(x.l)}</small><small class="r">${x.l?.left ? `${x.l.left} left` : ''}</small></div>`;
  const limits = (a) => Say.limits(a).map((x) => limit(a, x)).join('') || '<p class="empty">Signed out. Reconnect with the same account to see its limits.</p>';
  const act = (a, cls = '') => (a.state === 'active' ? btn('open', 'terminal', 'Open Claude', cls || 'pri') : a.state === 'ready' ? `<button class="btn ${cls}" data-switch="${a.id}">${icon('swap')}Use</button>` : btn('reconnect', 'key', 'Reconnect', cls));
  const next = (a) => [a.session, a.week].filter(Boolean).sort((p, q) => p.end - q.end)[0];
  /** cols: name state session week next act */
  function accounts({ list = CAD.accounts, cols = ['name', 'state', 'session', 'week', 'next', 'act'], pick = true } = {}) {
    const H1 = { name: 'Account', state: 'State', session: 'Session, 5 hours', week: 'Week, 7 days', next: 'Next reset', act: '' };
    const cell = (a, k) => {
      if (k === 'name') return `<td class="a-name">${pick ? `<button data-pick="${a.id}" data-fid="a-${a.id}"><b>${esc(a.name)}</b></button>` : `<b>${esc(a.name)}</b>`}<small>${esc(a.email)}</small></td>`;
      if (k === 'state') return `<td class="a-state">${T.state(a)}<small>${a.plan}</small></td>`;
      if (k === 'act') return `<td class="r a-act">${act(a)}</td>`;
      if (a.state === 'disconnected') return k === 'session' ? '<td class="mut" colspan="2">Token expired or signed out</td>' : k === 'next' ? '<td class="a-next"></td>' : '';
      if (k === 'next') return `<td class="a-next"><span class="mono">${next(a).left}</span><small>${next(a) === a.session ? 'session' : 'week'}, ${next(a).resets.replace(' · ', ' ')}</small></td>`;
      return `<td class="a-lim">${meter(a[k])}</td>`;
    };
    return `<table class="tb ac"><thead><tr>${cols.map((k) => `<th class="a-${k}">${H1[k]}</th>`).join('')}</tr></thead><tbody>${list.map((a) => `<tr data-key="a-${a.id}" ${pick ? `data-pick="${a.id}"` : ''} class="${a.state === 'active' ? 'use' : ''} ${pick && a.id === st.pick ? 'on' : ''}">${cols.map((k) => cell(a, k)).join('')}</tr>`).join('')}</tbody></table>`;
  }
  const vault = (a) => `<dl class="facts"><dt>Email</dt><dd>${esc(a.email)}</dd><dt>Plan</dt><dd>${a.plan}</dd><dt>Token vault</dt><dd class="fx"><code>${esc(tailPath(a.vault, 1))}</code><button class="btn icon" data-act="path" title="Copy path" aria-label="Copy path">${icon('copy')}</button></dd></dl>`;
  const history = (a) => `<div class="hh2"><h3>Limit history</h3><div class="seg" role="group">${[['24h', 'Session, 24 h'], ['7d', 'Week, 7 d']].map(([k, l]) => `<button data-set="range:${k}" data-fid="h-${k}" aria-pressed="${st.range === k}">${l}</button>`).join('')}</div></div><div class="hbox">${T.history([a.id], st.range)}</div>`;

  /** What the owner should act on, straight from states the app already has (≥ 80%, signed out, folder missing). */
  function attention() {
    const out = [];
    for (const a of CAD.accounts) {
      if (a.state === 'disconnected') out.push(['bad', 'key', `${a.name} is signed out`, 'Its token expired. Log in again with the same account.', btn('reconnect', '', 'Reconnect')]);
      for (const x of Say.limits(a)) if (x.l && x.l.percent >= 80) out.push(['warn', 'alert', `${a.name}: ${x.name.toLowerCase()} at ${x.l.percent}%`, `${resets(x.l)}, ${x.l.left} left`, `<button class="btn" data-pick="${a.id}">View account</button>`]);
    }
    for (const p of CAD.projects) if (p.missing) out.push(['bad', 'folder', `${p.name}: folder missing`, `${p.path} moved or was deleted`, btn('edit', '', 'Fix the path')]);
    return out;
  }
  // ---- usage ----
  const totals = () => CAD.usage.windows.map((w) => `<div><small>${w.label}</small><b class="num">${w.total}</b><small>${w.sessions} sessions, ${w.responses} responses</small></div>`).join('');
  const models = () => `<table class="tb"><thead><tr><th>Model, 7 days</th><th class="r">Share</th><th class="r">Tokens</th></tr></thead><tbody>${CAD.usage.byModel.map((m) => `<tr><td>${m.model.replace('claude-', '')}</td><td class="mono r">${m.share}%</td><td class="mono r">${m.value}</td></tr>`).join('')}</tbody></table>`;
  const today = () => `<table class="tb"><thead><tr><th>Today</th><th class="r">Tokens</th></tr></thead><tbody>${CAD.usage.todayParts.map((p) => `<tr><td>${p.label}</td><td class="mono r">${p.value}</td></tr>`).join('')}</tbody></table>`;
  const advice = (p) => `<table class="tb adv"><thead><tr><th>What used your limit, ${p.label.toLowerCase()}</th><th class="r">Share</th></tr></thead><tbody>${p.tips.map((t) => `<tr><td>${esc(t.text)}<small>${esc(t.detail)}</small></td><td class="mono r">${t.percent}%</td></tr>`).join('')}${p.top.flatMap((g) => g.items.map(([n, v]) => `<tr><td>${esc(n)}<small>${g.kind}</small></td><td class="mono r">${v}%</td></tr>`)).join('')}</tbody></table>`;
  const log = (n) => `<table class="tb lg"><tbody>${T.LOG.filter((l) => st.kind === 'all' || l.kind === st.kind).slice(0, n).map((l) => `<tr><td class="mono mut">${l.when}</td><td>${l.what}</td><td class="mut">${l.on}</td></tr>`).join('')}</tbody></table>`;

  // ---- behaviour ----
  let cfg, last, busy = false, overlayWas = false;
  const $ = (id) => document.getElementById(id);
  /** Redraws the page in place: keeps scroll and focus, moves table rows to their new position. */
  function update(fn) {
    const old = new Map([...document.querySelectorAll('#main tr[data-key]')].map((r) => [r.dataset.key, r.getBoundingClientRect().top]));
    const sc = [...document.querySelectorAll('[data-keep]')].map((e) => [e.dataset.keep, e.scrollTop]), f = document.activeElement?.dataset?.fid, pos = document.activeElement?.selectionStart;
    fn?.();
    paint();
    for (const [k, y] of sc) { const e = document.querySelector(`[data-keep="${k}"]`); if (e) e.scrollTop = y; }
    if (f) { const e = document.querySelector(`[data-fid="${f}"]`); e?.focus({ preventScroll: true }); if (f === 'q') e?.setSelectionRange(pos, pos); }
    if (Motion.on()) document.querySelectorAll('#main tr[data-key]').forEach((r) => { const y = old.get(r.dataset.key), n = r.getBoundingClientRect().top; if (n > innerHeight) return; if (y === undefined) r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); else if (Math.abs(y - n) > 1) r.animate([{ transform: `translateY(${y - n}px)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
  }
  const DRAWN = ['home', 'accounts', 'projects', 'conversations', 'usage'];
  const page = () => (DRAWN.includes(last.base) ? last.base : 'home');
  function paint() { cfg.shell({ ...last, page: page() }); $('main').innerHTML = cfg.pages[page()](); document.body.dataset.page = page(); cfg.after?.(page()); }
  function mount(c) {
    cfg = c;
    Object.assign(st, c.state || {});
    let prev = null;
    Mock.onChange((s) => {
      Quiet.cancel();
      const was = last;
      last = s;
      $('overlay').innerHTML = '';
      if (page() === 'conversations' && !st.sel) st.sel = 'c1';
      if (prev === page() && was && was.view === s.view && !busy) update(); else paint();
      if (prev !== page()) {
        document.querySelectorAll('[data-keep], #main').forEach((e) => (e.scrollTop = 0));
        if (Motion.on()) document.querySelectorAll('#main [data-in]').forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: Math.min(i, 8) * 45, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
      }
      prev = page(); busy = false;
      if (!DRAWN.includes(s.base) && s.route === s.base) Motion.toast('This screen follows once you pick a direction');
      const over = ['switch', 'command'].includes(s.route);
      if (s.route === 'switch') { $('overlay').innerHTML = `<div class="veil" data-close></div>${cfg.dialog(T.swap())}`; T.wireSwap(document.querySelector('.dlg')); }
      if (s.route === 'command') Quiet.command($('overlay'));
      document.querySelectorAll('body > :not(#overlay):not(script):not(#toast)').forEach((e) => (e.inert = over));
      overlayWas = over;
    });
    Mock.start();
  }
  const sw = CAD.switchTo;
  CAD.switchTo = (id) => { sw(id); if (st.pick) st.pick = id; busy = true; };

  addEventListener('click', (e) => {
    const q = (x) => e.target.closest(x);
    if (!q('#main, #bar, #side')) return;
    let b;
    if ((b = q('[data-open]'))) { st.sel = b.dataset.open; Mock.go('conversations'); }
    else if ((b = q('[data-later]'))) T.later(b.dataset.later);
    else if ((b = q('[data-sort]'))) { const k = b.dataset.sort; update(() => { st.dir = st.sort === k ? -st.dir : k === 't' || k === 'turns' ? -1 : 1; st.sort = k; }); }
    else if ((b = q('[data-set]'))) { const [k, v] = b.dataset.set.split(':'); update(() => { st[k] = v; }); }
    else if ((b = q('[data-group]'))) update(() => { st.closed[b.dataset.group] = !st.closed[b.dataset.group]; });
    else if (q('[data-reset]')) update(() => Object.assign(st, { q: '', filter: 'all', project: 'all' }));
    else if (q('[data-unselect]')) update(() => { st.sel = null; st.pick = null; });
    else if (q('.btn, [data-go], [data-act], [data-switch], [data-theme-toggle], input, select, a') && !q('[data-pick].btn')) return;
    else if ((b = q('[data-pick]'))) { const id = b.dataset.pick; if (page() !== 'accounts') { st.pick = id; Mock.go('accounts'); } else update(() => { st.pick = id; }); }
    else if ((b = q('[data-row]'))) { const id = b.dataset.row; if (cfg.openOn?.includes(page())) { st.sel = id; Mock.go('conversations'); } else update(() => { st.sel = id; }); }
    else if ((b = q('[data-project]'))) { const id = b.dataset.project; if (page() === 'projects') update(() => { st.project = st.project === id && id !== 'all' ? 'all' : id; }); else { st.project = id; Mock.go('projects'); } }
  });
  addEventListener('dblclick', (e) => { const r = e.target.closest('#main [data-row]'); if (r && !e.target.closest('.btn')) { st.sel = r.dataset.row; Mock.go('conversations'); } });
  addEventListener('change', (e) => { if (e.target.matches('[data-project-select]')) update(() => { st.project = e.target.value; }); });
  addEventListener('input', (e) => { if (e.target.matches('[data-q]')) update(() => { st.q = e.target.value; }); });
  addEventListener('keydown', (e) => {
    if (overlayWas || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('select')) return;
    const typing = e.target.closest('input'), d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (d && !e.target.closest('.reading, [role=separator]')) {
      const all = [...document.querySelectorAll('#main tbody :is(button[data-row], button[data-pick])')].filter((x) => x.offsetParent);
      if (!all.length) return;
      e.preventDefault();
      const cur1 = all.findIndex((x) => x === document.activeElement || x.closest('tr').classList.contains('on')), n = all[(cur1 + d + all.length) % all.length], fid = n.dataset.fid;
      if (typing || !cfg.openOn?.includes(page())) { if (n.dataset.row) update(() => { st.sel = n.dataset.row; }); else update(() => { st.pick = n.dataset.pick; }); }
      if (!typing) document.querySelector(`[data-fid="${fid}"]`)?.focus();
      return;
    }
    if (typing) { if (e.key === 'Escape') e.target.blur(); return; }
    if (e.key === '/') { const i = document.querySelector('[data-q]'); if (i) { e.preventDefault(); i.focus(); } }
    if (e.key === 'Escape' && (st.sel || st.pick) && page() !== 'conversations') update(() => { st.sel = null; st.pick = null; });
    const nav = ['home', 'accounts', 'projects', 'usage'][+e.key - 1];
    if (nav) Mock.go(nav);
  });
  let rz, wide = innerWidth;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (last && innerWidth !== wide) { wide = innerWidth; update(); } }, 80); });
  /** Tools at the right of a top bar. */
  const tools = (s) => `<button class="btn icon" data-act="settings" aria-label="Terminal settings" title="Terminal settings">${icon('sliders')}</button><button class="btn icon" data-theme-toggle aria-label="Light or dark" title="Light or dark">${icon(s.resolved === 'dark' ? 'sun' : 'moon')}</button><button class="btn icon" data-later="Lock screen" aria-label="Lock" title="Lock">${icon('lock')}</button>`;
  const find = (label = 'Search') => `<button class="find" data-go="command">${icon('search')}<span>${label}</span><kbd>Ctrl K</kbd></button>`;
  const read = (s) => `<span class="read1">${s.view === 'loading' ? `Limits from ${CAD.staleAt}, updating…` : `Limits read ${CAD.fetchedAt}`}</span><button class="btn icon rf" data-act="refresh" title="Read limits again" aria-label="Read limits again">${icon('refresh')}</button>`;
  window.Admin = { st, rows, running, when, sessions, filters, search, projectPick, facts, turns, sessionActs, cur, meter, limits, act, next, accounts, vault, history, attention, totals, models, today, advice, log, mount, update, tools, find, read, convsOf };
})();
