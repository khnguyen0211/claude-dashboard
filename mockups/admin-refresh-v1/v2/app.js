// v2 Meridian: the homepage is one instrument between what you open (left) and what resets next (right).
// Admin pages: menu across the top, every account in one table first.
(function () {
  const { esc } = H, { h, go, btn } = P;
  const recent = (n) => [...CAD.conversations].sort((x, y) => y.t - x.t).slice(0, n);

  function home(s, locked) {
    const t = Time.facts(), a = H.active(), apps = [['home', 'users', 'Claude Management', _('Accounts, limits, tokens', 'Account, hạn mức, token')], ['projects', 'folder', 'Projects', _('Conversations by folder', 'Conversation theo thư mục')], ['usage', 'chart', 'Usage', _('What used your tokens', 'Token đã dùng vào đâu')]];
    const open = apps.map(([r, ic, l, d], i) => `<button class="go" data-in ${locked ? `data-unlock="${r}"` : `data-go="${r}"`}>${icon(ic)}<span><b>${l}</b><small>${d}</small></span>${locked ? icon('lock', 'end') : `<kbd>${i ? i + 2 : 1}</kbd>`}</button>`).join('');
    const facts = `<dl class="along">${[[_('Day', 'Ngày'), `${t.day}%`], [_('Week', 'Tuần'), t.week], [_('Month', 'Tháng'), `${t.month}%`], [_('Year', 'Năm'), `${t.doy}/${t.days}`]].map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
    const right = locked ? `<div class="gate"><button class="hello-key" data-unlock="start">${icon('fingerprint')}<span data-hello>${_('Unlock with Windows Hello', 'Mở khoá bằng Windows Hello')}</span></button></div>`
      : `<h2 data-in>${_('Next resets', 'Sắp reset')}</h2><ol class="pins">${Instrument.pins().slice(0, innerHeight > 1000 ? 7 : 6).map((p) => `<li data-in><button data-pin="${p.a.id}-${p.k}" data-pick="${p.a.id}"><i class="${p.l.percent >= 95 ? 'bad' : p.l.percent >= 80 ? 'warn' : p.a.state}"></i><b>${esc(p.a.name)}</b><span class="mut">${P.NAME()[p.k]} ${p.l.percent}%</span><span class="lt" data-left="${p.l.end}">${Fmt.left(p.l.end)}</span></button></li>`).join('')}</ol>`;
    return `<div class="hm ${locked ? 'locked' : ''}"><header class="top">${Brand.mark()}<b>Workspace</b><span class="sp"></span>${locked ? '' : P.search()}${P.tools(locked)}</header>
      <section class="lefts"><p class="hello" data-in>${t.hello}</p>${locked ? '' : `<div class="card use" data-in><small>${_('In use on this machine', 'Đang dùng cho cả máy')}</small><b>${esc(a.name)}</b><span class="mut">${esc(a.email)}</span>${P.pair(a)}${btn('open', 'terminal', _('Open Claude', 'Mở Claude'), 'pri')}</div>`}<div class="gos">${open}</div></section>
      <section class="mid"><div class="stage" data-scene></div><div class="core">${P.clock()}<p class="date">${Fmt.weekday(t.date)}</p><p class="date mut">${Fmt.dayMonth(t.date)}</p></div></section>
      <section class="rights">${right}${facts}</section></div>`;
  }

  function frame(page, body) {
    const a = H.active(), on = page === 'conversations' ? 'projects' : page, hot = P.attention().length;
    return `<div class="app"><header class="mast"><button class="brand" data-go="start" aria-label="Workspace" title="Workspace">${Brand.mark()}</button><nav aria-label="Menu">${P.MENU().map(([r, ic, l]) => `<button data-go="${r}" ${r === on ? 'aria-current="page"' : ''}>${icon(ic)}<span>${l}</span>${r === 'home' && hot ? `<em>${hot}</em>` : ''}${r === on ? '<i class="ind" data-flip="nav"></i>' : ''}</button>`).join('')}</nav><span class="sp"></span>
      <button class="chip use" data-pick="${a.id}"><b>${esc(a.name)}</b><span>${P.NAME().session}</span>${P.pc(a.session)}<span>${P.NAME().week}</span>${P.pc(a.week)}</button>${P.search()}${P.tools(false)}</header><main class="page p-${page}" data-keep="page">${body}</main></div>`;
  }

  const pages = {
    home() {
      return `<section class="pan" data-in>${h(_('Accounts', 'Accounts'), P.readAt(), _('One account for the whole machine', 'Một account cho cả máy'))}${P.accountsTable(CAD.accounts.toSorted((x, y) => (y.state === 'active') - (x.state === 'active')))}</section>
        <div class="duo"><section class="pan" data-in>${h(_('Recent conversations', 'Conversation gần đây'), go('projects', _('All', 'Tất cả')), _(`${P.running().length} running`, `${P.running().length} đang chạy`))}${P.sessions({ list: recent(innerHeight > 1000 ? 10 : 6), cols: ['mark', 'title', 'project', 't', 'act'] })}</section><section class="pan" data-in>${h(_('Needs attention', 'Cần chú ý'))}${P.attentionList()}</section></div>`;
    },
    accounts() {
      const a = H.account(P.st.pick) || H.active();
      return `<div class="cols" data-in>${CAD.accounts.map((x) => `<button class="col1 ${x.state === 'active' ? 'use' : ''}" data-pick="${x.id}" ${x === a ? 'aria-current="true"' : ''}><b>${esc(x.name)}</b>${P.state(x)}${x.state === 'disconnected' ? '' : P.pair(x)}${x === a ? '<i class="ind" data-flip="acc"></i>' : ''}</button>`).join('')}<button class="col1 plus" data-act="connect">${icon('plus')}<span>${_('Connect', 'Kết nối')}</span></button></div>
        <section class="pan open ${a.state === 'active' ? 'use' : ''}" data-in><header class="dh"><div><h2>${esc(a.name)}</h2><span class="mut">${esc(a.email)}, ${a.plan}</span></div><span class="sp"></span>${a.state === 'ready' && !a.session ? btn('start', 'bolt', _('Start session', 'Bắt đầu phiên')) : ''}${a.state === 'disconnected' ? '' : btn('logout', 'logout', _('Sign out', 'Đăng xuất'))}${btn('remove', '', _('Remove', 'Xoá'), 'dng')}${P.act(a, a.state === 'ready' ? 'pri' : '')}</header>
        <div class="two"><div class="lims">${P.limits(a)}</div>${a.state === 'disconnected' ? '' : `<div>${h(_('Limit history', 'Lịch sử hạn mức'), P.rangeSeg())}<div class="hbox">${Hist.chart(a.id, P.st.range)}</div></div>`}</div>
        <footer class="path"><span class="mut">${_('Token vault', 'Kho token')}</span><code>${esc(a.vault)}</code>${P.iconBtn('data-act="path"', 'copy', _('Copy path', 'Copy đường dẫn'))}</footer></section>`;
    },
    projects: () => `<div class="tools" data-in>${P.filters()}<span class="sp"></span>${btn('add', 'folder', _('Add project', 'Thêm project'))}${btn('open', 'plus', _('New conversation', 'Conversation mới'), 'pri')}</div><section class="pan" data-in>${P.sessions({ grouped: true, sortable: true, cols: ['mark', 'title', 'branch', 'turns', 'source', 't', 'act'] })}</section>`,
    conversations() {
      const c = P.conv();
      return `<div class="read2"><aside class="pan side" data-in><button class="btn ghost sm" data-go="projects">${icon('arrowLeft')}<span>Projects</span></button><h2>${esc(c.title)}</h2>${c.running ? `<span class="stt active"><i></i>${_('Running', 'Đang chạy')}</span>` : ''}<div class="acts">${P.turnActs()}</div>${P.facts(c)}</aside><section class="pan" data-in>${P.turns(c)}</section></div>`;
    },
    usage: () => `<div class="use2"><section class="pan tots" data-in>${P.totals()}</section><section class="pan" data-in>${h(_('Tokens a day', 'Token mỗi ngày'), '', _('Millions, without cache reads', 'Triệu token, không tính cache read'))}<div class="dbox">${P.days()}</div></section></div><div class="tri"><section class="pan" data-in>${h('Model', '', _('7 days', '7 ngày'))}${P.models()}</section><section class="pan" data-in>${h(_('Today', 'Hôm nay'))}${P.parts()}</section><section class="pan" data-in>${h(_('Using your limit, 24 h', 'Ngốn hạn mức, 24 giờ'))}${P.tips(0)}</section><section class="pan" data-in>${h(_('Using your limit, 7 days', 'Ngốn hạn mức, 7 ngày'))}${P.tips(1)}</section></div>`,
  };
  App.mount({ home, frame, pages, scene: Instrument });
})();
