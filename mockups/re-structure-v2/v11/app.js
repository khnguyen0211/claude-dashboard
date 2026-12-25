// v11 Workbench: project tree | sessions table over a live preview | limits. Filter, sort and preview all work.
(function () {
  const $ = (id) => document.getElementById(id), { esc } = H, { btn, resets } = Say, T = Tool;
  const st = { project: 'all', filter: 'all', sort: 't', dir: -1, sel: 'c1', q: '', tab: 'turns' };
  const COLS = [['running', ''], ['title', 'Conversation'], ['project', 'Project'], ['branch', 'Branch'], ['turns', 'Turns'], ['source', 'Opened in'], ['t', 'Last activity']];
  let ready = false;

  function rows() {
    const q = Parts.plain(st.q);
    return CAD.conversations.filter((c) => (st.project === 'all' || c.project === st.project) && (st.filter === 'all' || (st.filter === 'running' ? c.running : c.starred)) && (!q || Parts.plain(`${c.title} ${c.project} ${c.branch}`).includes(q)))
      .sort((a, b) => (a[st.sort] > b[st.sort] ? 1 : a[st.sort] < b[st.sort] ? -1 : 0) * st.dir);
  }
  const sel = () => { const r = rows(); return r.find((c) => c.id === st.sel) || r[0]; };

  function bar(s) {
    $('bar').innerHTML = `<button class="logo" data-later="Homepage" aria-label="Homepage">${Brand.mark()}</button><nav class="crumb" aria-label="Where you are"><button data-project="all">Projects</button>${st.project === 'all' ? '' : `${icon('chevronRight')}<b>${esc(st.project)}</b>`}</nav><span class="sp"></span>
      <button class="find" data-go="command">${icon('search')}<span>Go to…</span><kbd>Ctrl K</kbd></button>${btn('open', 'plus', 'New conversation', 'pri')}<span class="sp"></span><button class="chip" data-later="Accounts"><i></i><b>${H.active().email}</b></button>
      <button class="btn icon" data-act="settings" aria-label="Terminal settings">${icon('sliders')}</button><button class="btn icon" data-theme-toggle aria-label="Light or dark">${icon(s.resolved === 'dark' ? 'sun' : 'moon')}</button><button class="btn icon" data-later="Lock screen" aria-label="Lock">${icon('lock')}</button>`;
  }
  function tree() {
    const n = (id) => CAD.conversations.filter((c) => id === 'all' || c.project === id).length, r = (id) => CAD.conversations.filter((c) => c.running && (id === 'all' || c.project === id)).length;
    const row = (id, name, sub, missing) => `<button class="tr ${st.project === id ? 'on' : ''} ${missing ? 'missing' : ''}" data-project="${id}" title="${esc(sub)}">${icon(id === 'all' ? 'layers' : st.project === id ? 'folderOpen' : 'folder')}<b>${esc(name)}</b>${missing ? '<em>missing</em>' : `${r(id) ? '<i class="live"></i>' : ''}<em>${n(id)}</em>`}</button>${id !== 'all' && st.project === id && !missing ? `<div class="kids"><p>${esc(sub)}</p><button data-later="Source">${icon('code')}Source</button><button data-later="Harness">${icon('layers')}Harness</button><button data-act="vscode">${icon('vscode')}Open in VS Code</button><button data-act="edit">${icon('sliders')}Edit project</button></div>` : ''}`;
    return `<header class="ph"><h2>Projects</h2><span class="sp"></span><button class="btn icon" data-act="add" title="Add a project" aria-label="Add a project">${icon('plus')}</button></header><div class="pb">${row('all', 'All projects', 'Every project')}${CAD.projects.map((p) => row(p.id, p.name, `${p.path}${p.branch ? `, ${p.branch}` : ''}`, p.missing)).join('')}</div>
      <header class="ph top"><h2>Processes</h2><span class="n">${CAD.conversations.some((c) => c.running) ? CAD.running.length : 0}</span></header><div class="pr">${CAD.conversations.some((c) => c.running) ? CAD.running.map((p) => `<p><i class="live"></i><b>${p.kind}</b><span class="mono">${p.pid}</span><small>${p.since}</small></p>`).join('') : '<p>None running</p>'}</div>`;
  }
  function table() {
    const list = rows(), cur = sel(), count = (f) => CAD.conversations.filter((c) => (st.project === 'all' || c.project === st.project) && (f === 'all' || (f === 'running' ? c.running : c.starred))).length;
    return `<header class="ph"><h2>Sessions</h2><div class="seg" role="group">${[['all', 'All'], ['running', 'Running'], ['starred', 'Starred']].map(([k, l]) => `<button data-filter="${k}" aria-pressed="${st.filter === k}">${l} ${count(k)}</button>`).join('')}</div><span class="sp"></span><label class="flt">${icon('filter')}<input id="q" value="${esc(st.q)}" placeholder="Filter" aria-label="Filter sessions"><kbd>/</kbd></label></header>
      <div class="pb"><table class="tb ses"><thead><tr>${COLS.map(([k, l]) => `<th class="c-${k}" ${l ? `aria-sort="${st.sort === k ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'}"` : ''}>${l ? `<button data-sort="${k}">${l}${st.sort === k ? icon('chevronDown', st.dir > 0 ? 'up' : '') : ''}</button>` : ''}</th>`).join('')}</tr></thead><tbody>${list.map((c) => `<tr class="${c === cur ? 'on' : ''}" data-row="${c.id}"><td>${c.running ? '<i class="live"></i>' : c.starred ? icon('star', 'star') : '<i class="dot"></i>'}</td><td class="c-title"><button data-row="${c.id}">${esc(c.title)}</button></td><td>${c.project}</td><td class="c-branch"><span class="br">${c.branch}</span></td><td class="mono r c-turns">${c.turns}</td><td class="c-source">${c.source}</td><td class="mono c-t">${c.day === 'Today' ? c.at : `${c.day}${c.day === 'Yesterday' ? ` ${c.at}` : ''}`}</td></tr>`).join('')}</tbody></table>${list.length ? '' : `<p class="empty">Nothing matches. <button class="lk" data-reset>Clear the filter</button></p>`}</div>`;
  }
  function preview() {
    const c = sel();
    if (!c) return '<header class="ph"><h2>Preview</h2></header><div class="pb"><p class="empty">Choose a session above.</p></div>';
    const facts = `<dl class="facts"><dt>Project</dt><dd>${c.project}</dd><dt>Branch</dt><dd class="mono">${c.branch}</dd><dt>Turns</dt><dd>${c.turns}</dd><dt>Opened in</dt><dd>${c.source}</dd><dt>Last activity</dt><dd>${c.day} ${c.at}</dd>${c.branchedFrom ? `<dt>Forked from</dt><dd>${esc(c.branchedFrom.title)}, turn ${c.branchedFrom.turn}</dd>` : ''}</dl>`;
    const body = st.tab === 'facts' ? facts : c.id === 'c1' ? `<button class="btn quiet older" data-act="refresh-older">Show ${CAD.olderTurns} earlier turns</button>${Parts.turns()}` : `${facts}<p class="empty">Turns are sampled for one conversation only. <button class="lk" data-row="c1">Open that one</button></p>`;
    return `<header class="ph"><h2 class="tt">${esc(c.title)}</h2>${c.running ? '<span class="stt run"><i></i>Running</span>' : ''}<span class="sp"></span><div class="seg" role="group"><button data-tab="turns" aria-pressed="${st.tab === 'turns'}">Turns</button><button data-tab="facts" aria-pressed="${st.tab === 'facts'}">Details</button></div>${btn('copy', 'fork', 'Fork', 'sm')}${btn('resume', 'play', 'Resume', 'pri sm')}</header><div class="pb read">${body}</div>`;
  }
  function limits() {
    const a = H.active();
    return `<header class="ph"><h2>${esc(a.name)}</h2><small>${a.plan}</small><span class="sp"></span>${T.state(a)}</header><div class="pb"><div class="use">${Say.limits(a).map((x) => `<div class="lm"><b>${x.name}</b>${T.pc(x.l)}${T.bar(x.l)}<small>${resets(x.l)}</small><small class="r">${x.l?.left ? `${x.l.left} left` : ''}</small>${x.id === 's' || x.id === 'w' ? T.spark(a.id, x.id) : ''}</div>`).join('')}<div class="acts">${btn('open', 'terminal', 'Open Claude')}${btn('logout', 'logout', 'Sign out')}</div></div>
      <header class="ph top"><h2>Other accounts</h2><span class="sp"></span><button class="btn icon" data-act="connect" title="Connect an account" aria-label="Connect an account">${icon('plus')}</button></header>${CAD.accounts.filter((x) => x !== a).map((x) => `<div class="oa"><b>${esc(x.name)}</b>${x.state === 'ready' ? `<button class="btn sm" data-switch="${x.id}">Use</button>` : btn('reconnect', '', 'Reconnect', 'sm')}${x.state === 'disconnected' ? '<small class="wide">Signed out</small>' : `<span>Session</span>${T.bar(x.session)}${T.pc(x.session)}<span>Week</span>${T.bar(x.week)}${T.pc(x.week)}`}</div>`).join('')}
      <header class="ph top"><h2>Tokens</h2><span class="sp"></span><small>today <b class="num">${CAD.usage.windows[0].total}</b></small></header><div class="tk14">${T.dayBars()}</div></div>`;
  }
  const PART = { tree, table, preview, limits };
  const draw = (...ids) => ids.forEach((id) => { $(`p-${id}`).innerHTML = PART[id](); });
  function status(s) {
    $('status').innerHTML = `<span><b>${rows().length}</b> of ${CAD.conversations.length} sessions</span><span>${s.view === 'loading' ? `Limits from ${CAD.staleAt}, updating…` : `Limits read ${CAD.fetchedAt}`}</span><button class="rf" data-act="refresh">${icon('refresh')} Read again</button><span class="sp"></span><span><kbd>↑ ↓</kbd> session</span><span><kbd>Enter</kbd> resume</span><span><kbd>/</kbd> filter</span><span><kbd>1–3</kbd> all, running, starred</span><span class="mono" data-clock>${Quiet.clock()}</span>`;
  }

  $('main').innerHTML = Object.keys(PART).map((k) => `<section class="panel" id="p-${k}" aria-label="${k}"></section>`).join('') + '<div class="grip" role="separator" aria-label="Resize preview" tabindex="0"></div>';
  let last = null;
  Mock.onChange((s) => {
    Quiet.cancel(); last = s;
    $('overlay').innerHTML = '';
    bar(s); status(s); draw('tree', 'table', 'preview', 'limits');
    if (Motion.on() && !ready) {
      document.querySelectorAll('.panel').forEach((p, i) => p.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: i * 70, fill: 'backwards' }));
      document.querySelectorAll('.ses tbody tr').forEach((r, i) => r.animate([{ opacity: 0, transform: 'translateX(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 120 + i * 28, easing: 'ease-out', fill: 'backwards' }));
    }
    ready = true;
    if (s.route === 'switch') { $('overlay').innerHTML = `<div class="veil" data-close></div><aside class="drawer" role="dialog" aria-modal="true" aria-label="Switch account"><header class="ph"><h2>Switch account</h2><span class="sp"></span><button class="btn icon" data-close aria-label="Close">${icon('x')}</button></header>${T.swap()}</aside>`; T.wireSwap(document.querySelector('.drawer')); }
    if (s.route === 'command') Quiet.command($('overlay'));
    for (const id of ['bar', 'main', 'status']) $(id).inert = ['switch', 'command'].includes(s.route);
  });

  /** Sorting and filtering move the rows to their new places instead of redrawing the list. */
  function reorder(fn) {
    const old = new Map([...document.querySelectorAll('.ses tbody tr')].map((r) => [r.dataset.row, r.getBoundingClientRect().top]));
    const prev = sel()?.id;
    fn();
    draw('table'); status(last);
    if (Motion.on()) document.querySelectorAll('.ses tbody tr').forEach((r) => { const y = old.get(r.dataset.row), n = r.getBoundingClientRect().top; if (y === undefined) r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 }); else if (y !== n) r.animate([{ transform: `translateY(${y - n}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
    if (sel()?.id !== prev) show();
  }
  function show() { draw('preview'); if (Motion.on()) $('p-preview').querySelector('.pb').animate([{ opacity: 0.2, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'ease-out' }); }
  function choose(id, focus) {
    if (!rows().some((c) => c.id === id)) Object.assign(st, { project: 'all', filter: 'all', q: '' });
    st.sel = id;
    draw('table', 'tree'); show(); bar(last);
    const r = document.querySelector(`button[data-row="${id}"]`);
    if (focus) r.focus({ preventScroll: true });
    r.scrollIntoView({ block: 'nearest' });
  }
  addEventListener('click', (e) => {
    const q = (x) => e.target.closest(x);
    let b;
    if ((b = q('[data-row]'))) choose(b.dataset.row, true);
    else if ((b = q('[data-project]'))) { reorder(() => { st.project = b.dataset.project; }); draw('tree'); bar(last); document.querySelector(`.tr[data-project="${st.project}"]`)?.focus({ preventScroll: true }); }
    else if ((b = q('[data-filter]'))) { reorder(() => { st.filter = b.dataset.filter; }); document.querySelector(`[data-filter="${st.filter}"]`).focus({ preventScroll: true }); }
    else if ((b = q('[data-sort]'))) { const k = b.dataset.sort; reorder(() => { st.dir = st.sort === k ? -st.dir : k === 't' || k === 'turns' ? -1 : 1; st.sort = k; }); document.querySelector(`[data-sort="${k}"]`).focus({ preventScroll: true }); }
    else if (q('[data-reset]')) reorder(() => { st.q = ''; st.filter = 'all'; });
    else if ((b = q('[data-tab]'))) { st.tab = b.dataset.tab; show(); }
    else if ((b = q('[data-later]'))) T.later(b.dataset.later);
  });
  addEventListener('input', (e) => { if (e.target.id !== 'q') return; const v = e.target.value; reorder(() => { st.q = v; }); const i = $('q'); i.focus(); i.setSelectionRange(v.length, v.length); });
  addEventListener('keydown', (e) => {
    if ($('overlay').childElementCount || e.ctrlKey || e.metaKey || e.altKey) return;
    const inQ = e.target.id === 'q', d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (d && !e.target.closest('.read, .grip')) { const l = rows(), i = l.indexOf(sel()); if (l.length) { e.preventDefault(); choose(l[(i + d + l.length) % l.length].id, !inQ); } return; }
    if (inQ) return;
    if (e.key === '/') { e.preventDefault(); $('q').focus(); }
    if (e.key === 'Enter' && e.target.closest('.ses')) { e.preventDefault(); Motion.toast('Resumes this conversation in a terminal'); }
    if (+e.key >= 1 && +e.key <= 3) reorder(() => { st.filter = ['all', 'running', 'starred'][e.key - 1]; });
  });
  // the line between table and preview can be dragged (or moved with the arrow keys)
  const grip = document.querySelector('.grip'), split = (v) => $('main').style.setProperty('--split', `${Math.max(22, Math.min(78, v))}%`);
  let cur = 48;
  grip.addEventListener('pointerdown', (e) => { grip.setPointerCapture(e.pointerId); const mv = (m) => { const r = $('main').getBoundingClientRect(); split((cur = ((m.clientY - r.top) / r.height) * 100)); }; grip.addEventListener('pointermove', mv); grip.addEventListener('pointerup', () => grip.removeEventListener('pointermove', mv), { once: true }); });
  grip.addEventListener('keydown', (e) => { const d = { ArrowDown: 4, ArrowUp: -4 }[e.key]; if (d) { e.preventDefault(); split((cur += d)); } });
  Mock.start();
})();
