// "Kết nối account" popup. An account only enters the dashboard after it has
// successfully connected to Claude AND the user presses "Lưu".
// Login needs a config dir, so a hidden *draft* is created when login starts;
// "Hủy" discards it (server deletes the draft dir), "Lưu" commits it.
import { esc } from './html-escape.js';
import { planLabel } from './account-list-renderer.js';

export function createConnectAccountDialog({ api, toast, login, getAccounts, onSaved }) {
  const $ = (id) => document.getElementById(id);
  const dialog = $('connect-dialog');
  const slot = () => $('connect-login-area').querySelector('.slot');
  let draftId = null;
  let busy = false;

  function setStatus(html, kind = '') {
    $('connect-status').innerHTML = html;
    $('connect-status').className = `dialog-status ${kind}`;
  }

  function setSaveEnabled(on) {
    $('connect-save').disabled = !on;
  }

  function reset() {
    draftId = null;
    $('connect-email').value = '';
    $('connect-login-btn').hidden = false;
    $('connect-profile').hidden = true;
    slot().innerHTML = '';
    slot().removeAttribute('id');
    setSaveEnabled(false);
    setStatus('Đăng nhập Claude để kết nối. Nút Lưu chỉ mở khi kết nối thành công.');
  }

  async function startLogin() {
    if (!draftId) {
      ({ id: draftId } = await api('/api/accounts', {}));
      slot().id = `login-${draftId}`; // login controller paints into login-<id>
    }
    $('connect-login-btn').hidden = true;
    setStatus('');
    await login.start(draftId, $('connect-email').value.trim());
  }

  /** Called by the login controller when a login finishes. Returns true if handled. */
  async function onLoginDone(id) {
    if (id !== draftId) return false;
    const s = await api(`/api/accounts/${id}/status`);
    if (!s.connected) {
      setStatus('Đăng nhập xong nhưng chưa đọc được hồ sơ Claude. Thử lại.', 'error');
      $('connect-login-btn').hidden = false;
      return true;
    }
    $('connect-profile').hidden = false;
    $('connect-profile').innerHTML = `<dl class="profile">
      <dt>Tên</dt><dd>${esc(s.displayName || '—')}</dd>
      <dt>Email</dt><dd>${esc(s.email)}</dd>
      <dt>Gói</dt><dd>${esc(planLabel(s) || '—')}</dd>
      ${s.organizationName ? `<dt>Tổ chức</dt><dd>${esc(s.organizationName)}</dd>` : ''}</dl>`;
    const dup = getAccounts().find((a) => a.accountUuid === s.accountUuid);
    if (dup) {
      setStatus(`Account <b>${esc(s.email)}</b> đã có trong dashboard — không thể thêm trùng.`, 'error');
      $('connect-login-btn').hidden = false;
      $('connect-login-btn').textContent = 'Đăng nhập account khác';
      return true;
    }
    setStatus('✓ Kết nối thành công. Kiểm tra thông tin rồi bấm Lưu.', 'ok');
    setSaveEnabled(true);
    return true;
  }

  async function save() {
    if (!draftId) return;
    const s = await api(`/api/accounts/${draftId}/commit`, {});
    draftId = null; // committed — closing must not discard it
    dialog.close();
    toast(`Đã thêm ${s.email}`);
    onSaved(s.id);
  }

  async function discard() {
    if (!draftId) return;
    const id = draftId;
    draftId = null;
    await login.handle('login-cancel', id).catch(() => {});
    await api(`/api/accounts/${id}/discard`, {}).catch(() => {});
  }

  async function guarded(fn) {
    if (busy) return;
    busy = true;
    try {
      await fn();
    } catch (err) {
      setStatus(esc(err.message), 'error');
    } finally {
      busy = false;
    }
  }

  $('connect-login-btn').addEventListener('click', () => guarded(startLogin));
  $('connect-save').addEventListener('click', () => guarded(save));
  $('connect-cancel').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => discard()); // Esc, Hủy, or programmatic close
  // Login panel buttons (Gửi code / Hủy / Đóng) inside the popup
  dialog.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act^="login-"]');
    if (!b) return;
    guarded(async () => {
      await login.handle(b.dataset.act, b.dataset.id);
      if (b.dataset.act !== 'login-code') $('connect-login-btn').hidden = false; // allow retry
    });
  });

  return {
    open() {
      reset();
      $('connect-login-btn').textContent = 'Đăng nhập Claude';
      dialog.showModal();
      $('connect-email').focus();
    },
    onLoginDone,
  };
}
