// v3 Ridgeline: the homepage is the day itself: what to open, what comes next, what happened, under a landscape of tokens.
// Admin pages: a narrow rail, the accounts always beside the work, conversations read by day.
(function () {
  const { esc } = H, { h, go, btn } = P;
  const recent = (n) => [...CAD.conversations].sort((x, y) => y.t - x.t).slice(0, n);

  function home(s, locked) {
    const t = Time.facts(), a = H.active(), label = _('Tokens by hour, last 14 days', 'Token theo giờ, 14 ngày qua');
    const apps = [['home', 'users', 'Claude Management'], ['projects', 'folder', 'Projects'], ['usage', 'chart', 'Usage']];
    const time = `<div class="time" data-in>${P.clock()}<div class="dt"><b>${Fmt.long(t.date)}</b><span class="mut">${t.hello}</span></div><span class="sp"></span><dl class="prog">${[[_('Day', 'Ngày'), `${t.day}%`], [_('Week', 'Tuần'), t.week], [_('Month', 'Tháng'), `${t.month}%`], [_('Year', 'Năm'), `${t.doy}/${t.days}`]].map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl></div>`;
    const axis = `<div class="axis"><div>${[0, 3, 6, 9, 12, 15, 18, 21].map((x) => `<span style="left:${(x / 24) * 100}%">${String(x).padStart(2, '0')}</span>`).join('')}</div></div>`;
    const keys = apps.map(([r, ic, l]) => `<button class="key" ${locked ? `data-unlock="${r}"` : `data-go="${r}"`}>${icon(ic)}<b>${l}</b>${locked ? icon('lock', 'end') : ''}</button>`).join('');
    const body = locked
      ? `<div class="gate" data-in><button class="hello-key" data-unlock="start">${icon('fingerprint')}<span data-hello>${_('Unlock with Windows Hello', 'Mở khoá bằng Windows Hello')}</span></button><div class="keys">${keys}</div></div>`
      : `<div class="day"><section class="use" data-in>${h(_('In use', 'Đang dùng'))}<div class="me"><div><b>${esc(a.name)}</b><span class="mut">${esc(a.email)}</span></div>${btn('open', 'terminal', _('Open Claude', 'Mở Claude'), 'pri')}</div>${P.pair(a)}<div class="keys">${keys}</div></section>
        <section data-in>${h(_('Next resets', 'Sắp reset'))}<ol class="ev">${next().slice(0, 5).map((e) => `<li><time>${Time.dayDiff(e.t) ? `${Fmt.axis(e.t).split(' ')[0]} ` : ''}${Fmt.hm(e.t)}</time><button class="nm" data-pick="${e.a.id}">${`${esc(e.a.name)}, ${e.n}`}</button><span class="${e.lv}">${e.p}%</span><small data-left="${e.t}">${Fmt.left(e.t)}</small></li>`).join('')}</ol></section>
        <section data-in>${h(_('Today so far', 'Hôm nay đến giờ'), go('projects', _('Conversations', 'Conversation')))}<ol class="ev past">${Hist.log().slice(0, 5).map((e) => `<li><time>${Fmt.hm(e.t)}</time><span class="wt">${icon(e.kind)}${e.what}</span><span class="mut">${esc(e.on)}</span></li>`).join('')}</ol></section></div>`;
    return `<div class="hm ${locked ? 'locked' : ''}"><header class="top">${Brand.mark()}<b>Workspace</b><span class="sp"></span>${locked ? '' : P.search()}${P.tools(locked)}</header>${time}<div class="world"><div class="scene" data-scene></div>${locked ? '' : `<p class="legend" data-ridge="${label}">${label}</p>`}</div>${axis}${body}</div>`;
  }
  /** Coming limit resets, soonest first. */
  const next = () => CAD.accounts.flatMap((a) => ['session', 'week'].filter((k) => a[k]).map((k) => ({ a, t: a[k].end, n: P.NAME()[k].toLowerCase(), p: a[k].percent, lv: H.level(a[k].percent) }))).sort((x, y) => x.t - y.t);

  // ---- frame: rail | accounts | page ----
  function frame(page, body) {
    const on = page === 'conversations' ? 'projects' : page, hot = P.attention().length, list = CAD.accounts.toSorted((x, y) => (y.state === 'active') - (x.state === 'active'));
    return `<div class="app"><aside class="rail"><button class="brand" data-go="start" aria-label="Workspace" title="Workspace">${Brand.mark()}</button><nav aria-label="Menu">${P.MENU().map(([r, ic, l]) => `<button data-go="${r}" ${r === on ? 'aria-current="page"' : ''}>${r === on ? '<i class="ind" data-flip="nav"></i>' : ''}${icon(ic)}<span>${l}</span>${r === 'home' && hot ? `<em aria-label="${hot}"></em>` : ''}</button>`).join('')}</nav></aside>
      <aside class="acts1"><header><b>${_('Accounts', 'Accounts')}</b><span class="sp"></span>${P.readAt()}</header>${list.map((a) => `<div class="a1 ${a.state === 'active' ? 'use' : ''}" data-key="s-${a.id}" ${a.id === P.st.pick && page === 'accounts' ? 'aria-current="true"' : ''}><div class="a1h"><button class="nm" data-pick="${a.id}">${esc(a.name)}</button>${a.state === 'active' ? P.state(a) : a.state === 'ready' ? `<button class="btn sm" data-use="${a.id}"><span>${_('Use', 'Dùng')}</span></button>` : btn('reconnect', '', _('Reconnect', 'Kết nối lại'), 'sm')}</div>${a.state === 'disconnected' ? `<small>${_('Token expired', 'Token hết hạn')}</small>` : P.pair(a)}</div>`).join('')}<button class="btn ghost" data-act="connect">${icon('plus')}<span>${_('Connect an account', 'Kết nối account')}</span></button></aside>
      <main><header class="hbar"><h1>${P.title(page)}</h1><span class="sp"></span>${P.search()}${P.tools(false)}</header><div class="page p-${page}" data-keep="page">${body}</div></main></div>`;
  }

  /** Conversations read by day, like the agenda of the homepage. */
  function byDay(list) {
    const groups = [];
    for (const c of list) { const g = Fmt.group(c.t); if (groups.at(-1)?.g !== g) groups.push({ g, l: [] }); groups.at(-1).l.push(c); }
    return groups.map(({ g, l }) => `<div class="dayg"><h3>${g}</h3><ul>${l.map((c) => `<li class="cv" data-row="${c.id}"><time>${Fmt.hm(c.t)}</time>${P.mark(c)}<div><button class="nm" data-row="${c.id}">${esc(c.title)}</button><small>${c.project}, ${c.branch}</small></div><span class="mut">${_(`${c.turns} turns`, `${c.turns} lượt`)}</span>${btn('resume', '', _('Resume', 'Tiếp tục'), 'sm')}</li>`).join('')}</ul></div>`).join('');
  }
  const pages = {
    home: () => `<div class="lead"><section data-in>${h(_('Needs attention', 'Cần chú ý'))}${P.attentionList()}</section><section class="toks" data-in>${h('Token', go('usage', _('Details', 'Chi tiết')))}<div class="t3">${P.totals()}</div></section></div><section class="flow" data-in>${h('Conversations', `${btn('open', 'plus', _('New', 'Mới'), 'pri')}`, _(`${P.running().length} running`, `${P.running().length} đang chạy`))}${byDay(recent(innerHeight > 1000 ? 13 : 8))}</section>`,
    accounts() {
      const a = H.account(P.st.pick) || H.active();
      return `<div class="${a.state === 'active' ? 'use' : ''}"><header class="dh" data-in><div><h2>${esc(a.name)}</h2><span class="mut">${esc(a.email)}, ${a.plan}</span></div>${P.state(a)}<span class="sp"></span>${a.state === 'ready' && !a.session ? btn('start', 'bolt', _('Start session', 'Bắt đầu phiên')) : ''}${P.act(a, a.state === 'ready' ? 'pri' : '')}</header>
        <div class="lims" data-in>${P.limits(a)}</div>${a.state === 'disconnected' ? '' : `<section class="card" data-in>${h(_('Limit history', 'Lịch sử hạn mức'), P.rangeSeg())}<div class="hbox">${Hist.chart(a.id, P.st.range)}</div></section>`}
        <div class="duo"><section class="card" data-in>${h(_('Token vault', 'Kho token'))}<div class="path"><code>${esc(a.vault)}</code>${P.iconBtn('data-act="path"', 'copy', _('Copy path', 'Copy đường dẫn'))}</div></section><section class="card" data-in>${h(_('Sign out or remove', 'Đăng xuất hoặc xoá'))}<div class="path">${a.state === 'disconnected' ? '' : btn('logout', 'logout', _('Sign out', 'Đăng xuất'))}${btn('remove', 'x', _('Remove', 'Xoá'), 'dng')}<span class="mut">${_('Asks for Windows Hello', 'Cần Windows Hello')}</span></div></section></div></div>`;
    },
    projects: () => `<div class="tools" data-in>${P.filters()}<span class="sp"></span>${btn('add', 'folder', _('Add project', 'Thêm project'))}${btn('open', 'plus', _('New conversation', 'Conversation mới'), 'pri')}</div><section class="card" data-in>${P.sessions({ grouped: true, sortable: true, cols: ['mark', 'title', 'branch', 'turns', 't', 'act'] })}</section>`,
    conversations() {
      const c = P.conv();
      return `<header class="dh conv" data-in><div><button class="lk" data-go="projects">Projects</button><h2>${esc(c.title)}</h2><p class="mut">${c.project}, <code>${c.branch}</code>, ${_(`${c.turns} turns`, `${c.turns} lượt`)}, ${c.source}</p></div><span class="sp"></span>${P.turnActs()}</header><section class="card reading" data-in>${P.turns(c)}</section>`;
    },
    usage: () => `<div class="t3 card" data-in>${P.totals()}</div><section class="card" data-in>${h(_('Tokens a day', 'Token mỗi ngày'), '', _('Millions, without cache reads', 'Triệu token, không tính cache read'))}<div class="dbox">${P.days()}</div></section><div class="duo"><section class="card" data-in>${h('Model', '', _('7 days', '7 ngày'))}${P.models()}</section><section class="card" data-in>${h(_('Today', 'Hôm nay'))}${P.parts()}</section><section class="card" data-in>${h(_('Using your limit, 24 h', 'Ngốn hạn mức, 24 giờ'))}${P.tips(0)}</section><section class="card" data-in>${h(_('Using your limit, 7 days', 'Ngốn hạn mức, 7 ngày'))}${P.tips(1)}</section></div>`,
  };
  App.mount({ home, frame, pages, scene: Ridges });
})();
