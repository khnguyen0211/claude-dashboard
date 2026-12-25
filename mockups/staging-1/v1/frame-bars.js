// v11 "TTY" — the three fixed bars of the session: the title row (machine, ~/.claude, Claude Code version, theme,
// lock), the ":" command line (opens the fzf finder, prints short messages) and the tmux status line (session,
// numbered windows, active account limits, fetched time, ticking clock). `~:home` leads back to the homepage "/";
// motionChip() shows / toggles the live signals ([m]).
(function () {
  const { esc, active } = H;
  const { key, ui } = TTY;

  // window list; route of each window (4:sample-app holds conversations / source / harness)
  const WINDOWS = [
    { n: 0, id: 'sys', route: 'home', routes: ['home'] },
    { n: 1, id: 'accounts', route: 'accounts', routes: ['accounts'] },
    { n: 2, id: 'projects', route: 'projects', routes: ['projects'] },
    { n: 3, id: 'usage', route: 'usage', routes: ['usage'] },
    { n: 4, id: 'sample-app', route: 'conversations', routes: ['conversations', 'source', 'harness'] },
  ];
  const winOf = (route) => WINDOWS.find((w) => w.routes.includes(route)) || WINDOWS[0];

  function titlebar(theme) {
    const next = theme === 'dark' ? 'light' : 'dark';
    return `${Brand.mark()}<div class="tb-t"><b>claude-account-dashboard</b><span class="sep">—</span>owner@MACHINE<span class="sep">—</span><span class="path">${esc(CAD.machine)}</span><span class="sep">—</span>claude ${esc(CAD.verifiedClaudeCode)}</div>
      <div class="tb-acts">
        <button type="button" class="ib" data-theme-set="${next}" aria-label="Switch to ${next} theme" title="Theme [t]">${icon(theme === 'dark' ? 'sun' : 'moon')}</button>
        <button type="button" class="ib" data-go="lock" aria-label="Lock" title="Lock [L]">${icon('lock')}</button>
      </div>`;
  }

  function cmdline() {
    const body = ui.msg ? `<span class="msg">${esc(ui.msg)}</span>` : `<span class="ph">find a project, conversation or action</span><span class="cursor" aria-hidden="true"></span>`;
    return `<button type="button" class="cmd-p" data-go="command" aria-label="Open the finder (Ctrl K)"><span class="colon">:</span>${body}</button>
      <div class="cmd-hints">${key('?| help', 'data-act="help"')}${key('s|witch', 'data-go="switch"')}${key('o|pen', 'data-act="open"')}${key('/| find', 'data-go="command"')}${key('L| lock', 'data-go="lock"')}</div>`;
  }

  function status(route) {
    const a = active();
    const cur = winOf(route);
    const wins = WINDOWS.map((w) => `<button type="button" class="st-w" data-go="${w.route}" ${w === cur ? 'aria-current="page"' : ''}><span class="n">${w.n}:</span>${w.id}${w === cur ? '*' : ''}</button>`).join('');
    const soon = CAD.upcoming
      .filter((u) => u.id !== 'terminal')
      .map((u, i) => `<span class="st-w soon" title="${esc(u.note)}"><span class="n">${5 + i}:</span>${u.id}<i>soon</i></span>`)
      .join('');
    return `<div class="st-sess" title="cad">${Brand.mark()}<span class="st-sess-t">cad</span></div>
      <nav class="st-wins" aria-label="Windows"><button type="button" class="st-w" data-go="start" title="Homepage"><span class="n">~:</span>home</button>${wins}${soon}</nav>
      <div class="st-right">
        <span class="who">${esc(a.email)}</span>
        <span class="lim">S <b class="lv-${H.level(a.session.percent)}">${a.session.percent}%</b><span class="dim">↻${esc(a.session.resets)}</span> W <b class="lv-${H.level(a.week.percent)}">${a.week.percent}%</b></span>
        <span class="fetched">fetched ${esc(CAD.fetchedAt)}<span class="upd"> · <span class="spin"></span> updating…</span></span>
        ${motionChip()}<span class="clock" id="clock">${TimeFacts.now().time}</span>
      </div>`;
  }

  /** The live signals' state + toggle, shown in every status line. */
  function motionChip() {
    const off = document.documentElement.dataset.live === 'off';
    return `<button type="button" class="mot" data-act="motion" aria-pressed="${!off}" title="Live signals on / off [m]"><i></i><span class="mk">m</span>${off ? 'still' : 'live'}</button>`;
  }

  window.Frame = { WINDOWS, winOf, titlebar, cmdline, status, motionChip };
})();
