// v6 Bay: everything stands on one middle axis: the hour, the sun, the way through the cliffs, then a sheet of paper to work on.
(function () {
  const home = (s, locked) => `<div class="hm on-scene ${locked ? 'locked' : ''}"><div class="stage" data-scene></div>${Bits.top(locked)}<div class="axis1">${Bits.time()}${locked ? '' : `<p class="fleet" data-in>${_(`${P.running().length} sessions at sea`, `${P.running().length} session đang chạy`)}</p>`}</div>${locked ? `<div class="enter">${Bits.unlock()}${Bits.apps(true)}</div>` : `<div class="shore"><div class="col">${Bits.inUse()}</div><div class="col">${Bits.others()}</div><div class="col">${Bits.recent(Bits.tall() ? 6 : 4)}</div>${Bits.apps(false)}</div>`}</div>`;
  Bay.clear = () => { let e = document.querySelector('.axis1 .date'), y = e ? e.offsetHeight : 0; for (; e && !e.matches('.hm'); e = e.offsetParent) y += e.offsetTop; return y; };
  Bay.shore = () => document.querySelector('.shore')?.offsetTop;
  App.mount({ home, ...Frames.sheet(), scene: Bay });
})();
