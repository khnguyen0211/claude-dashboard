// The accounts that can be used next, as a table (overview of "Hải đăng", plan 11): who, session, week, and the one thing to do
// with each (use it, or reconnect it). A row opens the account on the Accounts page.
import { html, type TemplateResult } from 'lit';
import type { AccountView } from '../../shared/api-types.ts';
import { badgeOf, can, displayName } from '../../dashboard/account-row-view.ts';
import type { AccountRowContext } from '../../dashboard/components/account-row-context.ts';
import { commandButton } from '../../dashboard/components/command-button.ts';
import { staleKey } from '../../dashboard/dashboard-store.ts';
import { icon } from '../admin-icons.ts';
import { accountUrl } from '../admin-urls.ts';
import { limitCell } from './limit-parts.ts';
import { tr } from '../../shared/i18n.ts';

export const SWITCH_TITLE = tr(
  'Use this account for the whole machine (every terminal, every session) until the next switch',
  'Dùng account này cho cả máy (mọi terminal, mọi session) tới lần chuyển sau',
);

/** "Dùng" / "Kết nối lại": the account's main action, from allowedActions. */
export function mainAction(ctx: AccountRowContext, a: AccountView, cls = ''): TemplateResult {
  if (can(a, 'login')) return html`<a class="btn ${cls}" href=${accountUrl(a.id)}>${tr('Reconnect', 'Kết nối lại')}</a>`;
  return html`${commandButton(ctx, a, 'switch', html`${icon('swap')}${tr('Use', 'Dùng')}`, `btn-switch ${cls}`, SWITCH_TITLE)}`;
}

function row(ctx: AccountRowContext, a: AccountView): TemplateResult {
  const report = ctx.state.limits.get(a.id);
  const stale = ctx.state.stale.has(staleKey('limits', a.id)) ? 'is-stale' : '';
  return html`<tr data-key="a-${a.id}" data-account=${a.id}>
    <td class="a-name">
      <a class="ad-row-link" href=${accountUrl(a.id)}><b>${displayName(a)}</b></a
      ><small title=${a.email ?? ''}>${a.email ?? ''}</small>
    </td>
    ${
      can(a, 'readLimits')
        ? html`<td class="a-lim ${stale}" data-label="${tr('Session', 'Phiên')}">${limitCell(report, 'session')}</td>
            <td class="a-lim ${stale}" data-label="${tr('Week', 'Tuần')}">${limitCell(report, 'week')}</td>`
        : html`<td class="a-off" colspan="2" title=${badgeOf(a).title ?? ''}>${badgeOf(a).text}</td>`
    }
    <td class="a-act">${mainAction(ctx, a)}</td>
  </tr>`;
}

export const accountTable = (ctx: AccountRowContext, accounts: readonly AccountView[]): TemplateResult =>
  html`<table class="tb acs">
    <thead>
      <tr>
        <th class="a-name">Account</th>
        <th class="a-lim">${tr('Session, 5 hours', 'Phiên, 5 giờ')}</th>
        <th class="a-lim">${tr('Week, 7 days', 'Tuần, 7 ngày')}</th>
        <th class="a-act"></th>
      </tr>
    </thead>
    <tbody>
      ${accounts.map((a) => row(ctx, a))}
    </tbody>
  </table>`;
