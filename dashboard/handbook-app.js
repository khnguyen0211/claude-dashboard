// Handbook page: page list + table of contents, read mode (rendered Markdown) and
// edit mode (textarea + live preview). Pages are files in handbook/ on the server.
import { api, createToast } from './dashboard-api-client.js';
import { renderMarkdown } from './markdown-renderer.js';
import { esc } from './html-escape.js';

const $ = (id) => document.getElementById(id);
const toast = createToast($('toast'));
let pages = [];
let current = null; // { id, title, content, version }
let editing = false;
let widgets = []; // mounted interactive components of the current page ({ destroy })

// ```widget:<name>``` blocks in a page -> interactive components (loaded on demand)
const WIDGETS = {
  'claude-setup-map': () => import('./setup-map-widget.js').then((m) => m.mountSetupMap),
  'claude-mechanisms': () => import('./mechanisms-widget.js').then((m) => m.mountMechanisms),
};

function mountWidgets() {
  widgets.forEach((w) => w.destroy());
  widgets = [];
  for (const el of $('hb-article').querySelectorAll('[data-widget]')) {
    const load = WIDGETS[el.dataset.widget];
    if (!load) continue;
    load().then((mount) => mount(el, { api })).then((w) => widgets.push(w))
      .catch((err) => { el.textContent = `Không tải được thành phần: ${err.message}`; });
  }
}

const isDirty = () => editing && current && $('hb-source').value !== current.content;
const pageFromUrl = () => new URLSearchParams(location.search).get('p');

function renderNav() {
  $('hb-pages').innerHTML = pages
    .map((p) => `<li><a href="?p=${encodeURIComponent(p.id)}" data-id="${esc(p.id)}"${p.id === current?.id ? ' aria-current="page"' : ''}>${esc(p.title)}</a></li>`)
    .join('');
}

function renderToc(toc) {
  const items = toc.filter((t) => t.level <= 3);
  $('hb-toc').innerHTML = items.length
    ? `<p class="hb-toc-title">Trong trang này</p><ul>${items
      .map((t) => `<li class="lvl-${t.level}"><a href="#${t.id}">${esc(t.text.replace(/[`*]/g, ''))}</a></li>`).join('')}</ul>`
    : '';
}

function renderArticle() {
  const { html, toc } = renderMarkdown(current.content);
  $('hb-article').innerHTML = html;
  $('hb-file').textContent = `handbook/${current.id}.md`;
  document.title = `${current.title} · Sổ tay Claude Code`;
  renderToc(toc);
  renderNav();
  mountWidgets();
}

function setEditing(on) {
  editing = on;
  $('hb-article').hidden = on;
  $('hb-editor').hidden = !on;
  $('hb-edit').hidden = on;
  $('hb-cancel').hidden = !on;
  $('hb-save').hidden = !on;
  if (on) {
    $('hb-source').value = current.content;
    $('hb-preview').innerHTML = renderMarkdown(current.content).html;
    $('hb-source').focus();
  }
}

async function openPage(id, { push = true, keepScroll = false } = {}) {
  if (isDirty() && !window.confirm('Bỏ các thay đổi chưa lưu?')) return;
  try {
    current = await api(`/api/handbook/pages/${encodeURIComponent(id)}`);
  } catch (err) {
    if (!current) throw err; // first load: shown by showLoadError
    toast(err.message);
    return;
  }
  if (push) history.pushState(null, '', `?p=${encodeURIComponent(id)}`);
  $('hb-toolbar').hidden = false;
  setEditing(false);
  renderArticle();
  if (keepScroll) return;
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  else window.scrollTo(0, 0);
}

async function save() {
  if (!editing) return;
  $('hb-save').disabled = true;
  try {
    current = await api(`/api/handbook/pages/${encodeURIComponent(current.id)}`, {
      content: $('hb-source').value,
      baseVersion: current.version,
    });
    pages = pages.map((p) => (p.id === current.id ? { id: p.id, title: current.title } : p));
    setEditing(false);
    renderArticle();
    toast('Đã lưu');
  } catch (err) {
    toast(err.message);
  } finally {
    $('hb-save').disabled = false;
  }
}

// ---- New page dialog ----
const newDialog = $('hb-new-dialog');
async function createPage() {
  try {
    const page = await api('/api/handbook/pages', { title: $('hb-new-name').value });
    newDialog.close();
    pages = await api('/api/handbook');
    await openPage(page.id);
    setEditing(true);
  } catch (err) {
    $('hb-new-status').textContent = err.message;
    $('hb-new-status').className = 'dialog-status error';
  }
}
$('hb-new').addEventListener('click', () => {
  $('hb-new-name').value = '';
  $('hb-new-status').textContent = '';
  newDialog.showModal();
  $('hb-new-name').focus();
});
$('hb-new-cancel').addEventListener('click', () => newDialog.close());
$('hb-new-create').addEventListener('click', createPage);
$('hb-new-name').addEventListener('keydown', (e) => e.key === 'Enter' && createPage());

// ---- Read / edit ----
$('hb-edit').addEventListener('click', () => setEditing(true));
$('hb-cancel').addEventListener('click', () => {
  if (isDirty() && !window.confirm('Bỏ các thay đổi chưa lưu?')) return;
  setEditing(false);
});
$('hb-save').addEventListener('click', save);
$('hb-source').addEventListener('input', () => {
  $('hb-preview').innerHTML = renderMarkdown($('hb-source').value).html;
});
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && editing) {
    e.preventDefault();
    save();
  }
});
$('hb-pages').addEventListener('click', (e) => {
  const link = e.target.closest('a[data-id]');
  if (!link) return;
  e.preventDefault();
  openPage(link.dataset.id);
});
window.addEventListener('popstate', () => pageFromUrl() && openPage(pageFromUrl(), { push: false }));
window.addEventListener('beforeunload', (e) => {
  if (isDirty()) e.preventDefault();
});

// Dev mode (npm run dev): a handbook/*.md file changed on disk -> refresh in place.
// Skipped while editing; saving then reports the conflict instead of overwriting.
window.__devHandbookChanged = async () => {
  if (editing) return;
  pages = await api('/api/handbook');
  if (current && pages.some((p) => p.id === current.id)) await openPage(current.id, { push: false, keepScroll: true });
  else renderNav();
};

// ---- Start ----
function showLoadError(message) {
  $('hb-article').innerHTML = `<div class="callout warning"><p class="callout-title">Không tải được sổ tay</p>
    <p>${esc(message)}</p><p>Nếu vừa cập nhật code: dừng server rồi chạy lại <code>npm start</code>, sau đó tải lại trang (Ctrl+F5).</p></div>`;
}

try {
  pages = await api('/api/handbook');
  if (!pages.length) {
    $('hb-article').innerHTML = '<p class="empty">Chưa có trang nào. Bấm “+ Trang mới”.</p>';
  } else {
    const wanted = pageFromUrl();
    await openPage(pages.some((p) => p.id === wanted) ? wanted : pages[0].id, { push: false });
  }
} catch (err) {
  showLoadError(err instanceof SyntaxError ? 'Server không có API sổ tay (đang chạy bản cũ).' : err.message);
}
