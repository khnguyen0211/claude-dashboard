// v1 Daylight: the homepage is a room lit by the real hour; the admin pages are one sheet lying on the same wall.
(function () {
  const { esc } = H, { h, go, btn } = P;

  // ---- homepage ----
  function app(route, ic, name, right, body, key) {
    return `<section class="door" data-in><header><button class="open" data-go="${route}">${icon(ic)}<span>${name}</span>${icon('arrowRight', 'arr')}</button><span class="sp"></span>${right}<kbd>${key}</kbd></header>${body}</section>`;
  }
  const progress = (t) => `<ul class="when">${[[_('Day', 'Ngày'), t.day, `${t.day}%`], [_('Week', 'Tuần'), t.weekPct, t.week], [_('Month', 'Tháng'), t.month, `${t.month}%`], [_('Year', 'Năm'), t.year, `${t.doy}/${t.days}`]].map(([l, v, x]) => `<li><span>${l}</span><b>${x}</b><i style="--v:${v}%"></i></li>`).join('')}</ul>`;
  function home(s, locked) {
    const t = Time.facts(), a = H.active(), others = CAD.accounts.filter((x) => x !== a), hot = P.attention().length;
    const time = `<div class="time"><p class="hello">${t.hello}</p>${P.clock()}<p class="date">${Fmt.long(t.date)}</p>${progress(t)}</div>`;
    const doors = locked
      ? `<div class="keys" data-in><button class="hello-key" data-unlock="start">${icon('fingerprint')}<span data-hello>${_('Unlock with Windows Hello', 'Mở khoá bằng Windows Hello')}</span></button><div class="names">${[['home', 'users', 'Claude Management'], ['projects', 'folder', 'Projects']].map(([r, ic, l]) => `<button data-unlock="${r}">${icon(ic)}<span>${l}</span>${icon('lock', 'lk-ic')}</button>`).join('')}</div></div>`
      : `<div class="doors">${app('home', 'users', 'Claude Management', hot ? `<button class="need" data-go="home">${icon('alert')}${_(`${hot} need attention`, `${hot} mục cần chú ý`)}</button>` : '', `<div class="inuse use"><div class="who1"><small>${_('In use on this machine', 'Đang dùng cho cả máy')}</small><b>${esc(a.name)}</b><span>${esc(a.email)}</span>${btn('open', 'terminal', _('Open Claude', 'Mở Claude'), 'pri')}</div>${P.limitsOf(a).slice(0, 2).map(P.limit).join('')}</div><ul class="rest">${others.map((x) => `<li><button class="nm" data-pick="${x.id}">${esc(x.name)}</button>${x.state === 'disconnected' ? P.state(x) : P.pair(x)}</li>`).join('')}</ul>`, 1)}
        ${app('projects', 'folder', 'Projects', `<span class="mut">${_(`${P.running().length} running`, `${P.running().length} đang chạy`)}</span>`, P.sessions({ list: [...CAD.conversations].sort((x, y) => y.t - x.t).slice(0, innerHeight > 1000 ? 9 : 6), cols: ['mark', 'title', 'project', 't'] }), 3)}</div>`;
    return `<div class="hm ${locked ? 'locked' : ''}"><header class="top">${Brand.mark()}<b>Workspace</b><span class="sp"></span>${P.tools(locked)}</header><div class="view">${time}<div class="scene" data-scene data-flip="scene"></div></div>${doors}</div>`;
  }

  // ---- admin frame: menu on the wall, one sheet ----
  function frame(page, body) {
    const a = H.active(), on = page === 'conversations' ? 'projects' : page, hot = P.attention().length;
    return `<div class="app"><aside><button class="brand" data-go="start">${Brand.mark()}<b>Workspace</b></button><nav aria-label="Menu">${P.MENU().map(([r, ic, l]) => `<button data-go="${r}" title="${l}" ${r === on ? 'aria-current="page"' : ''}>${r === on ? '<i class="ind" data-flip="nav"></i>' : ''}${icon(ic)}<span>${l}</span>${r === 'home' && hot ? `<em>${hot}</em>` : ''}</button>`).join('')}</nav>
      <span class="sp"></span><button class="cur use" data-pick="${a.id}"><small>${_('In use', 'Đang dùng')}</small><b>${esc(a.name)}</b>${P.pair(a)}</button></aside>
      <main class="sheet"><header class="hbar"><h1>${P.title(page)}</h1><span class="sp"></span>${P.search()}${P.readAt()}${P.tools(false)}</header><div class="page p-${page}" data-keep="page">${body}</div></main></div>`;
  }

  // ---- pages ----
  const pages = {
    home() {
      const a = H.active(), list = [...CAD.conversations].sort((x, y) => y.t - x.t).slice(0, innerHeight > 1000 ? 9 : 6);
      return `<div class="lead"><section class="now use" data-in><div class="nowh"><div><small>${_('In use on this machine', 'Đang dùng cho cả máy')}</small><h2>${esc(a.name)}</h2><span class="mut">${esc(a.email)}, ${a.plan}</span></div><span class="sp"></span>${btn('resume', 'play', _('Resume', 'Tiếp tục'))}${btn('open', 'terminal', _('Open Claude', 'Mở Claude'), 'pri')}</div><div class="lims">${P.limits(a)}</div></section>
        <section class="todo" data-in>${h(_('Needs attention', 'Cần chú ý'), `<span class="mut">${P.attention().length}</span>`)}${P.attentionList()}</section></div>
        <div class="duo"><section data-in>${h(_('Other accounts', 'Account khác'), go('accounts', _('Manage', 'Quản lý')))}${P.accountsTable(CAD.accounts.filter((x) => x !== a), { reset: false })}</section>
        <section data-in>${h(_('Recent', 'Gần đây'), go('projects', _('All', 'Tất cả')), _(`${P.running().length} running`, `${P.running().length} đang chạy`))}${P.sessions({ list })}</section></div>`;
    },
    accounts() {
      const a = H.account(P.st.pick) || H.active(), set = (t, sub, body) => `<section class="set"><div><h2>${t}</h2><p class="mut">${sub}</p></div><div>${body}</div></section>`;
      return `<div class="split"><section class="list" data-in>${CAD.accounts.map((x) => `<button class="ac1 ${x.state}" data-pick="${x.id}" ${x === a ? 'aria-current="true"' : ''}>${x === a ? '<i class="ind" data-flip="acc"></i>' : ''}<b>${esc(x.name)}</b>${P.state(x)}${x.state === 'disconnected' ? `<small>${esc(x.email)}</small>` : P.pair(x)}</button>`).join('')}${btn('connect', 'plus', _('Connect an account', 'Kết nối account'), 'ghost')}</section>
        <div class="detail ${a.state === 'active' ? 'use' : ''}" data-in><header class="dh"><div><h2>${esc(a.name)}</h2><span class="mut">${esc(a.email)}, ${a.plan}</span></div><span class="sp"></span>${a.state === 'ready' && !a.session ? btn('start', 'bolt', _('Start session', 'Bắt đầu phiên')) : ''}${P.act(a, a.state === 'ready' ? 'pri' : '')}</header>
        ${set(_('Limits', 'Hạn mức'), _('From /usage, claude.ai included', 'Từ /usage, gồm cả claude.ai'), `<div class="lims">${P.limits(a)}</div>`)}
        ${a.state === 'disconnected' ? '' : set(_('History', 'Lịch sử'), P.rangeSeg(), `<div class="hbox">${Hist.chart(a.id, P.st.range)}</div>`)}
        ${set(_('Token vault', 'Kho token'), _('Where the token rests', 'Nơi cất token khi không dùng'), `<div class="path"><code>${esc(a.vault)}</code>${P.iconBtn('data-act="path"', 'copy', _('Copy path', 'Copy đường dẫn'))}</div>`)}
        ${set(_('Sign out or remove', 'Đăng xuất hoặc xoá'), _('Asks for Windows Hello', 'Cần Windows Hello'), `<div class="acts">${a.state === 'disconnected' ? '' : btn('logout', 'logout', _('Sign out', 'Đăng xuất'))}${btn('remove', 'x', _('Remove', 'Xoá'), 'dng')}</div>`)}</div></div>`;
    },
    projects: () => `<div class="tools" data-in>${P.filters()}<span class="sp"></span>${btn('add', 'folder', _('Add project', 'Thêm project'))}${btn('open', 'plus', _('New conversation', 'Conversation mới'), 'pri')}</div><section data-in>${P.sessions({ grouped: true, sortable: true, cols: ['mark', 'title', 'branch', 'turns', 'source', 't', 'act'] })}</section>`,
    conversations() {
      const c = P.conv();
      return `<header class="dh" data-in><button class="btn ico" data-go="projects" aria-label="Projects" title="Projects">${icon('arrowLeft')}</button><h2>${esc(c.title)}</h2>${c.running ? `<span class="stt active"><i></i>${_('Running', 'Đang chạy')}</span>` : ''}<span class="sp"></span>${P.turnActs()}</header><div class="read2"><section data-in>${P.turns(c)}</section><aside class="side" data-in>${P.facts(c)}</aside></div>`;
    },
    usage: () => `<div class="tots" data-in>${P.totals()}</div><section data-in>${h(_('Tokens a day', 'Token mỗi ngày'), '', _('Millions, without cache reads', 'Triệu token, không tính cache read'))}<div class="dbox">${P.days()}</div></section><div class="tri"><section data-in>${h('Model', '', _('7 days', '7 ngày'))}${P.models()}<div class="gap"></div>${h(_('Today', 'Hôm nay'))}${P.parts()}</section><section data-in>${h(_('Using your limit, 24 h', 'Ngốn hạn mức, 24 giờ'))}${P.tips(0)}</section><section data-in>${h(_('Using your limit, 7 days', 'Ngốn hạn mức, 7 ngày'))}${P.tips(1)}</section></div>`,
  };
  App.mount({ home, frame, pages, scene: Room });
})();
