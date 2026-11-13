// Ctrl K / "/" search over the manifest (title, summary, keywords, group). Accent-insensitive,
// so "vong doi" finds "Vòng đời". Arrow keys move, Enter opens, Esc closes.
(function () {
  const docs = window.LearningDocs;
  if (!docs) return;

  const fold = (text) =>
    String(text)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase();
  const entries = docs.flat.map((p) => ({ page: p, haystack: fold(`${p.title} ${p.summary} ${p.keywords || ''} ${p.group}`) }));

  const dialog = document.createElement('dialog');
  dialog.className = 'search-dialog';
  dialog.setAttribute('aria-label', 'Tìm bài học');
  dialog.innerHTML =
    '<input type="search" placeholder="Tìm bài học… (vd: cache, vong doi, 14%)" aria-label="Từ khoá"><ul class="search-results" role="listbox"></ul>';
  document.body.append(dialog);
  const input = dialog.querySelector('input');
  const list = dialog.querySelector('ul');
  let selected = 0;

  function render() {
    const words = fold(input.value).split(/\s+/).filter(Boolean);
    const hits = entries.filter((e) => words.every((w) => e.haystack.includes(w))).map((e) => e.page);
    list.replaceChildren();
    if (!hits.length) {
      const empty = document.createElement('li');
      empty.className = 'search-empty';
      empty.textContent = 'Không có bài nào khớp.';
      list.append(empty);
      return;
    }
    selected = Math.min(selected, hits.length - 1);
    hits.forEach((p, i) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = docs.href(p.path);
      a.setAttribute('role', 'option');
      if (i === selected) a.className = 'is-selected';
      a.textContent = p.title;
      const small = document.createElement('small');
      small.textContent = `${p.group} · ${p.summary}`;
      a.append(small);
      li.append(a);
      list.append(li);
    });
  }

  function open() {
    input.value = '';
    selected = 0;
    render();
    dialog.showModal();
    input.focus();
  }

  input.addEventListener('input', () => {
    selected = 0;
    render();
  });
  input.addEventListener('keydown', (e) => {
    const links = [...list.querySelectorAll('a')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      selected = (selected + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % Math.max(1, links.length);
      links.forEach((a, i) => a.classList.toggle('is-selected', i === selected));
      links[selected]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && links[selected]) {
      location.href = links[selected].href;
    }
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });

  document.querySelector('[data-action="open-search"]')?.addEventListener('click', open);
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '');
    if ((e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
      e.preventDefault();
      if (!dialog.open) open();
    }
  });
})();
