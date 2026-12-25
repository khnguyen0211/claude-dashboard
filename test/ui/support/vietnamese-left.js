// For the English scenarios (plan 12 row 10): what is still Vietnamese on the page.

/** Visible texts, tooltips and labels with Vietnamese letters, without what the sample data brings. */
export const vietnameseLeft = (page) =>
  page.evaluate(() => {
    const vi = /[ăâđêôơưáàảãạắằẳẵặấầẩẫậéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/i;
    const DATA = '.turns, [lang="vi"]'; // the sample transcript; the name of the other language
    const TITLES = /^(Bảng conversation|Một tiêu đề|Sửa lỗi|Việc cũ|Trang chủ mới)/; // sample conversations
    const found = [];
    for (const el of document.body.querySelectorAll('*')) {
      if (el.closest(DATA) || ['SCRIPT', 'STYLE'].includes(el.tagName)) continue;
      const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent);
      for (const text of [...own, el.title, el.getAttribute('aria-label'), el.getAttribute('placeholder')]) if (text && vi.test(text) && !TITLES.test(text.trim())) found.push(text.trim().slice(0, 80));
    }
    return found;
  });
