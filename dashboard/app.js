// Dashboard controller: collapsible list of connected accounts, usage loading,
// action buttons, "connect account" popup and passkey-protected delete.
import { renderUsage } from './usage-panel-renderer.js';
import { createLoginController } from './login-panel-controller.js';
import { renderAccountItem, activationLabel } from './account-list-renderer.js';
import { summaryLimitsHtml, limitsPanelHtml } from './usage-limits-renderer.js';
import { createConnectAccountDialog } from './connect-account-dialog.js';
import { createDeleteAccountDialog } from './delete-account-dialog.js';
import { esc } from './html-escape.js';
import { createProjectMemorySection } from './project-memory-section.js';
import { api, createToast } from './dashboard-api-client.js';

const $list = document.getElementById('accounts');
const $cwd = document.getElementById('cwd');
const REFRESH_MS = 60_000;
const OPEN_KEY = 'openAccounts';

// Per-browser conveniences (remembered working dir + expanded rows)
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const openIds = new Set(store.get(OPEN_KEY, []));
const accountsById = new Map(); // latest account status, for the popups
const usageById = new Map();
$cwd.value = store.get('cwd', '');
$cwd.addEventListener('change', () => store.set('cwd', $cwd.value));

const toast = createToast(document.getElementById('toast'));

function setOpen(id, open) {
  open ? openIds.add(id) : openIds.delete(id);
  store.set(OPEN_KEY, [...openIds]);
}

const login = createLoginController({
  api,
  toast,
  onDone: async (id) => {
    if (!(await connectDialog.onLoginDone(id))) load();
  },
});

const connectDialog = createConnectAccountDialog({
  api,
  toast,
  login,
  getAccounts: () => [...accountsById.values()],
  onSaved: (id) => {
    setOpen(id, true); // show the new account expanded
    load();
  },
});

const projectMemory = createProjectMemorySection({ api, toast });

const deleteDialog = createDeleteAccountDialog({
  api,
  toast,
  onDone: (id) => {
    setOpen(id, false);
    load();
  },
});

async function loadUsage(a) {
  try {
    const u = await api(`/api/accounts/${a.id}/usage`);
    usageById.set(a.id, u);
    document.getElementById(`usage-${a.id}`).innerHTML = renderUsage(u);
  } catch (err) {
    const el = document.getElementById(`usage-${a.id}`);
    if (el) el.innerHTML = `<p class="empty">Lỗi đọc usage: ${esc(err.message)}</p>`;
  }
}

// Real limits from Claude Code's /usage (server caches ~90s; fresh = bypass, e.g. the Refresh button)
async function loadLimits(a, fresh) {
  if (!a.connected) return;
  let data;
  try {
    data = await api(`/api/accounts/${a.id}/limits${fresh ? '?fresh=1' : ''}`);
  } catch (err) {
    data = { fetchedAt: new Date().toISOString(), error: err.message, limits: [] };
  }
  const sum = document.getElementById(`lim-sum-${a.id}`);
  const panel = document.getElementById(`limits-${a.id}`);
  if (sum) sum.innerHTML = summaryLimitsHtml(data);
  if (panel) panel.innerHTML = limitsPanelHtml(data);
}

/** Header line: which account the whole machine is using right now. */
function renderActiveSummary(accounts) {
  const $count = document.getElementById('count');
  const active = accounts.find((a) => a.isActive);
  const total = `${accounts.length} account đã kết nối`;
  if (active) {
    $count.innerHTML = `Đang dùng: <b class="active-email">${esc(active.email || active.id)}</b> · ${total}`;
  } else if (accounts.length && !accounts.some((a) => 'isActive' in a)) {
    $count.innerHTML = `<span class="warn-text">⚠ Server dashboard đang chạy code cũ: restart (Ctrl+C rồi npm start) để thấy account đang dùng.</span>`;
  } else {
    $count.innerHTML = accounts.length ? `<span class="warn-text">⚠ Chưa có account nào đang dùng (~/.claude chưa đăng nhập)</span> · ${total}` : total;
  }
}

