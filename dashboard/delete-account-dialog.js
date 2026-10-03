// Delete confirmation popup. Shows the account's key details again, then requires a
// fresh Windows Hello assertion; the server verifies it was made for exactly
// "delete:<this account>" and is single-use.
import { esc } from './html-escape.js';
import { planLabel } from './account-list-renderer.js';
import { fmtTokens } from './usage-panel-renderer.js';
import { confirmWithPasskey, passkeyErrorMessage, WAITING_FOR_HELLO } from './passkey-step-up.js';

function infoRows(a, usage) {
  const rows = [
    ['Tên', a.displayName],
    ['Email', a.email],
    ['Gói', planLabel(a)],
    ['Tổ chức', a.organizationName],
    ['Thư mục config', a.configDir],
    ['Trạng thái', a.connected ? 'Đang kết nối' : 'Mất kết nối'],
    ['Usage 30 ngày', usage ? `${fmtTokens(usage.windows.last30d.excludingCacheRead)} tokens · ${usage.windows.last30d.sessions} session` : null],
  ].filter(([, v]) => v);
  return `<dl class="profile">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
}

export function createDeleteAccountDialog({ api, toast, onDone }) {
  const $ = (id) => document.getElementById(id);
  const dialog = $('sensitive-dialog');
  let account = null;

  function setStatus(text, kind = '') {
    $('sa-status').textContent = text;
    $('sa-status').className = `dialog-status ${kind}`;
  }

  function updateDeleteWarning() {
    $('sa-delete-warning').textContent = $('sa-delete-dir').checked
      ? 'Sẽ đăng xuất và XÓA VĨNH VIỄN thư mục config: thông tin đăng nhập, lịch sử session, memory của account này. Không thể hoàn tác.'
      : 'Chỉ gỡ khỏi dashboard. Thư mục config và thông tin đăng nhập vẫn còn trên máy.';
  }

  function openDelete(a, usage) {
    account = a;
    $('sa-info').innerHTML = infoRows(a, usage);
    $('sa-delete-dir').checked = false;
    $('sa-dir-path').textContent = a.configDir;
    updateDeleteWarning();
    setStatus('Thao tác này cần xác thực Windows Hello (PIN).');
    dialog.showModal();
    $('sa-cancel').focus(); // default focus on the safe button
  }

  async function confirm() {
    const deleteDir = $('sa-delete-dir').checked;
    $('sa-confirm').disabled = true;
    setStatus(WAITING_FOR_HELLO);
    try {
      const assertion = await confirmWithPasskey(api, 'delete', account.id);
      await api(`/api/accounts/${account.id}/delete`, { deleteDir, assertion });
      const id = account.id;
      dialog.close();
      toast(deleteDir ? 'Đã xóa account và thư mục config' : 'Đã gỡ account khỏi dashboard');
      onDone(id);
    } catch (err) {
      setStatus(passkeyErrorMessage(err), 'error');
    } finally {
      $('sa-confirm').disabled = false;
    }
  }

  $('sa-delete-dir').addEventListener('change', updateDeleteWarning);
  $('sa-confirm').addEventListener('click', confirm);
  $('sa-cancel').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => (account = null));

  return { openDelete, isOpen: () => dialog.open };
}
