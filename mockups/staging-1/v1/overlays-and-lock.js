// v11 "TTY" — overlays and the lock: SWITCH (processes to close, the saga steps printed line by line on confirm,
// y/N prompt + real Cancel / Switch buttons), COMMAND (fzf finder: fuzzy match with highlighted characters, counts,
// preview), HELP (key map). The homepage / lock screen is homepage.js.
(function () {
  const { esc, active, level } = H;
  const { key, meter } = TTY;

  /* ================= switch ================= */
  const sw = { phase: 'ask', done: 0, timer: null }; // ask → running → done
  function switchOverlay() {
    const from = active(), to = H.account('personal');
    const n = CAD.running.length;
    const side = (lbl, a, note) => `<div class="tr sw-acc"><span class="dim">${lbl}</span><b>${esc(a.email)}</b><span class="dim">${esc(a.plan)}</span><span>S ${meter(a.session.percent, 8)}</span><span>W ${meter(a.week.percent, 8)}</span><span class="dim">${note}</span></div>`;
    const warn = level(to.session.percent) !== 'ok' ? `<div class="sw-warn lv-${level(to.session.percent)}">! personal session at ${to.session.percent}% · resets ${esc(to.session.resets)} (${esc(to.session.left)})</div>` : '';
    const procs = CAD.running.map((p) => `<div class="tr"><span class="acc">${p.pid}</span><span>${esc(p.kind)}</span><span>${esc(p.label)}</span><span class="r">${esc(p.since)}</span></div>`).join('');
    const steps = CAD.switchSteps
      .map((s, i) => {
        const st = sw.phase === 'ask' ? 'wait' : i < sw.done ? 'ok' : i === sw.done && sw.phase === 'running' ? 'run' : 'wait';
        const mark = st === 'ok' ? '<span class="ok">  ok  </span>' : st === 'run' ? '<span class="busy"> <span class="spin"></span>.. </span>' : '<span class="dim">      </span>';
        return `<div class="step st-${st}" data-step="${i}"><span class="br">[</span>${mark}<span class="br">]</span><span>${esc(s)}</span></div>`;
      })
      .join('');
    const prompt =
      sw.phase === 'done'
        ? `<div class="sw-prompt"><span class="acc">❯</span> switched: <b>${esc(to.email)}</b> is active · ${esc(from.name)} parked in its vault</div>`
        : sw.phase === 'running'
          ? `<div class="sw-prompt dim"><span class="acc">❯</span> switching… do not close the dashboard</div>`
          : `<div class="sw-prompt"><span class="acc">❯</span> Close ${n} processes and switch? <b>[y/N]</b> <span class="cursor" aria-hidden="true"></span></div>`;
    const btns =
      sw.phase === 'done'
        ? `<button type="button" class="btn pri" data-close-ov>Close <kbd>Esc</kbd></button>`
        : `<button type="button" class="btn" data-close-ov ${sw.phase === 'running' ? 'disabled' : ''}>Cancel <kbd>n</kbd></button><button type="button" class="btn pri" data-act="sw-go" ${sw.phase === 'running' ? 'disabled' : ''}>${icon('swap')}Switch <kbd>y</kbd></button>`;
    return `<div class="scrim" data-scrim>
      <section class="pane is-focus ovp sw" role="dialog" aria-modal="true" aria-labelledby="sw-t">
        <h2 class="pane-t"><span class="tt" id="sw-t">switch ${esc(from.id)} → ${esc(to.id)}</span><span class="tn">${sw.phase === 'ask' ? `${CAD.switchSteps.length} steps` : `${sw.done}/${CAD.switchSteps.length}`}</span></h2>
        <div class="pane-b">
          <div class="tbl sw-tbl" style="--cols: 5ch minmax(0,1fr) 8ch auto auto 13ch">${side('from', from, 'to vault')}${side('to', to, 'to ~/.claude')}</div>
          ${warn}
          <div class="lbl"><b>processes to close</b> ${n}</div>
          <div class="tbl" style="--cols: 7ch 10ch minmax(0,1fr) 6ch"><div class="tr th"><span>pid</span><span>kind</span><span>cmd</span><span class="r">since</span></div>${procs}</div>
          <div class="sw-note dim">Claude desktop app stays open. Conversations, projects and settings are kept.</div>
          <div class="lbl"><b>steps</b> saga · journal</div>
          <div class="steps" aria-live="polite">${steps}</div>
          ${prompt}
        </div>
        <div class="pane-k sw-btns">${btns}</div>
      </section></div>`;
  }
  function runSwitch(rerender) {
    if (sw.phase !== 'ask') return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    sw.phase = 'running'; sw.done = 0; rerender();
    const tick = () => {
      sw.done++;
      if (sw.done >= CAD.switchSteps.length) { sw.phase = 'done'; rerender(); return; }
      rerender();
      sw.timer = setTimeout(tick, reduced ? 0 : 520);
    };
    sw.timer = setTimeout(tick, reduced ? 0 : 520);
  }
  function resetSwitch() { clearTimeout(sw.timer); sw.phase = 'ask'; sw.done = 0; }

  /* ================= command (fzf) ================= */
  const fz = { q: 're', sel: 0, items: null };
  function items() {
    if (fz.items) return fz.items;
    const acts = [
      ['switch to personal', 'switch', null, 'Closes 3 processes, moves tokens'],
      ['switch to team', 'switch', null, 'Closes 3 processes, moves tokens'],
      ['start session side', null, 'start', 'side has no 5-hour window yet'],
      ['reconnect lab', null, 'reconnect', 'lab is disconnected'],
      ['refresh /usage all accounts', null, 'refresh', `last fetched ${CAD.fetchedAt}`],
      ['connect account', null, 'connect', 'log in a new Claude account'],
      ['open claude in sample-app', null, 'open', H.project('sample-app').path],
      ['resume c1 in sample-app', null, 'resume', H.conversation('c1').title],
      ['add project', null, 'add', 'pick a folder'],
      ['lock', 'lock', null, 'Windows Hello to unlock'],
      ['home', 'start', null, 'homepage: time + workspace'],
    ].map(([text, go, act, meta]) => ({ kind: 'act', text, go, act, meta }));
    const wins = [
      ['0:sys home', 'home'], ['1:accounts', 'accounts'], ['2:projects', 'projects'], ['3:usage', 'usage'],
      ['4:sample-app conversations', 'conversations'], ['4:sample-app source', 'source'], ['4:sample-app harness', 'harness'],
    ].map(([text, go]) => ({ kind: 'win', text, go, meta: 'window' }));
    const prj = CAD.projects.map((p) => ({ kind: 'prj', text: p.name, go: 'conversations', meta: p.path, p }));
    const cnv = CAD.conversations.map((c) => ({ kind: 'cnv', text: c.title, go: 'conversations', meta: `${c.project} · ${c.day} ${c.at}`, c }));
    fz.items = [...acts, ...wins, ...prj, ...cnv];
    return fz.items;
  }
  /** Subsequence match → { score, idx } or null; bonus for consecutive chars and word starts. */
  function match(text, q) {
    if (!q) return { score: 0, idx: [] };
    const t = text.toLowerCase(), s = q.toLowerCase().replace(/\s+/g, '');
    const idx = [];
    let j = 0, score = 0, prev = -2;
    for (let i = 0; i < t.length && j < s.length; i++) {
      if (t[i] === s[j]) {
        idx.push(i);
        score += 1 + (i === prev + 1 ? 3 : 0) + (i === 0 || /[\s/:·-]/.test(t[i - 1]) ? 2 : 0);
        prev = i; j++;
      }
    }
    return j === s.length ? { score: score - idx[0] * 0.05, idx } : null;
  }
  function results() {
    const all = items();
    return all
      .map((it, order) => ({ it, order, m: match(it.text, fz.q) }))
      .filter((r) => r.m)
      .sort((a, b) => (fz.q ? b.m.score - a.m.score : 0) || a.order - b.order);
  }
  const hl = (text, idx) => [...text].map((ch, i) => (idx.includes(i) ? `<mark>${esc(ch)}</mark>` : esc(ch))).join('');
  function fzList() {
    const rs = results();
    fz.sel = Math.min(fz.sel, Math.max(rs.length - 1, 0));
    const rows = rs
      .slice(0, 60)
      .map((r, i) => `<button type="button" class="fz-r ${i === fz.sel ? 'cur' : ''}" data-fz="${i}" ${r.it.go ? `data-go="${r.it.go}"` : `data-act="${r.it.act}"`}><span class="fz-k k-${r.it.kind}">${r.it.kind}</span><span class="fz-t">${hl(r.it.text, r.m.idx)}</span><span class="fz-m dim">${esc(r.it.meta)}</span></button>`)
      .join('');
    return { rows: rows || '<div class="fz-none dim">no match</div>', count: `${rs.length}/${items().length}`, cur: rs[fz.sel] };
  }
  function fzPreview(r) {
    if (!r) return '<div class="dim">nothing selected</div>';
    const it = r.it;
    const kv = (k, v) => `<div class="kv"><span class="dim">${k}</span><span>${v}</span></div>`;
    if (it.kind === 'cnv') {
      const c = it.c;
      return `<div class="pv-t">${esc(c.title)}</div>${kv('project', esc(c.project))}${kv('branch', `<span class="path">${esc(c.branch)}</span>`)}${kv('last', `${esc(c.day)} ${esc(c.at)}`)}${kv('turns', c.turns)}${kv('source', esc(c.source))}${kv('via', esc(c.via))}${kv('state', c.running ? '<span class="run"><span class="dot"></span>running</span>' : 'idle')}<div class="pv-k">${key('enter| read')}${key('ctrl-r| resume')}</div>`;
    }
    if (it.kind === 'prj') {
      const p = it.p;
      return `<div class="pv-t">${esc(p.name)}</div>${kv('path', `<span class="${p.missing ? 'st-dis' : 'path'}">${esc(p.path)}</span>`)}${kv('branch', p.branch ? `<span class="path">${esc(p.branch)}</span>` : '--')}${kv('last', esc(p.last))}${kv('running', p.running)}${kv('convs', H.convsOf(p.id).length)}<div class="pv-k">${key('enter| conversations')}${key('ctrl-o| open claude here')}</div>`;
    }
    if (it.kind === 'win') return `<div class="pv-t">${esc(it.text)}</div>${kv('kind', 'window')}<div class="pv-k">${key('enter| go')}</div>`;
    return `<div class="pv-t">${esc(it.text)}</div>${kv('does', esc(it.meta))}<div class="pv-k">${key('enter| run')}</div>`;
  }
  function commandOverlay() {
    const l = fzList();
    return `<div class="scrim" data-scrim>
      <section class="pane is-focus ovp fz" role="dialog" aria-modal="true" aria-label="Finder">
        <h2 class="pane-t"><span class="tt">find</span><span class="tn">actions · windows · projects · conversations</span></h2>
        <div class="fz-body">
          <div class="fz-main">
            <label class="fz-in"><span class="acc">&gt;</span><input id="fz-q" value="${esc(fz.q)}" autocomplete="off" spellcheck="false" aria-label="Fuzzy find" /><span class="fz-c dim" id="fz-c">${l.count}</span></label>
            <div class="fz-list" id="fz-list" role="listbox">${l.rows}</div>
          </div>
          <aside class="fz-pv" id="fz-pv" aria-label="Preview">${fzPreview(l.cur)}</aside>
        </div>
        <div class="pane-k">${key('↑↓| move')}${key('enter| go')}${key('esc| close', 'data-close-ov')}<span class="sp">fuzzy · ${items().length} entries</span></div>
      </section></div>`;
  }
  function fzUpdate() {
    const l = fzList();
    document.getElementById('fz-list').innerHTML = l.rows;
    document.getElementById('fz-c').textContent = l.count;
    document.getElementById('fz-pv').innerHTML = fzPreview(l.cur);
    document.querySelector('.fz-r.cur')?.scrollIntoView({ block: 'nearest' });
  }

  /* ================= help ================= */
  function helpOverlay() {
    const rows = [
      ['0–4', 'go to window'], ['Ctrl K  /  :', 'finder'], ['s', 'switch account'], ['j / k', 'move cursor'], ['enter', 'details / open'],
      ['n', 'new session (no window yet)'], ['r', 'reconnect / resume'], ['o', 'open claude here'], ['f', 'fork from turn'], ['t', 'theme'], ['← ↑ → ↓', 'move focus between panes'], ['shift + arrows', 'scroll the focused pane'], ['m', 'live signals on / off'], ['~', 'homepage'], ['L', 'lock'], ['Esc', 'close overlay'],
    ];
    return `<div class="scrim" data-scrim><section class="pane is-focus ovp help" role="dialog" aria-modal="true" aria-label="Keys">
      <h2 class="pane-t"><span class="tt">keys</span></h2>
      <div class="pane-b"><div class="tbl" style="--cols: 14ch minmax(0,1fr)">${rows.map(([k, d]) => `<div class="tr"><b class="acc">${esc(k)}</b><span>${esc(d)}</span></div>`).join('')}</div></div>
      <div class="pane-k">${key('esc| close', 'data-close-ov')}</div></section></div>`;
  }

  window.Over = { switchOverlay, runSwitch, resetSwitch, commandOverlay, fzUpdate, fz, results, helpOverlay, sw };
})();
