// Layout rules every page must keep in every state and at every width (runs inside the browser via
// page.evaluate, so it must be self-contained). Returns human-readable problems; [] = clean.
//   1. no horizontal page scroll
//   2. nothing visible pokes out of the viewport (unless inside a box that scrolls/clips on purpose)
//   3. the top-level blocks of the page share ONE column (a block wider than its siblings = broken,
//      e.g. a banner spanning the screen while the content is centred); a component host with
//      display: contents is looked through, its children are checked as blocks of the column.
//      Only exception: a block marked data-wide (a project page's work area, decision 51) may be wider than the
//      column, but at most 1200px, at least 48px from both screen edges, and centred on the column
//   4. children of a flex/grid row never overlap each other (crowded rows at narrow widths), counting the
//      text a child paints outside its box (a 0px grid column still draws its text over the neighbour); a component
//      host with display: contents is looked through
//   5. text never spills out of its own box (overflow visible + content wider than the box)
//   6. a box that clips (overflow hidden, e.g. rounded lists) never cuts off a child: only a text
//      ellipsis or a scrolling box may hide content on purpose
//   7. buttons keep their label on one line
//   8. text is never squeezed into a sliver (more than 3 lines in a box narrower than 140px)
//   9. text cut with an ellipsis still shows something readable (at least 120px of it)
//  10. in a grid marked data-align-last, cards of one row end their LAST part (the actions) on one line
//      (design-guidelines §7.1: a card whose facts wrapped once pushed its buttons below its neighbours')
//  11. chips, pills, counters, nav links and keys keep one line (§7.2)
//  12. a bar marked data-one-row keeps its items on one row (§7.3: the top bar once dropped its lock button)
// Overlays (open dialogs, toasts, fixed/absolute elements) are checked against the viewport only.
// Layers marked `data-decorative` (animated backgrounds drawn larger than the screen) are skipped.
export function auditLayout() {
  const problems = [];
  const vw = document.documentElement.clientWidth;
  const TOL = 1;

  const name = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += `#${el.id}`;
    const cls = [...el.classList].slice(0, 2).join('.');
    if (cls) s += `.${cls}`;
    const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40);
    return text ? `${s} "${text}"` : s;
  };
  const isVisible = (el) => {
    if (el.closest('[hidden]') || el.closest('dialog:not([open])') || el.closest('[data-decorative]')) return false;
    const st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  /** Where an element really paints: its box, grown by content that overflows it visibly (a span squeezed to
   *  0px in a grid column still draws its text over the neighbour: "08:43" under "Chọn", 20/10/2026). */
  const paintedBox = (el) => {
    const r = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    if (st.overflowX !== 'visible') return r;
    return { left: r.left, top: r.top, right: Math.max(r.right, r.left + el.scrollWidth), bottom: Math.max(r.bottom, r.top + el.scrollHeight) };
  };
  /** Squeezed to nothing but still painting text (isVisible() skips 0px boxes). */
  const paintsText = (el) => {
    const st = getComputedStyle(el);
    if (el.closest('[hidden]') || el.closest('dialog:not([open])') || st.display === 'none' || st.visibility === 'hidden') return false;
    const b = paintedBox(el);
    return Boolean(el.textContent?.trim()) && b.right - b.left > TOL && b.bottom - b.top > TOL;
  };
  /** Inside a box that scrolls horizontally, or a text ellipsis: hiding content there is the design. */
  const clippedByAncestor = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const st = getComputedStyle(p);
      if (st.overflowX === 'auto' || st.overflowX === 'scroll' || st.textOverflow === 'ellipsis') return true;
    }
    return false;
  };
  /** Nearest ancestor that cuts off what pokes out of it (overflow hidden/clip). */
  const clippingAncestor = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const ox = getComputedStyle(p).overflowX;
      if (ox === 'hidden' || ox === 'clip') return p;
    }
    return null;
  };
  const isOverlay = (el) => {
    const pos = getComputedStyle(el).position;
    return pos === 'fixed' || pos === 'absolute' || el.tagName === 'DIALOG';
  };

  // 1
  const sw = document.documentElement.scrollWidth;
  if (sw > vw + TOL) problems.push(`horizontal scroll: page is ${sw}px wide in a ${vw}px viewport`);

  const all = [...document.body.querySelectorAll('*')].filter(
    (el) => !['SCRIPT', 'STYLE', 'TEMPLATE', 'DATALIST', 'OPTION', 'BR'].includes(el.tagName) && isVisible(el),
  );

  // 2
  for (const el of all) {
    if (clippedByAncestor(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.right > vw + TOL || r.left < -TOL) problems.push(`outside the viewport (${Math.round(r.left)}..${Math.round(r.right)} of ${vw}): ${name(el)}`);
  }

  // 3 (components render into themselves with display: contents: their children are the real blocks)
  const unwrap = (els) => els.flatMap((el) => (getComputedStyle(el).display === 'contents' ? unwrap([...el.children]) : [el]));
  const blocks = unwrap([...document.body.children]).filter((el) => isVisible(el) && !isOverlay(el) && el.tagName !== 'SCRIPT');
  const column = (el) => {
    const r = el.getBoundingClientRect();
    return `${Math.round(r.left)}..${Math.round(r.right)}`;
  };
  const columns = new Set(blocks.map(column));
  if (columns.size > 1) problems.push(`top-level blocks are not one column: ${blocks.map((b) => `${name(b)} [${column(b)}]`).join(' | ')}`);
  for (const container of document.querySelectorAll('.page')) {
    if (!isVisible(container)) continue;
    const pr = container.getBoundingClientRect();
    for (const child of unwrap([...container.children])) {
      if (!isVisible(child) || isOverlay(child)) continue;
      const r = child.getBoundingClientRect();
      if (r.left >= pr.left - TOL && r.right <= pr.right + TOL) continue;
      if (!child.hasAttribute('data-wide')) {
        problems.push(`wider than the page column: ${name(child)}`);
        continue;
      }
      const offCentre = Math.abs((r.left + r.right) / 2 - (pr.left + pr.right) / 2);
      if (r.width > 1200 + TOL || r.left < 48 - TOL || r.right > vw - 48 + TOL || offCentre > TOL) {
        problems.push(`wide block breaks its limits (${Math.round(r.width)}px, ${Math.round(r.left)}..${Math.round(r.right)} of ${vw}, ${Math.round(offCentre)}px off centre): ${name(child)}`);
      }
    }
  }

  // 4
  for (const el of all) {
    const d = getComputedStyle(el).display;
    if (!d.includes('flex') && !d.includes('grid')) continue;
    if (!isVisible(el)) continue;
    // Through component hosts (display: contents), as in rules 3 and 12: panels squeezed onto each other inside one were missed (plan 11)
    const kids = unwrap([...el.children]).filter((k) => (isVisible(k) || paintsText(k)) && !isOverlay(k));
    for (let i = 0; i < kids.length; i++) {
      const a = paintedBox(kids[i]);
      for (let j = i + 1; j < kids.length; j++) {
        const b = paintedBox(kids[j]);
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > TOL && h > TOL) problems.push(`overlapping: ${name(kids[i])} and ${name(kids[j])} in ${name(el)}`);
      }
    }
  }

  // 5
  for (const el of all) {
    const st = getComputedStyle(el);
    if (st.overflowX !== 'visible' || st.display === 'inline' || st.display === 'contents') continue;
    if (['INPUT', 'TEXTAREA', 'SELECT', 'svg', 'SVG', 'IMG', 'CANVAS'].includes(el.tagName) || el instanceof SVGElement) continue;
    // A data-wide child (checked by rule 3) may stick out of its column: only an overflow it fully explains is allowed
    const wide = [...el.children].find((c) => c.hasAttribute('data-wide') && isVisible(c));
    const allowed = wide ? Math.max(el.clientWidth, wide.getBoundingClientRect().right - el.getBoundingClientRect().left - el.clientLeft) : el.clientWidth;
    if (el.scrollWidth > allowed + TOL && el.clientWidth > 0 && !clippedByAncestor(el)) {
      problems.push(`content wider than its box (${el.scrollWidth} > ${el.clientWidth}): ${name(el)}`);
    }
  }
  // 6
  for (const el of all) {
    if (clippedByAncestor(el) || getComputedStyle(el).textOverflow === 'ellipsis') continue;
    const box = clippingAncestor(el);
    if (!box || getComputedStyle(box).textOverflow === 'ellipsis') continue;
    const r = el.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    if (r.right > b.right + TOL || r.left < b.left - TOL) problems.push(`cut off by ${name(box)}: ${name(el)}`);
  }

  // 7
  for (const el of all) {
    if (!el.matches('button, .btn, [role="button"]')) continue;
    // Card-like buttons (app tiles) hold block content: several lines are the design
    if ([...el.children].some((c) => !getComputedStyle(c).display.startsWith('inline'))) continue;
    const st = getComputedStyle(el);
    const line = parseFloat(st.lineHeight) || parseFloat(st.fontSize) * 1.3;
    const content = el.clientHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom);
    if (content > line * 1.5) problems.push(`button label wraps: ${name(el)}`);
  }

  // 8
  for (const el of all) {
    const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
    const width = el.getBoundingClientRect().width; // clientWidth is 0 for inline elements
    if (!ownText || width >= 140) continue;
    // Count the lines the text really takes (a grid/flex item can be stretched taller than its text)
    const range = document.createRange();
    range.selectNodeContents(el);
    const lines = new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size;
    if (lines > 3) problems.push(`text squeezed into ${Math.round(width)}px (${lines} lines): ${name(el)}`);
  }
  // 9
  for (const el of all) {
    if (getComputedStyle(el).textOverflow !== 'ellipsis' || el.scrollWidth <= el.clientWidth + TOL) continue;
    if (el.clientWidth < 120) problems.push(`ellipsis leaves only ${el.clientWidth}px of text: ${name(el)}`);
  }
  // 10
  for (const grid of document.querySelectorAll('[data-align-last]')) {
    if (!isVisible(grid)) continue;
    const rows = new Map();
    for (const card of [...grid.children].filter(isVisible)) {
      const last = [...card.children].filter(isVisible).at(-1);
      if (!last) continue;
      const top = Math.round(card.getBoundingClientRect().top);
      rows.set(top, [...(rows.get(top) ?? []), { card, bottom: last.getBoundingClientRect().bottom }]);
    }
    for (const row of rows.values()) {
      const bottoms = row.map((r) => r.bottom);
      if (Math.max(...bottoms) - Math.min(...bottoms) > TOL) problems.push(`cards of one row do not line up their actions: ${row.map((r) => name(r.card)).join(' | ')}`);
    }
  }
  // 11
  for (const el of all) {
    if (!el.matches('.chip, .pill, .badge, .count, .tag, kbd, .nav a, .p-run')) continue;
    // Lines = groups of text boxes that overlap vertically (a dot and a word side by side have different tops)
    const range = document.createRange();
    range.selectNodeContents(el);
    const boxes = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0).sort((a, b) => a.top - b.top);
    let lines = 0;
    let bottom = -Infinity;
    for (const r of boxes) {
      if (r.top >= bottom - TOL) lines++;
      bottom = Math.max(bottom, r.bottom);
    }
    if (lines > 1) problems.push(`chip / label wraps onto ${lines} lines: ${name(el)}`);
  }
  // 12
  for (const bar of document.querySelectorAll('[data-one-row]')) {
    if (!isVisible(bar)) continue;
    // A component host with display: contents has no box: look through it to what it renders
    const items = [...bar.children].flatMap((c) => (getComputedStyle(c).display === 'contents' ? [...c.children] : [c]));
    const tops = items.filter(isVisible).map((c) => c.getBoundingClientRect());
    const first = Math.min(...tops.map((r) => r.top));
    const below = tops.filter((r) => r.top >= first + Math.max(...tops.map((t) => t.height)) - TOL);
    if (below.length) problems.push(`${name(bar)} does not fit on one row (${below.length} item(s) wrapped)`);
  }
  return [...new Set(problems)];
}
