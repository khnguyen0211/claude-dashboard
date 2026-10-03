// "Memory dùng chung theo dự án" section: lists projects whose accounts share
// <project>/.claude/memory, and opens the enable/disable dialog.
import { esc } from './html-escape.js';
import { createProjectMemoryDialog, trustChips } from './project-memory-dialog.js';

const folderName = (p) => p.split(/[\\/]/).filter(Boolean).pop();

function rowHtml(p) {
  return `<div class="pm-row">
    <div class="pm-main">
      <div class="acc-name">${esc(folderName(p.root))} ${p.isGitRepo ? '<span class="tag">git</span>' : ''}</div>
      <div class="acc-sub">${esc(p.root)}</div>
      <div class="chips">${trustChips(p.accounts)}</div>
    </div>
    <span class="muted pm-count">${p.sharedMemoryFiles} memory</span>
    <button class="btn" data-pm-disable="${esc(p.root)}">Tắt</button>
  </div>`;
}

export function createProjectMemorySection({ api, toast }) {
  const $list = document.getElementById('pm-list');
  let enabled = [];
  const dialog = createProjectMemoryDialog({ api, toast, onDone: () => load() });

  async function load() {
    try {
      const data = await api('/api/projects');
      enabled = data.enabled;
      dialog.setSuggestions(data.suggestions);
      $list.innerHTML = enabled.length
        ? enabled.map(rowHtml).join('')
        : '<p class="empty list-empty">Chưa có dự án nào. Mỗi account đang dùng memory riêng.</p>';
    } catch (err) {
      $list.innerHTML = `<p class="empty list-empty">Lỗi: ${esc(err.message)}</p>`;
    }
  }

  document.getElementById('pm-add').addEventListener('click', () => dialog.openEnable());
  $list.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-pm-disable]');
    if (b) dialog.openDisable(b.dataset.pmDisable);
  });

  return { load, isOpen: dialog.isOpen };
}
