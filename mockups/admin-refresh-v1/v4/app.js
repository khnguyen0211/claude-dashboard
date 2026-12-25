// v4 Lighthouse: the sea fills the page; what you work with lies in front of it like a quay.
(function () {
  const home = (s, locked) => `<div class="hm on-scene ${locked ? 'locked' : ''}"><div class="stage" data-scene></div>${Bits.top(locked)}<div class="sky">${Bits.time()}${locked ? `<div class="enter">${Bits.unlock()}${Bits.apps(true)}</div>` : ''}</div>${locked ? '' : `<div class="quay"><div class="berth a">${Bits.inUse()}${Bits.apps(false)}</div><div class="berth b">${Bits.others()}</div><div class="berth c">${Bits.recent(Bits.tall() ? 6 : Bits.few(5))}</div></div>`}</div>`;
  App.mount({ home, ...Frames.sheet(), scene: Lighthouse });
})();
