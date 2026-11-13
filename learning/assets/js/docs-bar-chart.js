// Horizontal stacked bar chart, rendered from JSON inside the figure:
//   <figure class="figure viz" data-unit="usd|tokens">
//     <script type="application/json">{"series":[{"key":"write","label":"…"}],"rows":[{"label":"…","sub":"…","values":{"write":1}}]}</script>
//   </figure>
// Series keys map to the shared billing colors (write / read / output). Every row has a hover/focus
// tooltip listing all series, and a "Xem bảng" toggle shows the same numbers as a table.
(function () {
  const formatters = {
    usd: (v) => `$${v.toFixed(2)}`,
    tokens: (v) => (v >= 1000 ? `${Math.round(v / 1000).toLocaleString('en-US')}k` : String(v)),
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function render(figure) {
    const source = figure.querySelector('script[type="application/json"]');
    if (!source) return;
    const data = JSON.parse(source.textContent);
    const fmt = formatters[figure.dataset.unit] || formatters.tokens;
    const total = (row) => data.series.reduce((sum, s) => sum + (row.values[s.key] || 0), 0);
    const max = Math.max(...data.rows.map(total));

    const toolbar = el('div', 'viz__toolbar');
    const legend = el('div', 'legend');
    data.series.forEach((s) => {
      const item = el('span');
      item.append(el('i', `key-${s.key}`), document.createTextNode(s.label));
      legend.append(item);
    });
    const toggle = el('button', 'viz__toggle', 'Xem bảng');
    toggle.type = 'button';
    toolbar.append(legend, toggle);

    const rows = el('div', 'viz__rows');
    const tip = el('div', 'viz__tip');
    tip.hidden = true;

    data.rows.forEach((row) => {
      const line = el('div', `viz__row${row.dim ? ' is-dim' : ''}`);
      const cat = el('div', 'viz__cat', row.label);
      if (row.sub) cat.append(el('small', '', row.sub));
      const track = el('div', 'viz__track');
      track.tabIndex = 0;
      track.setAttribute('aria-label', `${row.label}: ${data.series.map((s) => `${s.label} ${fmt(row.values[s.key] || 0)}`).join(', ')}`);
      data.series.forEach((s) => {
        const v = row.values[s.key] || 0;
        if (!v) return;
        const fill = el('div', `viz__fill s-${s.key}`);
        fill.style.width = `${(v / max) * 100}%`;
        track.append(fill);
      });
      const show = (x, y) => {
        tip.replaceChildren(el('b', '', `${row.label}${row.sub ? ` · ${row.sub}` : ''}`));
        data.series.forEach((s) => {
          const item = el('div');
          const key = el('i');
          key.style.background = `var(--series-${s.key})`;
          item.append(key, document.createTextNode(s.label), el('strong', '', fmt(row.values[s.key] || 0)));
          tip.append(item);
        });
        tip.hidden = false;
        const box = figure.getBoundingClientRect();
        tip.style.left = `${Math.min(x - box.left + 12, box.width - tip.offsetWidth - 8)}px`;
        tip.style.top = `${y - box.top + 14}px`;
      };
      track.addEventListener('pointermove', (e) => show(e.clientX, e.clientY));
      track.addEventListener('pointerleave', () => (tip.hidden = true));
      track.addEventListener('focus', () => {
        const r = track.getBoundingClientRect();
        show(r.left + 20, r.bottom - 8);
      });
      track.addEventListener('blur', () => (tip.hidden = true));
      line.append(cat, track, el('div', 'viz__total', fmt(total(row))));
      rows.append(line);
    });

    const table = el('table');
    const head = el('tr');
    ['', ...data.series.map((s) => s.label), 'Tổng'].forEach((h, i) => head.append(el('th', i ? 'num' : '', h)));
    table.append(head);
    data.rows.forEach((row) => {
      const tr = el('tr');
      tr.append(el('td', '', `${row.label}${row.sub ? ` (${row.sub})` : ''}`));
      data.series.forEach((s) => tr.append(el('td', 'num', fmt(row.values[s.key] || 0))));
      tr.append(el('td', 'num', fmt(total(row))));
      table.append(tr);
    });
    table.hidden = true;
    toggle.addEventListener('click', () => {
      table.hidden = !table.hidden;
      rows.hidden = !table.hidden;
      toggle.textContent = table.hidden ? 'Xem bảng' : 'Xem biểu đồ';
    });

    const caption = figure.querySelector('figcaption');
    figure.insertBefore(toolbar, caption);
    figure.insertBefore(rows, caption);
    figure.insertBefore(table, caption);
    figure.append(tip);
  }

  document.querySelectorAll('figure.viz').forEach(render);
})();
