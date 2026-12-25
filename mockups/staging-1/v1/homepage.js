// v1 "TTY" — the homepage "/" in its two states. Round 4 (owner, 22/11/2026: "time is secondary, the apps matter";
// then "the lower half feels empty; the lock screen too"):
//  · `start` (unlocked): a compact `time` strip, then the launcher like tmux `choose-tree`: `workspace` menu on the
//    left (brand + one row per app, rows share the height; j/k move, enter / number / click opens) and on the right a
//    LIVE MINIATURE of the real window that [enter] opens (0:sys for Claude Management, 2:projects for Projects), so
//    the right half is the actual page, never a second copy of its data. Not-built apps preview "soon", no figures.
//  · `lock` (locked): nothing to manage yet and no account data before Windows Hello, so time is the focus — the big
//    dot-matrix clock, date, part of day and the 6 elapsed readouts — over one login bar (brand · login · unlock).
// Every time figure comes from TimeFacts (shared/time-facts.js); tick() updates them each second.
(function () {
  const { esc, active } = H;
  const { pane, key } = TTY;

  /* 5×7 dot-matrix glyphs (1 = lit cell) */
  const GLYPH = {
    0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'], 1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'], 3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], 5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], 7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], 9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  };
  const cells = (ch) => GLYPH[ch].join('').split('').map((b) => `<i${b === '1' ? ' class="on"' : ''}></i>`).join('');
  const digit = (ch, pos) => `<span class="dm-d" data-pos="${pos}" data-ch="${ch}">${cells(ch)}</span>`;
  const colon = '<span class="dm-c"><i></i><i></i><i class="on"></i><i></i><i class="on"></i><i></i><i></i></span>';
  const matrix = (t) => `<div class="dm" role="img" aria-label="${t.hh}:${t.mm}:${t.ss}"><span class="dm-hm">${digit(t.hh[0], 'h1')}${digit(t.hh[1], 'h2')}${colon}${digit(t.mm[0], 'm1')}${digit(t.mm[1], 'm2')}</span><span class="dm-s">${digit(t.ss[0], 's1')}${digit(t.ss[1], 's2')}</span></div>`;

  /* ----- unit cells: each readout's meter counts in the period's own unit (5 min, hour, day, month) ----- */
  function unitSpec(kind, t) {
    return {
      hour: { n: 12, cur: Math.floor(t.m / 5), frac: ((t.m % 5) * 60 + t.s) / 300, unit: '5 min' },
      day: { n: 24, cur: t.h, frac: t.m / 60, unit: 'hour' },
      week: { n: 7, cur: t.week.dayIndex - 1, frac: t.day.pct / 100, unit: 'day' },
      month: { n: t.month.days, cur: t.month.day - 1, frac: t.day.pct / 100, unit: 'day' },
      quarter: { n: 3, cur: t.monthIndex - (t.quarter.q - 1) * 3, frac: t.month.pct / 100, unit: 'month' },
      year: { n: 12, cur: t.monthIndex, frac: t.month.pct / 100, unit: 'month' },
    }[kind];
  }
  const LAST = {}; // last html per unit meter, so tick() repaints only on a change
  function units(kind, t) {
    const u = unitSpec(kind, t);
    const w = Math.round(u.frac * 8) / 8;
    let c = '';
    for (let i = 0; i < u.n; i++) c += i < u.cur ? '<i class="f"></i>' : i === u.cur ? `<i class="now" style="--w:${w}"></i>` : '<i></i>';
    return `<span class="um-c" style="--n:${u.n}" title="1 cell = 1 ${u.unit}">${c}</span>`;
  }

  /* ----- time: readouts, the "when" block, the strip (unlocked) and the hero (locked) ----- */
  function readouts(t) {
    const rows = [
      ['hour', t.hour.pct, `<b data-t="hourLeft">${t.hour.left}</b> left`, 'hourPct'],
      ['day', t.day.pct, `<b data-t="dayLeft">${t.day.left}</b> left`, 'dayPct'],
      ['week', t.week.pct, `W${t.week.iso} · <b>${t.week.left}</b>`, 'weekPct'],
      ['month', t.month.pct, `${t.mon} ${t.month.day}/${t.month.days} · <b>${t.month.daysLeft}d</b>`, 'monthPct'],
      ['quarter', t.quarter.pct, `Q${t.quarter.q} · <b>${t.quarter.daysLeft}d</b> left`, 'quarterPct'],
      ['year', t.year.pct, `day ${t.year.day}/${t.year.days}`, 'yearPct'],
    ];
    return `<div class="prog">${rows.map(([n, p, d, k]) => `<div class="pg"><div class="pg-h"><span class="pg-l">${n}</span><span class="pg-v"><span data-count data-t="${k}">${p.toFixed(1)}</span><small>%</small></span></div><div class="um" data-um="${n}" aria-hidden="true">${(LAST[n] = units(n, t))}</div><span class="pg-d">${d}</span></div>`).join('')}</div>`;
  }
  const when = (t) => `<div class="hs-when"><div class="wd" data-t="weekday">${esc(t.weekday)}</div><div class="dt">${t.dom} ${esc(t.monthName)} ${t.yearNum}</div>
      <div class="pd"><span class="chip">${icon('clock')}<span data-t="period">${t.period.label.toLowerCase()}</span></span><span><span data-t="pleft">${t.period.left}</span> left</span><span class="ix"><span class="dim">·</span> W${t.week.iso} · Q${t.quarter.q} · day ${t.year.day}/${t.year.days}</span></div></div>`;
  function timePane(t, big) {
    const body = `<div class="${big ? 'hb' : 'hs'}">${matrix(t)}${when(t)}${readouts(t)}</div>`;
    return pane({ id: 'time', title: 'time', sub: 'tty1', count: `<span data-t="iso">${t.iso}</span>`, body, cls: `hp-time ${big ? 'is-big' : ''}` });
  }

  /* ----- the launcher: apps (live ones open a window; not-built ones are "soon") ----- */
  const runs = () => CAD.conversations.filter((c) => c.running);
  function apps() {
    const a = active();
    return [
      { k: '1', name: 'Claude Management', go: 'home', win: '0:sys', page: () => SysWin.home(), sub: `${CAD.accounts.length} accounts · ${a.name} active · S ${a.session.percent}% W ${a.week.percent}%` },
      { k: '2', name: 'Projects', go: 'projects', win: '2:projects', page: () => SysWin.projects(), sub: `${CAD.projects.length} projects · ${runs().length} conversations running` },
      ...CAD.upcoming.map((u, i) => ({ k: String(3 + i), name: u.label, sub: u.note, soon: true })),
    ];
  }
  let sel = 0;
  function menuRows() {
    return apps()
      .map((x, i) => {
        const inner = `<span class="k"><span class="kk">${x.k}</span></span><span class="mn-t"><b>${x.name}</b><span class="mn-s">${esc(x.sub)}</span></span>${x.soon ? '<span class="soon-t">soon</span>' : `<span class="mn-go">${icon('arrowRight')}</span>`}`;
        return x.soon
          ? `<div class="mn-row soon ${i === sel ? 'cur' : ''}" data-app="${i}" aria-disabled="true">${inner}</div>`
          : `<button type="button" class="mn-row ${i === sel ? 'cur' : ''}" data-app="${i}" data-go="${x.go}">${inner}</button>`;
      })
      .join('');
  }
  function workspacePane() {
    const keys = key('j/k| move') + key('enter| open') + key('1–5| jump') + key('L| lock', 'data-go="lock"');
    return pane({ id: 'act', title: 'workspace', count: `${apps().length} apps`, body: `${Brand.lockup()}<nav class="menu" aria-label="Apps">${menuRows()}</nav>`, keys, cls: 'hp-act' });
  }

  /* ----- preview: the real window, rendered small (inert; a click opens it) ----- */
  const VW = 1440; // the miniature is laid out at this width, then scaled to the pane
  const pvSub = (x) => (x.soon ? 'soon' : `${x.win} · [enter] opens it`);
  function screen() {
    const x = apps()[sel];
    if (x.soon) return `<div class="pv-soon">${Brand.mark()}<b>${x.name}</b><span>${esc(x.sub)}</span><span class="soon-t">soon · not built yet</span></div>`;
    return `<div class="pv-screen" inert><div class="win pv-win">${x.page()}</div></div>`;
  }
  function previewPane() {
    return pane({ id: 'pv', title: 'preview', sub: `<span id="pv-name">${pvSub(apps()[sel])}</span>`, body: `<div class="pv-frame" id="pv-frame" data-open-sel title="Open">${screen()}</div>`, cls: 'hp-pv' });
  }
  /** Scale the miniature to its frame: laid out at VW px wide and as tall as the frame allows at that scale. */
  function fit() {
    const f = document.getElementById('pv-frame');
    const s = f && f.querySelector('.pv-screen');
    if (!s || !f.clientWidth) return;
    const k = f.clientWidth / VW;
    s.style.width = `${VW}px`;
    s.style.height = `${f.clientHeight / k}px`;
    s.style.transform = `scale(${k})`;
  }
  addEventListener('resize', fit);

  /* ----- locked: one login bar under the time hero ----- */
  function loginPane() {
    const body = `<div class="hm-bar">${Brand.lockup()}
      <div class="lk-col"><div class="lk-line"><span>owner@MACHINE login:</span> <b>owner</b></div><div class="lk-line"><span class="acc">❯</span> Authenticate with Windows Hello <span class="cursor" aria-hidden="true"></span></div></div>
      <div class="lk-facts"><span><span class="dim">accounts</span> ${CAD.accounts.length}</span><span><span class="dim">claude</span> ${CAD.running.length} running</span><span><span class="dim">code</span> ${esc(CAD.verifiedClaudeCode)}</span></div>
      <div class="lk-acts"><button type="button" class="btn pri" data-go="start">${icon('fingerprint')}Unlock <kbd>enter</kbd></button><button type="button" class="btn" data-act="setup">${icon('key')}Use setup code</button></div></div>`;
    return pane({ id: 'act', title: 'login', count: 'Windows Hello · this machine only', body, cls: 'hp-act' });
  }

  /* ----- page ----- */
  function page(route, theme) {
    const t = TimeFacts.now();
    const locked = route === 'lock';
    const next = theme === 'dark' ? 'light' : 'dark';
    const wins = locked ? '' : Frame.WINDOWS.slice(0, 3).map((w) => `<button type="button" class="st-w" data-go="${w.route}"><span class="n">${w.n}:</span>${w.id}</button>`).join('');
    return `<div class="homepg ${locked ? 'is-locked' : ''}">
      <header class="titlebar">${Brand.mark()}<div class="tb-t"><b>claude-account-dashboard</b><span class="sep">—</span>owner@MACHINE<span class="sep">—</span>tty1<span class="sep">—</span>claude ${esc(CAD.verifiedClaudeCode)}</div>
        <div class="tb-acts"><button type="button" class="ib" data-theme-set="${next}" aria-label="Switch to ${next} theme" title="Theme [t]">${icon(theme === 'dark' ? 'sun' : 'moon')}</button>${locked ? '' : `<button type="button" class="ib" data-go="lock" aria-label="Lock" title="Lock [L]">${icon('lock')}</button>`}</div></header>
      <main class="hp-grid">${locked ? timePane(t, true) + loginPane() : timePane(t, false) + workspacePane() + previewPane()}</main>
      <footer class="status"><div class="st-sess" title="cad">${Brand.mark()}<span class="st-sess-t">cad</span></div><nav class="st-wins" aria-label="Windows"><span class="st-w" aria-current="page"><span class="n">~:</span>home*</span>${wins}</nav>
        <div class="st-right">${locked ? '<span class="dim">locked</span>' : `<span class="who">${esc(active().email)}</span>`}${Frame.motionChip()}<span class="dim" data-t="dateShort">${esc(t.dateShort)}</span><span class="clock" data-t="time">${t.time}</span></div></footer>
    </div>`;
  }

  /** Highlight app i (menu row + preview), without repainting the page. */
  function select(i) {
    const list = apps();
    sel = (i + list.length) % list.length;
    document.querySelectorAll('.homepg .mn-row').forEach((r) => r.classList.toggle('cur', +r.dataset.app === sel));
    const f = document.getElementById('pv-frame');
    if (f) { f.innerHTML = screen(); fit(); f.classList.remove('swap'); void f.offsetWidth; f.classList.add('swap'); }
    const n = document.getElementById('pv-name');
    if (n) n.textContent = pvSub(list[sel]);
  }
  const move = (d) => select(sel + d);
  /** Open the highlighted app (live apps only). */
  function open() { const x = apps()[sel]; if (!x.soon) Mock.go(x.go); }
  addEventListener('mouseover', (e) => { const r = e.target.closest('.homepg .mn-row'); if (r && +r.dataset.app !== sel) select(+r.dataset.app); });
  addEventListener('click', (e) => { if (e.target.closest('[data-open-sel]')) open(); });

  /** Every second: clock digits (a changed digit glows once), readouts, unit cells, period. */
  function tick(t) {
    const root = document.querySelector('.homepg');
    if (!root) return;
    for (const [pos, ch] of [['h1', t.hh[0]], ['h2', t.hh[1]], ['m1', t.mm[0]], ['m2', t.mm[1]], ['s1', t.ss[0]], ['s2', t.ss[1]]]) {
      const d = root.querySelector(`.dm-d[data-pos="${pos}"]`);
      if (d && d.dataset.ch !== ch) { d.dataset.ch = ch; d.innerHTML = cells(ch); d.classList.remove('chg'); void d.offsetWidth; d.classList.add('chg'); }
    }
    const set = (k, v) => root.querySelectorAll(`[data-t="${k}"]`).forEach((el) => { if (el.textContent !== v && !el.querySelector('.mo-cr__col')) el.textContent = v; });
    set('time', t.time); set('dateShort', t.dateShort); set('iso', t.iso); set('weekday', t.weekday);
    set('period', t.period.label.toLowerCase()); set('pleft', t.period.left); set('dayLeft', t.day.left); set('hourLeft', t.hour.left);
    set('hourPct', t.hour.pct.toFixed(1)); set('dayPct', t.day.pct.toFixed(1)); set('weekPct', t.week.pct.toFixed(1)); set('monthPct', t.month.pct.toFixed(1)); set('quarterPct', t.quarter.pct.toFixed(1)); set('yearPct', t.year.pct.toFixed(1));
    root.querySelectorAll('[data-um]').forEach((el) => { const k = el.dataset.um, h = units(k, t); if (LAST[k] !== h) { LAST[k] = h; el.innerHTML = h; } });
  }

  window.Home = { page, tick, move, open, select, fit };
})();
