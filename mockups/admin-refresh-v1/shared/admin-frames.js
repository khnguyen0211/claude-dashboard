// Admin frames and pages of v4–v8: the two layouts the owner liked in the first batch (v1 "sheet", v3 "rail"), now opening on
// the scene of the homepage. Frames.sheet() / Frames.rail() → { frame, pages } for App.mount. Each version brings its own look.
(function () {
  const { esc } = H, { h, go, btn } = P;
  const recent = (n) => [...CAD.conversations].sort((x, y) => y.t - x.t).slice(0, n);

  /** The account in use beside a slice of the homepage's scene. */
  function hero() {
    const a = H.active();
    return `<section class="hero use" data-in><div class="hero-s" data-scene="band"></div><div class="hero-t"><div class="hero-n"><small>${_('In use on this machine', 'Đang dùng cho cả máy')}</small><h2>${esc(a.name)}</h2><span class="mut">${esc(a.email)}, ${a.plan}</span></div><div class="lims">${P.limitsOf(a).slice(0, 2).map(P.limit).join('')}</div><div class="hero-a">${btn('open', 'terminal', _('Open Claude', 'Mở Claude'), 'pri')}${btn('resume', 'play', _('Resume', 'Tiếp tục'))}</div></div></section>`;
  }

  function sheet() {
    function frame(page, body) {
      const a = H.active(), on = page === 'conversations' ? 'projects' : page, hot = P.attention().length;
      return `<div class="app"><aside><button class="brand" data-go="start">${Brand.mark()}<b>Workspace</b></button><nav aria-label="Menu">${P.MENU().map(([r, ic, l]) => `<button data-go="${r}" title="${l}" ${r === on ? 'aria-current="page"' : ''}>${r === on ? '<i class="ind" data-flip="nav"></i>' : ''}${icon(ic)}<span>${l}</span>${r === 'home' && hot ? `<em>${hot}</em>` : ''}</button>`).join('')}</nav>
        <span class="sp"></span><button class="cur use" data-pick="${a.id}"><small>${_('In use', 'Đang dùng')}</small><b>${esc(a.name)}</b>${P.pair(a)}</button></aside>
        <main class="sheet"><header class="hbar"><h1>${P.title(page)}</h1><span class="sp"></span>${P.search()}${P.readAt()}${P.tools(false)}</header><div class="page p-${page}" data-keep="page">${body}</div></main></div>`;
    }

    const pages = {
      home: () => `${hero()}<div class="trio"><section data-in>${h(_('Needs attention', 'Cần chú ý'), `<span class="mut">${P.attention().length}</span>`)}${P.attentionList()}</section><section data-in>${h(_('Other accounts', 'Account khác'), go('accounts', _('Manage', 'Quản lý')))}${P.accountsTable(CAD.accounts.filter((x) => x !== H.active()), { reset: false })}</section></div><section class="after" data-in>${h(_('Recent conversations', 'Conversation gần đây'), go('projects', _('All', 'Tất cả')), _(`${P.running().length} running`, `${P.running().length} đang chạy`))}${P.sessions({ list: recent(innerHeight > 1000 ? 8 : 6), cols: ['mark', 'title', 'project', 'branch', 'turns', 't', 'act'] })}</section>`,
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
    return { frame, pages };
  }

  function rail() {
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
      home: () => `${hero()}<div class="lead"><section data-in>${h(_('Needs attention', 'Cần chú ý'))}${P.attentionList()}</section><section class="toks" data-in>${h('Token', go('usage', _('Details', 'Chi tiết')))}<div class="t3">${P.totals()}</div></section></div><section class="flow" data-in>${h('Conversations', `${btn('open', 'plus', _('New', 'Mới'), 'pri')}`, _(`${P.running().length} running`, `${P.running().length} đang chạy`))}${byDay(recent(innerHeight > 1000 ? 13 : 7))}</section>`,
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
    return { frame, pages };
  }
  window.Frames = { sheet, rail };
})();
