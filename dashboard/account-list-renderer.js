// Renders the collapsible account list: a compact summary row per account (with /usage limits),
// details (profile, actions, usage) only when expanded. Every label comes from the Claude profile.
// Single-active-account model: exactly one account is "Đang dùng" (its token is in ~/.claude, used by
// every session); the others get a "Chuyển sang" button that switches the whole machine.
import { esc } from './html-escape.js';
import { summaryLimitsHtml, limitsPanelHtml } from './usage-limits-renderer.js';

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
  if (a.identityMismatch) {
    return '<span class="badge warn" title="Kho token đang đăng nhập một account Claude khác. Bấm Kết nối lại và chọn đúng account.">Sai account</span>';
  }
  if (!a.connected) return '<span class="badge warn">Mất kết nối</span>';
  return a.isActive ? '<span class="badge active">● ĐANG DÙNG</span>' : '<span class="badge ok">Sẵn sàng</span>';
}

/** Switch button in the collapsed row, for connected accounts that are not active. */
function switchButton(a) {
  if (!a.connected || a.isActive) return '';
  return `<button class="btn btn-switch" data-act="switch" data-id="${a.id}" title="Dùng account này cho cả máy (mọi terminal, mọi session) tới lần switch sau">⇄ Dùng account này</button>`;
}

/** "08:57 hôm nay" / "08:57 · 05/10" for the last "Hi" sent from the Activate button. */
export function activationLabel(act) {
  if (!act?.at) return '';
  // Formatted by hand: Intl vi-VN date separators differ between Node and browsers
  const d = new Date(act.at);
  const pad = (n) => String(n).padStart(2, '0');
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (d.toDateString() === new Date().toDateString()) return `${time} hôm nay`;
  return `${time} · ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

/**
 * "Start usage window" in the collapsed row: sends "Hi" so a WAITING account's 5-hour window starts
 * now, ready for the next switch. Not shown for the account in use (its window runs anyway) and
 * deliberately not called "Activate": that word reads as "make this the active account".
 */
function startWindowButton(a) {
  if (!a.connected || a.isActive) return '';
  const last = activationLabel(a.lastActivation);
  const title = `Gửi "Hi" bằng account này để phiên usage 5 giờ của nó bắt đầu chạy ngay (KHÔNG đổi account đang dùng)${last ? `. Lần cuối: ${last}` : ''}`;
  return `<button class="btn btn-activate" data-act="activate" data-id="${a.id}" title="${esc(title)}">⚡ Bắt đầu phiên</button>`;
}

function profileRows(a) {
  const rows = [
    ['Tên', a.displayName],
    ['Email', a.email],
    ['Gói', planLabel(a)],
    ['Tổ chức', a.organizationName],
    a.isActive ? ['Token', `${a.configDir} (đang dùng)`] : ['Kho token', a.vaultDir],
    ['Bắt đầu phiên lần cuối', activationLabel(a.lastActivation)],
  ].filter(([, v]) => v);
  return `<dl class="profile">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
}

function actionButtons(a) {
  const del = a.isActive ? '' : `<span class="spacer"></span>${btn('delete', a.id, 'Xóa', 'danger-ghost')}`;
  if (!a.connected) {
    // Previously connected, credentials gone/expired -> reconnect the same account
    return `<div class="login-form">
        <input type="hidden" id="email-${a.id}" value="${esc(a.email)}">
        ${btn('login-web', a.id, 'Kết nối lại', 'primary')}
        ${btn('login', a.id, 'Kết nối qua terminal')}
      </div>${del}`;
  }
  if (!a.isActive) return btn('switch', a.id, '⇄ Dùng account này', 'primary') + btn('logout', a.id, 'Đăng xuất') + del;
  return btn('run', a.id, 'Mở Claude', 'primary') + btn('continue', a.id, 'Tiếp tục session') + btn('logout', a.id, 'Đăng xuất');
}

export function renderAccountItem(a, { open, loginPanelHtml }) {
  // Personal orgs are named "<email>'s Organization" — skip that in the summary line (still in details)
  const org = a.organizationName && !(a.email && a.organizationName.includes(a.email)) ? a.organizationName : '';
  const sub = [a.email, org].filter(Boolean).join(' · ');
  return `
    <details class="acc${a.isActive ? ' is-active' : ''}" data-id="${a.id}" ${open ? 'open' : ''}>
      <summary class="acc-row">
        <span class="chev" aria-hidden="true"></span>
        <span class="acc-avatar" aria-hidden="true">${avatarLetter(a)}</span>
        <span class="acc-main">
          <span class="acc-name" title="${esc(a.displayName || a.email || '')}">${titleHtml(a)}</span>
          <span class="acc-sub">${esc(sub)}</span>
        </span>
        <span class="acc-row-side">
          <span class="acc-usage" id="lim-sum-${a.id}">${a.connected ? summaryLimitsHtml(null) : ''}</span>
          ${switchButton(a)}
          ${startWindowButton(a)}
          ${badge(a)}
        </span>
      </summary>
      <div class="acc-body">
        ${profileRows(a)}
        <div class="actions">${actionButtons(a)}</div>
        <div id="login-${a.id}">${loginPanelHtml}</div>
        ${a.connected ? `<div class="limits" id="limits-${a.id}">${limitsPanelHtml(null)}</div>` : ''}
        ${a.isActive ? `<div class="usage" id="usage-${a.id}"><p class="empty">Đang tính usage…</p></div>` : ''}
      </div>
    </details>`;
}
