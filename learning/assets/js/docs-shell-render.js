// Builds the docs frame around the page's <article class="doc">: header + tabs, sidebar, eyebrow,
// meta line and prev/next, all from window.LEARNING_NAV. The page itself only holds its article,
// so it stays readable even if scripts fail. Later scripts read window.LearningDocs.
(function () {
  const nav = window.LEARNING_NAV;
  const article = document.querySelector('article.doc');
  if (!nav || !article) return;

  const root = document.documentElement.dataset.root || '.';
  const href = (path) => `${root}/${path}`;
  const esc = (text) =>
    String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  const flat = [];
  nav.tabs.forEach((tab, tabIndex) =>
    tab.groups.forEach((group) => group.pages.forEach((page) => flat.push({ ...page, tabIndex, group: group.label }))),
  );
  const index = Math.max(0, flat.findIndex((p) => p.path === document.body.dataset.page));
  const page = flat[index];

  const ICON = {
    spark:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 2.5v19M2.5 12h19M5.3 5.3l13.4 13.4M18.7 5.3 5.3 18.7"/></svg>',
    search:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    chevron:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" width="16" height="16" aria-hidden="true"><path d="M4 7h16M4 12h10M4 17h13"/></svg>',
  };

  function headerHtml() {
    const tabs = nav.tabs
      .map((tab, i) => {
        const first = tab.groups[0].pages[0];
        const current = i === page.tabIndex ? ' aria-current="page"' : '';
        return `<a href="${href(first.path)}"${current}>${esc(tab.label)}</a>`;
      })
      .join('');
    return `<header class="site-header">
      <div class="site-header__bar">
        <button class="icon-btn menu-btn" data-action="toggle-sidebar" aria-label="Mở danh sách bài học" aria-controls="sidebar">${ICON.menu}</button>
        <a class="brand" href="${href('index.html')}"><span class="brand__mark">${ICON.spark}</span><span class="brand__name">${esc(nav.title)}</span><span class="brand__tag">ghi chép cá nhân</span></a>
        <button class="search-trigger" data-action="open-search" aria-label="Tìm bài học">${ICON.search}<span>Tìm bài học…</span><kbd>Ctrl K</kbd></button>
        <div class="header-actions">
          <a class="btn-dark" href="${esc(nav.officialDocs)}" target="_blank" rel="noopener"><span>Docs chính thức</span>${ICON.chevron}</a>
          <button class="icon-btn" data-action="toggle-theme" aria-label="Đổi giao diện sáng / tối"></button>
        </div>
      </div>
      <nav class="tabs" aria-label="Chủ đề">${tabs}</nav>
    </header>`;
  }

  function sidebarHtml() {
    return nav.tabs[page.tabIndex].groups
      .map((group) => {
        const links = group.pages
          .map((p) => `<a href="${href(p.path)}"${p.path === page.path ? ' aria-current="page"' : ''}>${esc(p.title)}</a>`)
          .join('');
        return `<div class="sidebar__group"><div class="sidebar__title">${esc(group.label)}</div>${links}</div>`;
      })
      .join('');
  }

  function decorateArticle() {
    const h1 = article.querySelector('h1');
    if (h1) {
      const row = document.createElement('div');
      row.className = 'doc-title-row';
      h1.before(row);
      row.append(h1);
      row.insertAdjacentHTML('beforebegin', `<p class="eyebrow">${esc(page.group)}</p>`);
    }
    const words = article.innerText.split(/\s+/).length;
    const meta = [
      article.dataset.updated && `Cập nhật ${esc(article.dataset.updated)}`,
      article.dataset.verified && `Đối chiếu ${esc(article.dataset.verified)}`,
      `${Math.max(1, Math.round(words / 220))} phút đọc`,
    ].filter(Boolean);
    const anchor = article.querySelector('.lead') || article.querySelector('.doc-title-row');
    anchor?.insertAdjacentHTML('afterend', `<div class="doc-meta">${meta.map((m) => `<span>${m}</span>`).join('')}</div>`);
  }

  function pagerHtml() {
    const prev = flat[index - 1];
    const next = flat[index + 1];
    const link = (p, cls, label) =>
      p ? `<a class="${cls}" href="${href(p.path)}"><small>${label}</small><span>${esc(p.title)}</span></a>` : '';
    return `<nav class="pager" aria-label="Bài trước / bài sau">${link(prev, 'prev', '← Bài trước')}${link(next, 'next', 'Bài sau →')}</nav>
      <p class="site-foot">Ghi chép cá nhân khi học Claude Code qua chính công việc của tôi. Khi có mâu thuẫn, docs chính thức là nguồn đúng.</p>`;
  }

  decorateArticle();
  const layout = document.createElement('div');
  layout.className = 'layout';
  layout.innerHTML = `<aside class="sidebar" id="sidebar" aria-label="Bài học">${sidebarHtml()}</aside>
    <main class="content" id="content"></main><aside class="toc" id="toc" aria-label="Trên trang này"></aside>`;
  const main = layout.querySelector('main');
  main.append(article);
  main.insertAdjacentHTML('beforeend', pagerHtml());
  document.body.prepend(layout);
  document.body.insertAdjacentHTML('afterbegin', headerHtml());
  document.title = `${page.title} · ${nav.title}`;

  window.LearningDocs = { nav, flat, page, href, esc, icon: ICON };
})();
