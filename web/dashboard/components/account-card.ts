// One account that is not the active one, as a card: who it is, its state, two limit meters and the
// actions its state allows (switch, start a usage window, or reconnect). "Chi tiết" opens the vault
// path, the last "Bắt đầu phiên", the other limits (e.g. Opus) and the remove/logout actions.
import { html, nothing, type TemplateResult } from 'lit';
import { activationLabel, planLabel } from '../../shared/account-format.ts';
import type { AccountView } from '../../shared/api-types.ts';
import { avatarLetter, badgeOf, can, displayName, startWindowTitle, subtitle } from '../account-row-view.ts';
import type { AccountRowContext } from './account-row-context.ts';
import { staleKey } from '../dashboard-store.ts';
import { commandButton } from './command-button.ts';
import { cardMeters, otherLimits } from './limit-views.ts';
import { loginPanel } from './login-panel.ts';
import { ghostCardMeters } from './loading-ghosts.ts';
import { tr } from '../../shared/i18n.ts';

export type { AccountRowContext };

const SWITCH_TITLE = tr(
  'Use this account for the whole machine (every terminal, every session) until the next switch',
  'Dùng account này cho cả máy (mọi terminal, mọi session) tới lần switch sau',
);
const NOTES: Partial<Record<AccountView['state'], TemplateResult>> = {
  disconnected: html`${tr('The token expired or was signed out. Reconnect to use it again.', 'Token đã hết hạn hoặc đã đăng xuất. Kết nối lại để dùng tiếp.')}`,
  mismatch: html`${tr('The token vault holds', 'Kho token đang đăng nhập một account Claude')}
    <b>${tr('another', 'khác')}</b>${tr('Claude account. Reconnect and pick the right account.', '. Kết nối lại và chọn đúng account.')}`,
};

const chevron = html`<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
  <path d="M6 9l6 6 6-6" />
</svg>`;

function details(ctx: AccountRowContext, a: AccountView): TemplateResult {
  const last = activationLabel(a.lastActivation);
  return html`<div class="card-details">
    <dl class="kv">
      <dt>${tr('Token vault', 'Kho token')}</dt>
      <dd class="path">
        <code>${a.vaultDir}</code
        ><button
          class="copy"
          type="button"
          title="${tr('Copy path', 'Copy đường dẫn')}"
          aria-label="${tr('Copy path', 'Copy đường dẫn')}"
          @click=${() => ctx.copy(a.vaultDir)}
        >
          ⧉
        </button>
      </dd>
      ${
        last
          ? html`<dt>${tr('Last session started', 'Bắt đầu phiên lần cuối')}</dt>
              <dd>${last}</dd>`
          : nothing
      }
    </dl>
    ${can(a, 'readLimits') ? otherLimits(ctx.state.limits.get(a.id)) : nothing}
    <div class="danger-row">
      ${commandButton(ctx, a, 'logout', tr('Sign out', 'Đăng xuất'), 'sm ghost')}${commandButton(ctx, a, 'delete', tr('Remove', 'Xóa'), 'sm danger-ghost')}
    </div>
  </div>`;
}

export function accountCard(ctx: AccountRowContext, a: AccountView, index: number): TemplateResult {
  const open = ctx.state.openIds.has(a.id);
  const badge = badgeOf(a);
  const plan = planLabel(a);
  const note = NOTES[a.state];
  return html`<article
    class="acc-card glow-card glass rise ${open ? 'is-open' : ''}"
    style="--i:${3 + index * 0.6}"
    data-account=${a.id}
    data-id=${a.id}
  >
    <div class="card-top">
      <span class="avatar" aria-hidden="true">${avatarLetter(a)}</span>
      <div class="card-name">
        <b title=${a.displayName || a.email || ''}>${displayName(a)}${plan ? html`<span class="plan">${plan}</span>` : nothing}</b>
        <span title=${subtitle(a)}>${subtitle(a)}</span>
      </div>
      <span class="badge ${badge.cls}" title=${badge.title ?? nothing}>${badge.text}</span>
    </div>
    ${note ? html`<div class="card-note">${note}</div>` : nothing}
    ${can(a, 'readLimits') ? cardMeters(ctx.state.limits.get(a.id), ctx.state.stale.has(staleKey('limits', a.id))) : nothing}
    <div class="card-actions">
      ${commandButton(ctx, a, 'switch', tr('⇄ Use this account', '⇄ Dùng account này'), 'sm primary btn-switch', SWITCH_TITLE)}
      ${commandButton(ctx, a, 'activate', tr('⚡ Start session', '⚡ Bắt đầu phiên'), 'sm btn-activate', startWindowTitle(a))}
      ${commandButton(ctx, a, 'login-web', tr('Reconnect', 'Kết nối lại'), 'sm primary')}
      ${commandButton(ctx, a, 'login-terminal', tr('In a terminal', 'Qua terminal'), 'sm')}
      <button class="more" type="button" aria-expanded=${open ? 'true' : 'false'} @click=${() => ctx.toggled(a.id, !open)}>
        ${tr('Details', 'Chi tiết')} ${chevron}
      </button>
    </div>
    ${loginPanel(a.id, ctx.state.logins.get(a.id), ctx.login)} ${open ? details(ctx, a) : nothing}
  </article>`;
}

/** First load (account list not here yet): two cards' real shape, faded. */
export const cardSkeletons = html`${[0, 1].map(
  () =>
    html`<article class="acc-card glow-card glass" aria-hidden="true">
      <div class="card-top">
        <span class="avatar sk"></span>
        <div class="card-name">
          <span class="ghost-line" style="width:60%;height:12px"></span>
          <span class="ghost-line" style="width:80%;margin-top:8px"></span>
        </div>
      </div>
      ${ghostCardMeters}
      <div class="card-actions"><span class="ghost-line" style="width:150px;height:30px;border-radius:9px"></span></div>
    </article>`,
)}`;
