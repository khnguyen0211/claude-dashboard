// v8 After rain: a wall with one large window. The hour stands on the glass while locked; afterwards the glass is the view and the
// wall beside it carries the work.
(function () {
  const home = (s, locked) => `<div class="hm ${locked ? 'locked' : ''}">${Bits.top(locked)}<div class="frame" data-flip="frame"><div class="stage" data-scene></div></div><div class="wall">${Bits.time()}${locked ? `<div class="enter">${Bits.unlock()}${Bits.apps(true)}</div>${Bits.progress()}` : `${Bits.inUse()}${Bits.others()}${Bits.recent(Bits.tall() ? 7 : Bits.few(4))}${Bits.apps(false)}`}</div></div>`;
  App.mount({ home, ...Frames.sheet(), scene: Glass });
})();
