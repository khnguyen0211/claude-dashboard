// Renders the collapsible account list: a compact summary row per account,
// details (profile, actions, usage) only when expanded. Every label comes from the Claude profile.
import { esc } from './html-escape.js';
import { fmtTokens } from './usage-panel-renderer.js';

const btn = (act, id, text, cls = '') => `<button class="btn ${cls}" data-act="${act}" data-id="${id}">${text}</button>`;

/** "PRO", "MAX 5x", "MAX 20x", "TEAM"… from the Claude profile. */
export function planLabel(a) {
  const plan = String(a.subscriptionType || '').toUpperCase();
  if (!plan) return '';
  const mult = String(a.rateLimitTier || '').match(/(\d+x)/i)?.[1];
  return plan === 'MAX' && mult ? `MAX ${mult}` : plan;
}

/** "Claude · PLAN · Name" (name falls back to email). */
export function titleHtml(a) {
  const plan = planLabel(a);
  const name = a.displayName || a.email || '—';
  return `Claude${plan ? ` <span class="plan">${esc(plan)}</span>` : ''} <span class="dot">·</span> ${esc(name)}`;
}

function avatarLetter(a) {
  return esc(String(a.displayName || a.email || '?').trim().charAt(0).toUpperCase());
}

function badge(a) {
  return a.connected ? '<span class="badge ok">Đang kết nối</span>' : '<span class="badge warn">Mất kết nối</span>';
}

function profileRows(a) {
  const rows = [
    ['Tên', a.displayName],
    ['Email', a.email],
    ['Gói', planLabel(a)],
    ['Tổ chức', a.organizationName],
    ['Thư mục config', a.configDir + (a.isDefault ? ' (mặc định)' : '')],
  ].filter(([, v]) => v);
  return `<dl class="profile">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
}

function actionButtons(a) {
  const del = a.isDefault ? '' : `<span class="spacer"></span>${btn('delete', a.id, 'Xóa', 'danger-ghost')}`;
  if (!a.connected) {
    // Previously connected, credentials gone/expired -> reconnect the same account
    return `<div class="login-form">
        <input type="hidden" id="email-${a.id}" value="${esc(a.email)}">
        ${btn('login-web', a.id, 'Kết nối lại', 'primary')}
        ${btn('login', a.id, 'Kết nối qua terminal')}
      </div>${del}`;
  }
  return btn('run', a.id, 'Mở Claude', 'primary') + btn('continue', a.id, 'Tiếp tục session') + btn('logout', a.id, 'Đăng xuất') + del;
}

/** Short usage figures for the collapsed row; filled in after usage loads. */
export function summaryUsageHtml(u) {
  if (!u) return '<span class="muted">…</span>';
  return `<span><b>${fmtTokens(u.windows.today.excludingCacheRead)}</b> hôm nay</span>
    <span><b>${fmtTokens(u.windows.last7d.excludingCacheRead)}</b> 7 ngày</span>`;
}

export function renderAccountItem(a, { open, loginPanelHtml }) {
  // Personal orgs are named "<email>'s Organization" — skip that in the summary line (still in details)
  const org = a.organizationName && !(a.email && a.organizationName.includes(a.email)) ? a.organizationName : '';
  const sub = [a.email, org].filter(Boolean).join(' · ');
  return `
    <details class="acc" data-id="${a.id}" ${open ? 'open' : ''}>
      <summary class="acc-row">
        <span class="chev" aria-hidden="true"></span>
        <span class="acc-avatar" aria-hidden="true">${avatarLetter(a)}</span>
        <span class="acc-main">
          <span class="acc-name">${titleHtml(a)}${a.isDefault ? ' <span class="tag">mặc định</span>' : ''}</span>
          <span class="acc-sub">${esc(sub)}</span>
        </span>
        <span class="acc-usage" id="sum-${a.id}">${summaryUsageHtml(null)}</span>
        ${badge(a)}
      </summary>
      <div class="acc-body">
        ${profileRows(a)}
        <div class="actions">${actionButtons(a)}</div>
        <div id="login-${a.id}">${loginPanelHtml}</div>
        <div class="usage" id="usage-${a.id}"><p class="empty">Đang tính usage…</p></div>
      </div>
    </details>`;
}
