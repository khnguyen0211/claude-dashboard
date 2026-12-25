// Small helpers every direction uses to turn the sample data into markup (mockup only: the app renders
// with Lit templates, never HTML strings). Same rules as the app: ≥ 80% = warn, ≥ 95% = danger.
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  /** Inline Markdown subset of the answers: **bold**, `code`. */
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');

  /** A Claude answer (array of blocks) → HTML, Markdown rendered (decision 55). */
  function answer(blocks) {
    return blocks
      .map((b) => {
        if (b.p) return `<p>${inline(b.p)}</p>`;
        if (b.list) return `<ul>${b.list.map((li) => `<li>${inline(li)}</li>`).join('')}</ul>`;
        if (b.code) return `<pre class="code" data-lang="${esc(b.code)}"><code>${esc(b.text)}</code></pre>`;
        if (b.table)
          return `<table class="md-table"><thead><tr>${b.table.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.table.rows
            .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`)
            .join('')}</tbody></table>`;
        return '';
      })
      .join('');
  }

  const level = (p) => (p === null || p === undefined ? 'none' : p >= 95 ? 'danger' : p >= 80 ? 'warn' : 'ok');
  const project = (id) => CAD.projects.find((p) => p.id === id);
  const account = (id) => CAD.accounts.find((a) => a.id === id);
  const active = () => CAD.accounts.find((a) => a.state === 'active');
  const conversation = (id) => CAD.conversations.find((c) => c.id === id);
  const convsOf = (projectId) => CAD.conversations.filter((c) => c.project === projectId);

  /** [{ day, items }] in the data's order (already newest first). */
  function byDay(list) {
    const out = [];
    for (const c of list) {
      const g = out.at(-1);
      if (g && g.day === c.day) g.items.push(c);
      else out.push({ day: c.day, items: [c] });
    }
    return out;
  }

  /** Path shortened from the start, keeping its end (design-guidelines §7 #2). */
  const tailPath = (p, keep = 2) => {
    const parts = p.split('\\');
    return parts.length <= keep + 1 ? p : `…\\${parts.slice(-keep).join('\\')}`;
  };

  window.H = { esc, inline, answer, level, project, account, active, conversation, convsOf, byDay, tailPath };
})();
