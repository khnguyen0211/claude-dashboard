// "Dùng account này" popup: shows every Claude Code process the switch will close (owner's
// decision: a switch closes all of them), then switches with exactly that confirmed list.
// If a new session appeared meanwhile the server answers 409 with the fresh list: shown again.
import { esc } from './html-escape.js';

const KIND_LABELS = {
  interactive: 'Session',
  background: 'Session chạy nền',
  'chrome-bridge': 'Cầu nối Claude in Chrome',
  process: 'Tiến trình Claude Code',
};

/** One row per process: kind, session name, folder; the session this dashboard runs inside is flagged. */
export function sessionListHtml(sessions) {
  if (!sessions.length) return '<p class="meta">Không có session Claude Code nào đang chạy.</p>';
  const rows = sessions.map((s) => {
    const kind = KIND_LABELS[s.kind] || s.kind;
    const title = s.name ? `${kind} · ${s.name}` : kind;
    const where = s.cwd || s.commandLine;
    const self = s.isAncestor ? ' <span class="badge warn">chứa dashboard này</span>' : '';
    return `<li><span class="session-title">${esc(title)}${self}</span><code class="session-where">${esc(where)}</code></li>`;
  });
  return `<ul class="session-list">${rows.join('')}</ul>`;
}

export function createSwitchAccountDialog({ api, toast, onDone }) {
  const $ = (id) => document.getElementById(id);
  const dialog = $('switch-dialog');
  let account = null;
  let sessions = [];

  function setStatus(text, kind = '') {
    $('sw-status').textContent = text;
    $('sw-status').className = `dialog-status ${kind}`;
  }

  function showSessions(list) {
    sessions = list;
    $('sw-sessions').innerHTML = sessionListHtml(list);
    $('sw-summary').innerHTML = list.length
      ? `Sẽ đóng ${list.length} tiến trình Claude Code (mở lại conversation bằng <code>claude --continue</code>):`
      : 'Không có gì cần đóng.';
  }

  async function open(a) {
    account = a;
    $('sw-email').textContent = a.email || a.id;
    $('sw-sessions').innerHTML = '';
    $('sw-summary').textContent = 'Đang kiểm tra session Claude Code đang chạy…';
    $('sw-confirm').disabled = true;
    setStatus('');
    dialog.showModal();
    try {
      showSessions((await api(`/api/accounts/${a.id}/switch-preview`)).sessions);
      $('sw-confirm').disabled = false;
    } catch (err) {
      setStatus(err.message, 'error');
    }
  }

  async function confirm() {
    $('sw-confirm').disabled = true;
    setStatus('Đang chuyển…');
    try {
      const r = await api(`/api/accounts/${account.id}/switch`, { confirmedPids: sessions.map((s) => s.pid) });
      const email = account.email || '';
      dialog.close();
      toast(`Đã chuyển sang ${email}${r.stopped ? ` · đóng ${r.stopped} tiến trình` : ''}`);
      onDone();
    } catch (err) {
      if (err.status === 409 && err.data?.sessions) showSessions(err.data.sessions);
      setStatus(err.message, 'error');
    } finally {
      $('sw-confirm').disabled = false;
    }
  }

  $('sw-confirm').addEventListener('click', confirm);
  $('sw-cancel').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { account = null; });

  return { open, isOpen: () => dialog.open };
}
