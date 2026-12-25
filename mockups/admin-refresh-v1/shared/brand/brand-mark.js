// staging-1 brand: the picked logo "Meter" (owner, 22/11/2026, decision 69) as an INLINE svg, so it follows the theme
// tokens of the version that draws it (--ink / --acc; a version may override with --bm-ink / --bm-acc). Same geometry as
// the files beside this script (mark-dark.svg, mark-light.svg, icon.svg = favicon). The quota meter in character cells
// [███▌ ]: brackets + 3 ink cells + 1 accent cell + half accent cell ("where you are now").
// Brand.mark(cls) → the mark; Brand.lockup(cls) → mark + "cad_" wordmark + "claude account dashboard".
// Each cell carries --i (0..4) so a version can fill the meter cell by cell on entry.
(function () {
  const CELLS = [
    [14.5, 6, ''], [22.5, 6, ''], [30.5, 6, ''], [38.5, 6, ' bm-a'], [46.5, 3, ' bm-a bm-p'],
  ];
  function mark(cls = '') {
    const cells = CELLS.map(([x, w, c], i) => `<rect class="bm-c${c}" style="--i:${i}" x="${x}" y="20" width="${w}" height="24"/>`).join('');
    return `<svg class="bm ${cls}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><path class="bm-fr" d="M14 14H8V50H14M50 14H56V50H50"/>${cells}</svg>`;
  }
  function lockup(cls = '') {
    return `<div class="bm-lock ${cls}" role="img" aria-label="cad, claude account dashboard">${mark()}<span class="bm-wm"><b>cad<i>_</i></b><span>claude account dashboard</span></span></div>`;
  }
  window.Brand = { mark, lockup, icon: '../shared/brand/icon.svg' };
})();
