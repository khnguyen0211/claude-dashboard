// Wording + small markup shared by v4–v6, written after the owner's review of v1–v3: labels in full words (never S / W),
// every figure next to what it means, one obvious action per state. Exposes window.Say.
(function () {
  const { esc, level } = H;
  const btn = (act, ic, label, cls = '') => `<button class="btn ${cls}" data-act="${act}">${ic ? icon(ic) : ''}${label}</button>`;
  /** <b class="fig"> with a figure that counts up to its real value */
  const pct = (l, key) => (l ? `<b class="fig ${level(l.percent)}"><span data-count="${l.percent}" data-key="${key}">${l.percent}</span>%</b>` : '<b class="fig none">Not started</b>');
  const resets = (l) => (l ? `Resets ${l.resets.replace(' · ', ', ')}` : 'No 5-hour window yet');
  const left = (l) => (l?.left ? `${l.left} left` : '');
  /** All limits of an account in reading order. */
  const limits = (a) => [{ id: 's', name: 'Session', span: '5 hours', l: a.session }, { id: 'w', name: 'Week', span: '7 days', l: a.week }, ...a.extra.map((l, i) => ({ id: `x${i}`, name: l.label.replace(' · ', ', '), span: '', l }))].filter((x) => x.l || a.state !== 'disconnected');
  const mainAction = (a, cls = 'pri') =>
    a.state === 'active' ? btn('open', 'terminal', 'Open Claude', cls)
    : a.state === 'ready' ? `<button class="btn ${cls}" data-switch="${a.id}">${icon('swap')}Use this account</button>`
    : btn('reconnect', 'key', 'Reconnect', cls);
  const moreActions = (a) => [a.state === 'active' ? btn('resume', 'play', 'Resume a session') : '', a.state === 'ready' && !a.session ? btn('start', 'bolt', 'Start session') : '', a.state === 'disconnected' ? '' : btn('logout', 'logout', 'Sign out'), btn('remove', 'x', 'Remove', 'bad')].join('');
  const time = () => {
    const t = TimeFacts.now();
    return [['Hour', t.hour.pct, `${t.hour.left} left`], ['Day', t.day.pct, `${t.day.left} left`], ['Week', t.week.pct, `week ${t.week.iso}`], ['Month', t.month.pct, `${t.month.daysLeft} days left`], ['Year', t.year.pct, `${t.year.daysLeft} days left`]].map(([name, p, note]) => ({ name, p, note }));
  };
  const when = (c) => (c.day === 'Today' ? c.at : c.day);
  const conv = (c) => `${c.turns} turns`;
  const soon = CAD.upcoming.map((u) => ({ ...u, icon: { terminal: 'terminal', handbook: 'book', backup: 'archive' }[u.id] }));
  const unsampled = '<p class="mut">Turns of this conversation are not sampled in the mockup. <button class="btn" data-conv="c1">Open the sampled one</button></p>';
  /** Bar at the right of every top bar: active account, reading time, tools. */
  const tools = (s) => {
    const a = H.active();
    return `<button class="chip" data-go="accounts" title="Active on this machine"><i></i><b>${esc(a.email)}</b></button><span class="fetched">${s.view === 'loading' ? `Figures from ${CAD.staleAt}, updating…` : `Read at ${CAD.fetchedAt}`}</span>
      <button class="btn icon rf" data-act="refresh" aria-label="Read limits again" title="Read limits again">${icon('refresh')}</button><button class="btn icon" data-go="command" aria-label="Find (Ctrl K)" title="Find (Ctrl K)">${icon('search')}</button><button class="btn icon opt" data-act="settings" aria-label="Terminal settings">${icon('sliders')}</button>
      <button class="btn icon" data-theme-toggle aria-label="Light or dark">${icon(s.resolved === 'dark' ? 'sun' : 'moon')}</button><button class="btn icon" data-go="lock" aria-label="Lock">${icon('lock')}</button>`;
  };
  const unlocking = (b) => { b.innerHTML = `${icon('fingerprint')}Waiting for Windows Hello…`; setTimeout(() => Mock.go('start'), Motion.on() ? 700 : 0); };
  // clicks every version answers the same way
  addEventListener('click', (e) => {
    const q = (x) => e.target.closest(x);
    if (q('[data-close]')) Mock.close();
    else if (q('[data-theme-toggle]')) Mock.set({ theme: document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark' });
    else if (q('[data-unlock]')) unlocking(q('[data-unlock]'));
    else if (q('.rf')) q('.rf').querySelector('svg').animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: Motion.on() ? 700 : 0, easing: 'ease-in-out' });
  });
  window.Say = { btn, pct, resets, left, limits, mainAction, moreActions, time, when, conv, soon, unsampled, tools };
})();
