// "Copy page" (title + article text, handy to paste into a Claude conversation) and a copy button
// on every code block.
(function () {
  const docs = window.LearningDocs;
  const article = document.querySelector('article.doc');
  if (!docs || !article) return;

  async function copyText(text, button, label) {
    try {
      await navigator.clipboard.writeText(text);
      button.lastChild.textContent = 'Đã copy';
    } catch {
      button.lastChild.textContent = 'Không copy được';
    }
    setTimeout(() => (button.lastChild.textContent = label), 1600);
  }

  const row = article.querySelector('.doc-title-row');
  if (row) {
    const button = document.createElement('button');
    button.className = 'copy-page';
    button.type = 'button';
    button.innerHTML = docs.icon.copy;
    button.append(document.createTextNode('Copy page'));
    button.addEventListener('click', () => {
      const clone = article.cloneNode(true);
      clone.querySelectorAll('.copy-page, .code-copy, .heading-anchor, .viz__toolbar').forEach((el) => el.remove());
      document.body.append(clone);
      clone.style.position = 'absolute';
      clone.style.left = '-9999px';
      const text = `${clone.innerText.trim()}\n\nNguồn: ${location.href}`;
      clone.remove();
      copyText(text, button, 'Copy page');
    });
    row.append(button);
  }

  article.querySelectorAll('pre').forEach((pre) => {
    const button = document.createElement('button');
    button.className = 'code-copy';
    button.type = 'button';
    button.append(document.createTextNode('Copy'));
    button.addEventListener('click', () => copyText(pre.querySelector('code')?.innerText ?? pre.innerText, button, 'Copy'));
    pre.append(button);
  });

  // Wide tables scroll inside their own frame instead of the page.
  article.querySelectorAll('table').forEach((table) => {
    if (table.parentElement.classList.contains('table-wrap')) return;
    const wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    table.before(wrap);
    wrap.append(table);
  });
})();
