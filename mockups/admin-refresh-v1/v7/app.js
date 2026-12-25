// v7 Orbit: one quiet column of work beside a planet; no cards, only light and lines.
(function () {
  const home = (s, locked) => `<div class="hm ${locked ? 'locked' : ''}"><div class="stage" data-scene></div>${Bits.top(locked)}<div class="log">${Bits.time()}${locked ? `<div class="enter">${Bits.unlock()}${Bits.apps(true)}</div>${Bits.progress()}` : `${Bits.inUse()}${Bits.recent(Bits.tall() ? 6 : Bits.few(4))}<div class="low">${Bits.others()}${Bits.apps(false)}</div>`}</div></div>`;
  Orbit.text = () => { const e = document.querySelector('.log'); return e ? e.offsetLeft + e.offsetWidth : 0; };
  App.mount({ home, ...Frames.rail(), scene: Orbit });
})();