async function load({ fresh = false } = {}) {
  try {
    const accounts = await api('/api/accounts');
    accountsById.clear();
    accounts.forEach((a) => accountsById.set(a.id, a));
    renderActiveSummary(accounts);
    $list.innerHTML = accounts.length
      ? accounts.map((a) => renderAccountItem(a, { open: openIds.has(a.id), loginPanelHtml: login.panelHtml(a.id) })).join('')
      : '<p class="empty list-empty">Chưa có account nào. Bấm “Kết nối account”.</p>';
    // Token usage from logs is machine-wide (~/.claude), shown under the active account only
    await Promise.all([...accounts.filter((a) => a.isActive).map(loadUsage), ...accounts.map((a) => loadLimits(a, fresh))]);
  } catch (err) {
    $list.innerHTML = `<p class="empty list-empty">Không kết nối được server: ${esc(err.message)}</p>`;
  }
}

// Remember which rows are expanded across refreshes
$list.addEventListener('toggle', (e) => {
  const id = e.target.dataset?.id;
  if (id) setOpen(id, e.target.open);
}, true);

// Auto refresh must not wipe inputs while a login or a popup is in progress
const autoLoad = () => {
  if (login.hasActive() || document.getElementById('connect-dialog').open || deleteDialog.isOpen() || projectMemory.isOpen()) return;
  load();
  projectMemory.load();
};

async function runAction(act, id) {
  if (login.handles(act)) return login.handle(act, id);
  if (act === 'delete') return deleteDialog.openDelete(accountsById.get(id), usageById.get(id));
  if (act === 'activate') {
    const a = accountsById.get(id);
    toast(`Đang gửi "Hi" bằng ${a?.email || 'account'}…`);
    const r = await api(`/api/accounts/${id}/activate`, {});
    toast(`Đã bắt đầu phiên usage của ${a?.email || ''} lúc ${activationLabel(r)} · Claude: ${r.reply}`);
    return load();
  }
  if (act === 'switch') {
    const a = accountsById.get(id);
    if (!window.confirm(`Chuyển cả máy sang ${a?.email || 'account này'}?
Mọi session Claude Code đang chạy sẽ bị đóng (mở lại bằng claude --continue).`)) return;
    const r = await api(`/api/accounts/${id}/switch`, {});
    toast(`Đã chuyển sang ${a?.email || ''}${r.stopped ? ` · đóng ${r.stopped} session` : ''}`);
    return load({ fresh: true });
  }
  if (act === 'logout') {
    if (!window.confirm('Đăng xuất account này? Account vẫn ở trong dashboard với trạng thái "Mất kết nối".')) return;
    await api(`/api/accounts/${id}/logout`, {});
    toast('Đã đăng xuất');
    return load();
  }
  const r = await api(`/api/accounts/${id}/terminal`, { mode: act, cwd: $cwd.value });
  toast(act === 'login' ? 'Đã mở terminal — gõ /login rồi bấm Làm mới' : `Đã mở terminal tại ${r.cwd}`);
}

$list.addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  if (b.closest('summary')) e.preventDefault(); // row buttons must not expand/collapse it
  const label = b.textContent;
  b.disabled = true;
  if (b.dataset.act === 'activate') b.textContent = 'Đang gửi…';
  if (b.dataset.act === 'switch') b.textContent = 'Đang chuyển…';
  try {
    await runAction(b.dataset.act, b.dataset.id);
  } catch (err) {
    toast('Lỗi: ' + err.message);
  } finally {
    b.disabled = false;
    b.textContent = label;
  }
});

document.getElementById('connect').addEventListener('click', () => connectDialog.open());
document.getElementById('refresh').addEventListener('click', () => {
  load({ fresh: true });
  projectMemory.load();
});
document.getElementById('lock').addEventListener('click', async () => {
  await api('/api/auth/logout', {}).catch(() => {});
  location.href = '/';
});
// Refresh when returning from the terminal window, plus a slow periodic refresh
window.addEventListener('focus', autoLoad);
setInterval(autoLoad, REFRESH_MS);
load();
projectMemory.load();
