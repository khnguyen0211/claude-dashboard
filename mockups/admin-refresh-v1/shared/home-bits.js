// Small blocks the homepages of v4–v8 arrange in their own way. Nothing about accounts is rendered while locked.
// Exposes window.Bits.
(function () {
  const { esc } = H, { btn } = P;
  const top = (locked) => `<header class="top">${Brand.mark()}<b>Workspace</b><span class="sp"></span>${locked ? '' : P.search()}${P.tools(locked)}</header>`;
  const time = (cls = '') => { const t = Time.facts(); return `<div class="time ${cls}">${P.clock()}<p class="date"><b>${Fmt.long(t.date)}</b><span>${t.hello}</span></p></div>`; };
  const progress = () => { const t = Time.facts(); return `<dl class="prog" data-in>${[[_('Day', 'Ngày'), `${t.day}%`], [_('Week', 'Tuần'), t.week], [_('Month', 'Tháng'), `${t.month}%`], [_('Year', 'Năm'), `${t.doy}/${t.days}`]].map(([l, v]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl>`; };
  const APPS = [['home', 'users', 'Claude Management'], ['projects', 'folder', 'Projects'], ['usage', 'chart', 'Usage']];
  const apps = (locked) => `<nav class="apps" aria-label="${_('Open', 'Mở')}">${APPS.map(([r, ic, l], i) => `<button data-in ${locked ? `data-unlock="${r}"` : `data-go="${r}"`}>${icon(ic)}<b>${l}</b>${locked ? icon('lock', 'end') : `<kbd>${i ? i + 2 : 1}</kbd>`}</button>`).join('')}</nav>`;
  const unlock = () => `<button class="hello-key" data-in data-unlock="start">${icon('fingerprint')}<span data-hello>${_('Unlock with Windows Hello', 'Mở khoá bằng Windows Hello')}</span></button>`;
  function inUse({ big = true } = {}) {
    const a = H.active();
    return `<section class="inuse use" data-in><header><div><small>${_('In use on this machine', 'Đang dùng cho cả máy')}</small><h2>${esc(a.name)}</h2><span class="mut">${esc(a.email)}</span></div>${btn('open', 'terminal', _('Open Claude', 'Mở Claude'), 'pri')}</header>${big ? `<div class="two">${P.limitsOf(a).slice(0, 2).map(P.limit).join('')}</div>` : P.pair(a)}</section>`;
  }
  const others = () => `<section class="others" data-in><header><h2>${_('Other accounts', 'Account khác')}</h2></header><ul>${CAD.accounts.filter((x) => x.state !== 'active').map((x) => `<li><button class="nm" data-pick="${x.id}">${esc(x.name)}</button>${x.state === 'disconnected' ? `${P.state(x)}${btn('reconnect', '', _('Reconnect', 'Kết nối lại'), 'sm')}` : `<span class="ab">${P.bar(x.week)}${P.pc(x.week)}</span><button class="btn sm" data-use="${x.id}"><span>${_('Use', 'Dùng')}</span></button>`}</li>`).join('')}</ul></section>`;
  const recent = (n) => `<section class="recent" data-in><header><h2>${_('Continue', 'Tiếp tục')}</h2><span class="mut">${_(`${P.running().length} running`, `${P.running().length} đang chạy`)}</span></header><ul>${[...CAD.conversations].sort((x, y) => y.t - x.t).slice(0, n).map((c) => `<li>${P.mark(c)}<button class="nm" data-row="${c.id}">${esc(c.title)}</button><time>${Fmt.when(c.t)}</time></li>`).join('')}</ul></section>`;
  const tall = () => innerHeight > 1000, few = (n) => (innerHeight < 820 ? n - 2 : n);
  window.Bits = { top, time, progress, apps, unlock, inUse, others, recent, tall, few };
})();
