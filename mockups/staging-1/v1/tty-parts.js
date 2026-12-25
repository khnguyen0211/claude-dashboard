// v11 "TTY" — small markup builders shared by every window: pane shell, keyed buttons, meters made of character
// cells, column charts in eighths of a row, the git-graph lane, tree-line prefixes, a tiny TS / Markdown highlighter.
// Also the shared UI state (cursor row, focused pane, phone pane tab) that app.js keeps across renders.
(function () {
  const { esc } = H;

  const ui = {
    cursor: 'personal', // account under the cursor (the switch target)
    focus: {}, // window → focused pane id
    phone: {}, // window → pane shown on phone
    project: 'sample-app', // project under the cursor in 2:projects
    file: 'session-client.ts',
    msg: '', // command-line message
  };

  /** [s]witch — a real button whose key letter is highlighted. label like 's|witch' or 'enter| details'. */
  function key(label, attrs = '', cls = '') {
    const [k, w = ''] = label.split('|');
    return `<button type="button" class="k ${cls}" ${attrs}><span class="kk">${esc(k)}</span>${w ? `<span class="kw">${esc(w).replace(/^ /, '&nbsp;')}</span>` : ''}</button>`;
  }

  /** A pane: box border, title inset on the top border, optional count / extra title html, footer keys. */
  function pane({ id, title, sub = '', count = '', titleHtml = '', keys = '', body, cls = '', num = false }) {
    return `<section class="pane ${cls} ${num ? 'num' : ''}" data-pane="${id}" aria-label="${esc(title)}">
      <h2 class="pane-t">${titleHtml || `<span class="tt">${esc(title)}${sub ? ` <span class="sub">${sub}</span>` : ''}</span>`}<span class="upd">updating…</span>${count !== '' ? `<span class="tn">${count}</span>` : ''}</h2>
      <div class="pane-b">${body}</div>
      ${keys ? `<div class="pane-k">${keys}</div>` : ''}
    </section>`;
  }

  /** Meter of n character cells, partial last cell in eighths (like ▏▎▍▌▋▊▉). */
  function meter(p, n = 12, withPct = true) {
    if (p === null || p === undefined) return `<span class="lv-none">${'-'.repeat(2)}</span>`;
    const lv = H.level(p);
    const filled = (p / 100) * n;
    const full = Math.floor(filled);
    const eighth = Math.round((filled - full) * 8) / 8;
    let cells = '';
    for (let i = 0; i < n; i++) {
      if (i < full) cells += `<i class="f" style="--c:${i}"></i>`;
      else if (i === full && eighth > 0) cells += `<i class="p" style="--c:${i};--w:${eighth}"></i>`;
      else cells += '<i></i>';
    }
    return `<span class="mtr lv-${lv}" role="img" aria-label="${p}%"><span class="cells">${cells}</span></span>${withPct ? `<span class="pct lv-${lv}">${String(p).padStart(2, ' ')}%</span>` : ''}`;
  }

  /** Column chart: values → columns whose height is quantised to eighths of a row (block-character look). */
  function columns(values, { rows = 3, rh = 14, cw = '2ch', gap = '1ch', todayLast = true } = {}) {
    const max = Math.max(...values, 0.0001);
    return `<div class="cols" style="gap:${gap};--rh:${rh}px;height:${rows * rh}px" aria-hidden="true">${values
      .map((v, i) => {
        if (!v) return `<span class="col zero" style="--cw:${cw}"></span>`;
        const eighths = Math.max(1, Math.round((v / max) * rows * 8));
        const h = (eighths / 8) * rh;
        return `<span class="col ${todayLast && i === values.length - 1 ? 'today' : ''}" style="--cw:${cw};--h:${h}px;--c:${i}"></span>`;
      })
      .join('')}</div>`;
  }

  /** Tree prefix cells from depth info: `lines` = array of 'pipe' | 'blank', last = 'tee' | 'elbow'. */
  function treePrefix(lines, last) {
    return lines.map((l) => `<span class="tl ${l}"></span>`).join('') + (last ? `<span class="tl ${last}"></span>` : '');
  }

  /** Tiny TypeScript highlighter for the viewer and code blocks (keywords cyan, strings, comments dim). */
  const KW = /\b(import|type|from|export|class|readonly|constructor|async|await|return|if|const|let|new|this|null|false|true|string|Promise|Response|Request)\b/g;
  function hlTs(src) {
    const out = [];
    let rest = src;
    // split comments first
    const ci = rest.indexOf('//');
    let comment = '';
    if (ci >= 0 && !/['"`].*\/\/.*['"`]/.test(rest.slice(0, ci + 2))) { comment = rest.slice(ci); rest = rest.slice(0, ci); }
    const parts = rest.split(/('[^']*'|`[^`]*`|"[^"]*")/g);
    for (const part of parts) {
      if (/^['`"]/.test(part)) out.push(`<span class="s-str">${esc(part)}</span>`);
      else out.push(esc(part).replace(KW, '<span class="s-kw">$1</span>').replace(/(#\w+)/g, '<span class="s-prop">$1</span>').replace(/\b(\d+)\b/g, '<span class="s-num">$1</span>'));
    }
    if (comment) out.push(`<span class="s-com">${esc(comment)}</span>`);
    return out.join('');
  }

  /** Markdown source line colouring for the CLAUDE.md preview. */
  function hlMd(line) {
    if (/^#/.test(line)) return `<span class="s-h">${esc(line)}</span>`;
    if (/^- /.test(line)) return `<span class="s-li">-</span> ${esc(line.slice(2)).replace(/`([^`]+)`/g, '<span class="s-code">`$1`</span>')}`;
    return esc(line).replace(/`([^`]+)`/g, '<span class="s-code">`$1`</span>');
  }

  /** Mark rows to print top-down on entry (index per pane). */
  function printable(root) {
    root.querySelectorAll('.pane').forEach((p, pi) => {
      p.style.setProperty('--pi', pi);
      const rows = p.querySelectorAll('.pane-b .tr, .pane-b .tree-row, .pane-b .lbl, .pane-b .pl, .pane-b .kv, .pane-b .turn, .pane-b .vl');
      rows.forEach((r, ri) => { r.classList.add('pr'); r.style.setProperty('--ri', Math.min(ri, 16)); });
    });
  }

  /** Entry cascade (owner, 22/11/2026: "show the information top → bottom when I switch window, not all at once"):
   *  every pane opens at a delay set by its top on screen, every row in `rowSel` fades / slides in at a delay set by ITS
   *  top on screen, so the reveal is one wave down the window (~1.2 s), whatever pane a row belongs to. */
  function cascade(root, rowSel, span = 860) {
    const top0 = root.getBoundingClientRect().top;
    const H = Math.max(root.clientHeight, 1);
    const at = (el) => Math.min(1, Math.max(0, (el.getBoundingClientRect().top - top0) / H));
    root.querySelectorAll('.pane').forEach((p) => { if (p.offsetParent) p.style.setProperty('--pd', `${Math.round(at(p) * span * 0.7)}ms`); });
    root.querySelectorAll(rowSel).forEach((r) => {
      if (!r.getClientRects().length) return;
      r.classList.add('pr');
      r.style.setProperty('--d', `${Math.round(at(r) * span) + 110}ms`);
    });
  }

  const shortModel = (m) => m.replace(/^claude-/, '');
  const shortEmail = (e) => e.replace('@example.com', '');

  window.TTY = { ui, key, pane, meter, columns, treePrefix, hlTs, hlMd, printable, cascade, shortModel, shortEmail };
})();
