// v5 House: the picture IS the list of accounts. Each room carries its name and figures; press a room to use that account.
(function () {
  const { esc } = H;
  const rooms = () => CAD.accounts.map((a, i) => `<button class="room ${a.state}" data-room="${a.id}" style="--c:${House.tint[i]}" ${a.state === 'ready' ? `data-use="${a.id}"` : `data-pick="${a.id}"`} title="${a.state === 'ready' ? _('Use this account', 'Dùng account này') : a.email}"><b>${esc(a.name)}</b>${a.state === 'disconnected' ? `<span>${_('Signed out', 'Mất kết nối')}</span>` : `<span>${P.NAME().week} ${a.week.percent}%</span>`}</button>`).join('');
  const home = (s, locked) => `<div class="hm ${locked ? 'locked' : ''}">${Bits.top(locked)}<div class="desk">${Bits.time()}${locked ? `<div class="enter">${Bits.unlock()}${Bits.apps(true)}</div>${Bits.progress()}` : `${Bits.inUse()}${Bits.apps(false)}${Bits.recent(Bits.tall() ? 7 : Bits.few(5))}`}</div><div class="plot-h"><div class="stage" data-scene></div>${locked ? '' : rooms()}</div></div>`;
  App.mount({ home, ...Frames.rail(), scene: House });
})();
