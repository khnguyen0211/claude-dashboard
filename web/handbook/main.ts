// Entry of the handbook page (/manage/handbook.html): wires the reader, the "+ Trang mới" popup,
// keyboard and history, and the dev-mode refresh when a handbook/*.md file changes on disk.
import { ApiClient } from '../shared/api-client.ts';
import { createToast, errorMessage } from '../shared/toast.ts';
import { HandbookApi } from './handbook-api.ts';
import { HandbookReader } from './handbook-reader.ts';

declare global {
  interface Window {
    /** Called by the dev live-reload script (npm run dev) when handbook/*.md changed. */
    __devHandbookChanged?: () => Promise<void>;
  }
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const handbook = new HandbookApi(new ApiClient());
const toast = createToast($('toast'));
const reader = new HandbookReader(handbook, toast);
const pageFromUrl = () => new URLSearchParams(location.search).get('p');

// ---- New page dialog ----
const newDialog = $<HTMLDialogElement>('hb-new-dialog');
const newName = $<HTMLInputElement>('hb-new-name');
const newStatus = $('hb-new-status');
async function createPage(): Promise<void> {
  try {
    const page = await handbook.create(newName.value);
    newDialog.close();
    reader.pages = await handbook.pages();
    await reader.open(page.id);
    reader.setEditing(true);
  } catch (err) {
    newStatus.textContent = errorMessage(err);
    newStatus.className = 'dialog-status error';
  }
}
$('hb-new').addEventListener('click', () => {
  newName.value = '';
  newStatus.textContent = '';
  newDialog.showModal();
  newName.focus();
});
$('hb-new-cancel').addEventListener('click', () => newDialog.close());
$('hb-new-create').addEventListener('click', () => void createPage());
newName.addEventListener('keydown', (e) => e.key === 'Enter' && void createPage());

// ---- Read / edit ----
$('hb-edit').addEventListener('click', () => reader.setEditing(true));
$('hb-cancel').addEventListener('click', () => {
  if (reader.isDirty() && !window.confirm('Bỏ các thay đổi chưa lưu?')) return;
  reader.setEditing(false);
});
$('hb-save').addEventListener('click', () => void reader.save());
$('hb-source').addEventListener('input', () => reader.updatePreview());
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && reader.editing) {
    e.preventDefault();
    void reader.save();
  }
});
$('hb-pages').addEventListener('click', (e) => {
  const link = (e.target as Element).closest<HTMLElement>('a[data-id]');
  if (!link?.dataset['id']) return;
  e.preventDefault();
  void reader.open(link.dataset['id']);
});
window.addEventListener('popstate', () => {
  const id = pageFromUrl();
  if (id) void reader.open(id, { push: false });
});
window.addEventListener('beforeunload', (e) => {
  if (reader.isDirty()) e.preventDefault();
});

// Dev mode (npm run dev): a handbook/*.md file changed on disk -> refresh in place.
// Skipped while editing; saving then reports the conflict instead of overwriting.
window.__devHandbookChanged = async () => {
  if (reader.editing) return;
  reader.pages = await handbook.pages();
  const current = reader.current;
  if (current && reader.pages.some((p) => p.id === current.id)) await reader.open(current.id, { push: false, keepScroll: true });
  else reader.renderNav();
};

// ---- Start ----
try {
  const pages: unknown = await handbook.pages();
  // An old server without the handbook API answers with the page itself (not JSON)
  if (!Array.isArray(pages)) throw new Error('Server không có API sổ tay (đang chạy bản cũ).');
  reader.pages = pages;
  const first = reader.pages[0];
  if (!first) reader.showEmpty();
  else {
    const wanted = pageFromUrl();
    await reader.open(reader.pages.some((p) => p.id === wanted) && wanted ? wanted : first.id, { push: false });
  }
} catch (err) {
  reader.showLoadError(errorMessage(err));
}
