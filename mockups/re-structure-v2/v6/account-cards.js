// The cards: one colour + one computed guilloché per account, 3D tilt and foil under the pointer. Exposes window.Cards.
(function () {
  const { esc } = H;
  /** colour, lobes and wobble of the rosette, wave of the border bands: enough to tell the cards apart at a glance */
  const SKIN = {
    work: { c: '#0a6b50', n: 7, m: 3, amp: 0.34, turns: 22, cx: 265, cy: 96, r: 92 },
    personal: { c: '#bf3d14', n: 5, m: 8, amp: 0.26, turns: 26, cx: 250, cy: 120, r: 104 },
    team: { c: '#1f4fd1', n: 12, m: 2, amp: 0.18, turns: 20, cx: 278, cy: 110, r: 98 },
    side: { c: '#a51d68', n: 3, m: 9, amp: 0.42, turns: 24, cx: 258, cy: 104, r: 88 },
    lab: { c: '#59616e', n: 9, m: 4, amp: 0.3, turns: 16, cx: 268, cy: 112, r: 90 },
    back: { c: '#15181d', n: 8, m: 5, amp: 0.3, turns: 30, cx: 180, cy: 114, r: 118 },
  };
  const cache = {};
  function pattern(id) {
    if (cache[id]) return cache[id];
    const s = SKIN[id] || SKIN.lab, W = 360, HH = 227;
    let d = '';
    for (let k = 0; k < s.turns; k++) {
      const ph = (k / s.turns) * ((Math.PI * 2) / s.n), rr = s.r * (0.5 + 0.5 * (k / s.turns));
      for (let i = 0; i <= 150; i++) {
        const t = (i / 150) * Math.PI * 2, r = rr * (1 + s.amp * Math.sin(s.n * t + ph * s.n) * Math.cos(s.m * t + ph));
        d += `${i ? 'L' : 'M'}${(s.cx + r * Math.cos(t)).toFixed(1)} ${(s.cy + r * Math.sin(t)).toFixed(1)}`;
      }
    }
    for (let k = 0; k < 9; k++) {
      for (let x = 0; x <= W; x += 6) d += `${x ? 'L' : 'M'}${x} ${(HH - 26 + 15 * Math.sin((x / W) * Math.PI * (4 + s.n) + k * 0.35) * Math.cos((x / W) * Math.PI * s.m)).toFixed(1)}`;
    }
    return (cache[id] = d);
  }
  const lines = (id, cls) => `<svg class="${cls}" viewBox="0 0 360 227" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="${pattern(id)}"/></svg>`;
  const chipSvg = '<svg class="emv" viewBox="0 0 40 30" aria-hidden="true"><rect x="1" y="1" width="38" height="28" rx="5"/><path d="M1 11h12v8H1M39 11H27v8h12M13 1v28M27 1v28"/></svg>';

  /** kind: '' (whole card) | 'thumb' (only its face) */
  function card(a, { kind = '', tag = 'div', attrs = '', note = '' } = {}) {
    const s = SKIN[a.id] || SKIN.lab;
    if (kind === 'thumb') return `<span class="card thumb" style="--c:${s.c}">${lines(a.id, 'gl')}</span>`;
    return `<${tag} class="card ${a.state}" style="--c:${s.c}" data-card="${a.id}" ${attrs}>${lines(a.id, 'gl')}${lines(a.id, 'gl foil')}
      <span class="c-top"><b>${esc(a.name)}</b><span>${note || a.plan}</span></span>${chipSvg}<span class="c-bot"><span>${esc(a.email)}</span><span>${a.state === 'active' ? 'In use' : CAD.stateLabel[a.state]}</span></span></${tag}>`;
  }
  const back = (attrs = '') => `<div class="card back" style="--c:${SKIN.back.c}" ${attrs}>${lines('back', 'gl')}${lines('back', 'gl foil')}<span class="c-back">${Brand.mark()}<b>cad</b></span></div>`;

  // tilt + foil follow the pointer; the card settles back when it leaves
  let cur = null;
  addEventListener('pointermove', (e) => {
    const c = e.pointerType === 'mouse' && Motion.on() ? e.target.closest?.('.card:not(.thumb)') : null;
    if (cur && cur !== c) { cur.style.setProperty('--rx', '0deg'); cur.style.setProperty('--ry', '0deg'); cur.classList.remove('lit'); }
    cur = c;
    if (!c) return;
    const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    c.classList.add('lit');
    c.style.setProperty('--ry', `${((x - 0.5) * 13).toFixed(1)}deg`);
    c.style.setProperty('--rx', `${((0.5 - y) * 11).toFixed(1)}deg`);
    c.style.setProperty('--fx', `${(x * 100).toFixed(1)}%`);
    c.style.setProperty('--fy', `${(y * 100).toFixed(1)}%`);
  });
  const paint = () => document.documentElement.style.setProperty('--acc', (SKIN[H.active().id] || SKIN.lab).c);
  window.Cards = { card, back, paint, color: (id) => (SKIN[id] || SKIN.lab).c };
})();
