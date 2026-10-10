// One collapsible account: a compact summary row (name, limits, quick buttons, badge) and, when
// expanded, the profile, the action buttons, the login box, limits and token usage. Every button and
// panel is there because the API lists its action in `allowedActions`.
import { html, nothing, type TemplateResult } from 'lit';
import { planLabel } from '../../shared/account-format.ts';
import type { AccountView } from '../../shared/api-types.ts';
import { avatarLetter, badgeOf, can, displayName, profileRows, startWindowTitle, subtitle } from '../account-row-view.ts';
import type { AccountCommandId, ActionRegistry } from '../action-registry.ts';
import type { DashboardState } from '../dashboard-store.ts';
import { accountProfile } from './account-profile.ts';
import { loginPanel, type LoginPanelActions } from './login-panel.ts';
import { tokenUsage } from './token-usage.ts';
import { limitsPanel, limitsSummary } from './usage-limits.ts';

export interface AccountRowContext {
  readonly state: DashboardState;
  readonly commands: ActionRegistry;
  readonly login: LoginPanelActions;
  run(id: AccountCommandId, account: AccountView, event: Event): void;
  toggled(id: string, open: boolean): void;
}

const SWITCH_TITLE = 'Dùng account này cho cả máy (mọi terminal, mọi session) tới lần switch sau';

function button(ctx: AccountRowContext, a: AccountView, id: AccountCommandId, label: string, cls = ''): TemplateResult | typeof nothing {
  if (!ctx.commands.isAvailable(id, a)) return nothing;
  const busy = ctx.state.busy.has(`${id}:${a.id}`);
  return html`<button class="btn ${cls}" data-act=${id} data-id=${a.id} ?disabled=${busy} @click=${(e: Event) => ctx.run(id, a, e)}>
    ${busy ? (ctx.commands.busyLabel(id) ?? label) : label}
  </button>`;
}

function title(a: AccountView): TemplateResult {
  const plan = planLabel(a);
  return html`Claude${plan ? html` <span class="plan">${plan}</span>` : nothing} <span class="dot">·</span> ${displayName(a)}`;
}

function summary(ctx: AccountRowContext, a: AccountView): TemplateResult {
  const badge = badgeOf(a);
  return html`<summary class="acc-row">
    <span class="chev" aria-hidden="true"></span>
    <span class="acc-avatar" aria-hidden="true">${avatarLetter(a)}</span>
    <span class="acc-main">
      <span class="acc-name" title=${a.displayName || a.email || ''}>${title(a)}</span>
      <span class="acc-sub">${subtitle(a)}</span>
    </span>
    <span class="acc-row-side">
      <span class="acc-usage" id=${`lim-sum-${a.id}`}>${can(a, 'readLimits') ? limitsSummary(ctx.state.limits.get(a.id)) : nothing}</span>
      ${
        ctx.commands.isAvailable('switch', a)
          ? html`<button
              class="btn btn-switch"
              data-act="switch"
              data-id=${a.id}
              title=${SWITCH_TITLE}
              @click=${(e: Event) => ctx.run('switch', a, e)}
            >
              ⇄ Dùng account này
            </button>`
          : nothing
      }
      ${
        ctx.commands.isAvailable('activate', a)
          ? html`<button
              class="btn btn-activate"
              data-act="activate"
              data-id=${a.id}
              title=${startWindowTitle(a)}
              ?disabled=${ctx.state.busy.has(`activate:${a.id}`)}
              @click=${(e: Event) => ctx.run('activate', a, e)}
            >
              ${ctx.state.busy.has(`activate:${a.id}`) ? 'Đang gửi…' : '⚡ Bắt đầu phiên'}
            </button>`
          : nothing
      }
      <span class="badge ${badge.cls}" title=${badge.title ?? nothing}>${badge.text}</span>
    </span>
  </summary>`;
}

function actionButtons(ctx: AccountRowContext, a: AccountView): TemplateResult {
  const del = ctx.commands.isAvailable('delete', a)
    ? html`<span class="spacer"></span>${button(ctx, a, 'delete', 'Xóa', 'danger-ghost')}`
    : nothing;
  if (can(a, 'login')) {
    // Previously connected, credentials gone or another account in the vault -> reconnect the same account
    return html`<div class="login-form">
        ${button(ctx, a, 'login-web', 'Kết nối lại', 'primary')} ${button(ctx, a, 'login-terminal', 'Kết nối qua terminal')}
      </div>
      ${del}`;
  }
  return html`${button(ctx, a, 'switch', '⇄ Dùng account này', 'primary')}${button(ctx, a, 'run', 'Mở Claude', 'primary')}${button(
    ctx,
    a,
    'continue',
    'Tiếp tục session',
  )}${button(ctx, a, 'logout', 'Đăng xuất')}${del}`;
}

export function accountRow(ctx: AccountRowContext, a: AccountView): TemplateResult {
  const open = ctx.state.openIds.has(a.id);
  return html`<details
    class="acc${a.state === 'active' ? ' is-active' : ''}"
    data-id=${a.id}
    .open=${open}
    @toggle=${(e: Event) => ctx.toggled(a.id, (e.target as HTMLDetailsElement).open)}
  >
    ${summary(ctx, a)}
    <div class="acc-body">
      ${accountProfile(profileRows(a))}
      <div class="actions">${actionButtons(ctx, a)}</div>
      <div id=${`login-${a.id}`}>${loginPanel(a.id, ctx.state.logins.get(a.id), ctx.login)}</div>
      ${can(a, 'readLimits') ? html`<div class="limits" id=${`limits-${a.id}`}>${limitsPanel(ctx.state.limits.get(a.id))}</div>` : nothing}
      ${can(a, 'readTokenUsage') ? html`<div class="usage" id=${`usage-${a.id}`}>${tokenUsage(ctx.state.usage.get(a.id))}</div>` : nothing}
    </div>
  </details>`;
}
