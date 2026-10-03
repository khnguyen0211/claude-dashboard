// Web login flow per account: start `claude auth login`, poll status, optional code paste.
// State lives here (not in the DOM) so card re-renders don't lose an in-progress login.
import { esc } from './html-escape.js';

const POLL_MS = 2000;

export function createLoginController({ api, toast, onDone }) {
  const active = new Map(); // accountId -> { status, url, error }
  const timers = new Map();

  function panelHtml(id) {
    const s = active.get(id);
    if (!s) return '';
    if (s.status === 'failed') {
      return `<div class="login-box error">Đăng nhập thất bại: ${esc(s.error)}
        <div class="actions"><button class="btn" data-act="login-dismiss" data-id="${id}">Đóng</button></div></div>`;
    }
    const link = s.url
      ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">Mở lại trang đăng nhập</a>`
      : 'Đang chờ link…';
    return `<div class="login-box">
      <strong>Đang chờ đăng nhập…</strong>
      <p>Trình duyệt đã mở tab đăng nhập. Chọn đúng account rồi bấm <em>Authorize</em> — trang này tự cập nhật. ${link}</p>
      <label class="code-row">Nếu trang hiện <em>code</em>, dán vào đây:
        <span><input type="text" id="code-${id}" spellcheck="false" autocomplete="off">
        <button class="btn primary" data-act="login-code" data-id="${id}">Gửi code</button></span>
      </label>
      <div class="actions"><button class="btn" data-act="login-cancel" data-id="${id}">Hủy</button></div>
    </div>`;
  }

  function paint(id) {
    const el = document.getElementById(`login-${id}`);
    if (el) el.innerHTML = panelHtml(id);
  }

  function stopPolling(id) {
    clearInterval(timers.get(id));
    timers.delete(id);
  }

  async function poll(id) {
    try {
      const s = await api(`/api/accounts/${id}/login`);
      if (s.status === 'success') {
        stopPolling(id);
        active.delete(id);
        toast('Đăng nhập thành công');
        onDone(id);
      } else if (s.status === 'waiting') {
        const prev = active.get(id);
        active.set(id, s);
        if (!prev?.url && s.url) paint(id); // only repaint when the link first appears (keeps typed code)
      } else {
        stopPolling(id);
        active.set(id, { status: 'failed', error: s.error || s.status });
        paint(id);
      }
    } catch (err) {
      stopPolling(id);
      active.set(id, { status: 'failed', error: err.message });
      paint(id);
    }
  }

  async function start(id, email) {
    const s = await api(`/api/accounts/${id}/login`, { email: email || undefined });
    active.set(id, s);
    paint(id);
    stopPolling(id);
    timers.set(id, setInterval(() => poll(id), POLL_MS));
  }

  async function handle(act, id) {
    if (act === 'login-web') {
      return start(id, document.getElementById(`email-${id}`)?.value.trim());
    }
    if (act === 'login-code') {
      const code = document.getElementById(`code-${id}`)?.value;
      await api(`/api/accounts/${id}/login/code`, { code });
      return toast('Đã gửi code, đang xác thực…');
    }
    if (act === 'login-cancel') await api(`/api/accounts/${id}/login/cancel`, {});
    stopPolling(id);
    active.delete(id);
    paint(id);
  }

  return {
    start, // start(id, email) — used by the connect-account popup
    panelHtml,
    handle,
    handles: (act) => act.startsWith('login-'),
    hasActive: () => [...active.values()].some((s) => s.status === 'waiting'),
  };
}
