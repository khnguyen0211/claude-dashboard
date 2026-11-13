// "On this page": lists the article's h2/h3, gives each heading a stable id + anchor link,
// and highlights the section currently in view.
(function () {
  const docs = window.LearningDocs;
  const toc = document.getElementById('toc');
  const article = document.querySelector('article.doc');
  if (!docs || !toc || !article) return;

  // Vietnamese-safe slug: strip diacritics, đ -> d, keep [a-z0-9-].
  const slug = (text) =>
    text
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  const headings = [...article.querySelectorAll('h2, h3')].filter((h) => !h.closest('.sources, .figure, details'));
  if (!headings.length) {
    toc.remove();
    return;
  }

  const used = new Set();
  const links = headings.map((h) => {
    let id = h.id || slug(h.textContent) || 'muc';
    while (used.has(id)) id += '-2';
    used.add(id);
    h.id = id;
    const anchor = document.createElement('a');
    anchor.className = 'heading-anchor';
    anchor.href = `#${id}`;
    anchor.setAttribute('aria-label', 'Liên kết tới mục này');
    anchor.textContent = '#';
    h.append(anchor);

    const link = document.createElement('a');
    link.href = `#${id}`;
    link.textContent = h.firstChild.textContent.trim();
    if (h.tagName === 'H3') link.className = 'is-sub';
    return link;
  });

  toc.innerHTML = `<div class="toc__title">${docs.icon.list}Trên trang này</div>`;
  toc.append(...links);

  // Highlight the last heading that has scrolled past the top band.
  const setActive = () => {
    const top = window.innerHeight * 0.25;
    let active = 0;
    headings.forEach((h, i) => {
      if (h.getBoundingClientRect().top < top) active = i;
    });
    links.forEach((l, i) => l.classList.toggle('is-active', i === active));
  };
  let ticking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        setActive();
        ticking = false;
      });
    },
    { passive: true },
  );
  setActive();
})();
