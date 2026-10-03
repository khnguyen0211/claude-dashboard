// Enable / disable shared memory for one project.
// Step 1: choose a folder -> server preview (project root, memory per account, trust).
// Step 2: confirm with Windows Hello -> server applies (purpose "memory-<action>:<projectId>").
import { esc } from './html-escape.js';
import { confirmWithPasskey, passkeyErrorMessage, WAITING_FOR_HELLO } from './passkey-step-up.js';

/** One chip per account: is the folder trusted (required for the project setting to apply)? */
export function trustChips(accounts) {
  return accounts
    .map((a) => (a.trusted
      ? `<span class="chip ok" title="Đã trust thư mục này">✓ ${esc(a.email || a.id)}</span>`
      : `<span class="chip warn" title="Lần đầu mở claude ở dự án này bằng account này sẽ hỏi trust — chọn Yes">! ${esc(a.email || a.id)}: chưa trust</span>`))
    .join('');
}

function previewHtml(s, mode) {
  const rows = s.accounts
    .map((a) => `<dt>${esc(a.email || a.id)}</dt><dd>${mode === 'enable' && a.privateMemoryFiles
      ? `${a.privateMemoryFiles} memory riêng → sẽ gộp vào memory chung`
      : `${a.privateMemoryFiles} memory riêng`}</dd>`)
    .join('');
  const notes = mode === 'enable'
    ? [`Ghi <code>autoMemoryDirectory</code> vào <code>${esc(s.settingsFile)}</code> (giữ nguyên các setting khác).`,
      s.isGitRepo ? 'Thêm <code>.claude/memory/</code> vào <code>.git/info/exclude</code> (không sửa .gitignore).' : '',
      'Memory riêng cũ của từng account được giữ nguyên làm bản dự phòng.']
    : ['Chỉ xoá <code>autoMemoryDirectory</code> khỏi settings. Các file memory trong thư mục dự án vẫn giữ nguyên.',
      'Từ lần mở sau, mỗi account quay lại dùng memory riêng.'];
  return `<dl class="profile">
      <dt>Dự án</dt><dd>${esc(s.root)}${s.isGitRepo ? ' (git repo)' : ''}</dd>
      <dt>Memory chung</dt><dd>${esc(s.sharedMemoryDir)} · ${s.sharedMemoryFiles} file</dd>
      ${rows}
    </dl>
    <div class="chips">${trustChips(s.accounts)}</div>
    ${s.otherDirConfigured ? `<p class="sa-warning">Dự án đang trỏ memory tới thư mục khác: ${esc(s.otherDirConfigured)} — sẽ bị thay.</p>` : ''}
    <ul class="pm-notes">${notes.filter(Boolean).map((n) => `<li>${n}</li>`).join('')}</ul>`;
}

export function createProjectMemoryDialog({ api, toast, onDone }) {
  const $ = (id) => document.getElementById(id);
  const dialog = $('pm-dialog');
  let mode = 'enable';
  let preview = null;

  function setStatus(text, kind = '') {
    $('pm-status').textContent = text;
    $('pm-status').className = `dialog-status ${kind}`;
  }

  function showPreview(s) {
    preview = s;
    $('pm-preview').innerHTML = previewHtml(s, mode);
    $('pm-confirm').disabled = mode === 'enable' && s.enabled;
    setStatus(mode === 'enable' && s.enabled ? 'Dự án này đã bật memory dùng chung.' : 'Kiểm tra thông tin rồi xác thực Windows Hello (PIN).');
  }

  async function check() {
    preview = null;
    $('pm-preview').innerHTML = '';
    $('pm-confirm').disabled = true;
    try {
      showPreview(await api('/api/projects/status', { path: $('pm-path').value.trim() }));
    } catch (err) {
      setStatus(err.message, 'error');
    }
  }

  async function confirm() {
    if (!preview) return;
    $('pm-confirm').disabled = true;
    setStatus(WAITING_FOR_HELLO);
    try {
      const assertion = await confirmWithPasskey(api, `memory-${mode}`, preview.id);
      const r = await api(`/api/projects/${mode}`, { path: preview.root, assertion });
      dialog.close();
      toast(mode === 'enable'
        ? `Đã bật · gộp ${r.merge.copied.length} memory${r.merge.keptBoth.length ? `, ${r.merge.keptBoth.length} bản trùng tên cần xem lại` : ''}`
        : 'Đã tắt memory dùng chung cho dự án');
      onDone();
    } catch (err) {
      setStatus(passkeyErrorMessage(err), 'error');
      $('pm-confirm').disabled = false;
    }
  }

  function open(nextMode, path = '') {
    mode = nextMode;
    preview = null;
    $('pm-title').textContent = mode === 'enable' ? 'Bật memory dùng chung cho dự án' : 'Tắt memory dùng chung';
    $('pm-path-row').hidden = mode !== 'enable';
    $('pm-path').value = path;
    $('pm-preview').innerHTML = '';
    $('pm-confirm').textContent = mode === 'enable' ? 'Xác thực passkey & Bật' : 'Xác thực passkey & Tắt';
    $('pm-confirm').disabled = true;
    setStatus(mode === 'enable' ? 'Chọn thư mục dự án rồi bấm Kiểm tra.' : '');
    dialog.showModal();
    if (mode === 'enable') $('pm-path').focus();
    else check();
  }

  $('pm-check').addEventListener('click', check);
  $('pm-path').addEventListener('keydown', (e) => e.key === 'Enter' && check());
  $('pm-confirm').addEventListener('click', confirm);
  $('pm-cancel').addEventListener('click', () => dialog.close());

  return {
    openEnable: () => open('enable'),
    openDisable: (root) => open('disable', root),
    setSuggestions: (roots) => {
      $('pm-suggestions').innerHTML = roots.map((r) => `<option value="${esc(r)}"></option>`).join('');
    },
    isOpen: () => dialog.open,
  };
}
