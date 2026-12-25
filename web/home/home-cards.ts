// The cards of the unlocked home page (plan 12), like a quay in front of the sea: the account in use with its limits and the
// pages, the other accounts, the conversations to continue. Same figures, commands and links as the pages behind them.
import { html, nothing, type TemplateResult } from 'lit';
import type { AccountView } from '../shared/api-types.ts';
import { tr } from '../shared/i18n.ts';
import { badgeOf, can, displayName, subtitle } from '../dashboard/account-row-view.ts';
import type { AccountRowContext } from '../dashboard/components/account-row-context.ts';
import { commandButton } from '../dashboard/components/command-button.ts';
import { mainLimits } from '../dashboard/components/limit-views.ts';
import { staleKey } from '../dashboard/dashboard-store.ts';
import { conversationLabel } from '../project-detail/conversations/conversation-row-view.ts';
import { icon, type IconName } from '../admin/admin-icons.ts';
import { PAGES, accountUrl, sessionUrl } from '../admin/admin-urls.ts';
import { mainAction } from '../admin/components/account-table.ts';
import { limitBar, limitBlocks, limitPercent } from '../admin/components/limit-parts.ts';
import { sessionTime, type SessionRow } from '../admin/sessions-view.ts';

export interface HomeApp {
  readonly id: string;
  readonly icon: IconName;
  readonly name: string;
  readonly href: string;
}

export const APPS: readonly HomeApp[] = [
  { id: 'open-claude', icon: 'users', name: 'Claude Management', href: PAGES.overview },
  { id: 'open-projects', icon: 'folder', name: 'Projects', href: PAGES.projects },
  { id: 'open-usage', icon: 'chart', name: 'Usage', href: PAGES.usage },
];

const appLinks = (): TemplateResult =>
  html`<nav class="apps" aria-label="${tr('Open', 'Mở')}">
    ${APPS.map((a) => html`<a class="app" id=${a.id} href=${a.href}>${icon(a.icon)}<b>${a.name}</b></a>`)}
  </nav>`;

const ghostLines = (n: number): TemplateResult =>
  html`<ul aria-hidden="true">
    ${Array.from({ length: n }, () => html`<li class="is-ghost"><span class="sk ghost-line"></span></li>`)}
  </ul>`;

/** The account the whole machine uses, its two main limits, "Open Claude", then the pages. */
export function inUseCard(ctx: AccountRowContext): TemplateResult {
  const { accounts, limits, stale, listError } = ctx.state;
  const a = accounts?.find((x) => x.state === 'active');
  const title = tr('In use on this machine', 'Đang dùng cho cả máy');
  let head: TemplateResult;
  if (a) {
    head = html`<div class="who">
      <small>${title}</small>
      <h2>${displayName(a)}</h2>
      <span title=${subtitle(a)}>${a.email ?? ''}</span>
    </div>`;
  } else if (accounts) {
    head = html`<div class="who">
      <small class="is-warn">${tr('No account in use', 'Chưa có account nào đang dùng')}</small>
      <h2><a href=${PAGES.accounts}>${tr('Choose an account', 'Chọn account')}</a></h2>
      <span>${tr('~/.claude is not signed in', '~/.claude chưa đăng nhập')}</span>
    </div>`;
  } else {
    head = html`<div class="who">
      <small>${title}</small
      >${listError ? html`<p role="alert">${tr('Could not load the accounts:', 'Không tải được danh sách account:')} ${listError}</p>` : html`<span class="sk ghost-line"></span>`}
    </div>`;
  }
  const blocks = a ? (can(a, 'readLimits') ? limitBlocks(limits.get(a.id), stale.has(staleKey('limits', a.id))) : nothing) : nothing;
  return html`<section
    class="berth in-use ${a ? 'use' : ''}"
    data-ledge
    data-perch
    data-in
    style="--i:0"
    data-account=${a?.id ?? nothing}
    aria-label=${title}
  >
    <header>
      ${head}${a ? commandButton(ctx, a, 'run', html`${icon('terminal')}${tr('Open Claude', 'Mở Claude')}`, 'primary') : nothing}
    </header>
    ${accounts || listError ? blocks : limitBlocks(undefined, false)} ${appLinks()}
  </section>`;
}

function otherRow(ctx: AccountRowContext, a: AccountView): TemplateResult {
  const report = ctx.state.limits.get(a.id);
  const week = report ? mainLimits(report).week : undefined;
  const stale = ctx.state.stale.has(staleKey('limits', a.id)) ? 'is-stale' : '';
  return html`<li data-account=${a.id}>
    <a class="nm" href=${accountUrl(a.id)} title=${a.email ?? ''}>${displayName(a)}</a>
    ${
      can(a, 'readLimits')
        ? html`<span class="wk ${stale}" title="${tr('Week, 7 days', 'Tuần, 7 ngày')}">${limitBar(week)}${limitPercent(week)}</span>`
        : html`<span class="stt is-${a.state}" title=${badgeOf(a).title ?? nothing}><i></i>${badgeOf(a).text}</span>`
    }
    ${mainAction(ctx, a, 'sm')}
  </li>`;
}

/** The accounts that can take over, with their week. */
export function othersCard(ctx: AccountRowContext): TemplateResult {
  const others = ctx.state.accounts?.filter((a) => a.state !== 'active');
  let body: TemplateResult;
  if (!others) body = ghostLines(3);
  else if (others.length)
    body = html`<ul class="thin-scroll">
      ${others.map((a) => otherRow(ctx, a))}
    </ul>`;
  else
    body = html`<p class="empty">
      ${tr('No other account yet.', 'Chưa có account nào khác.')}
      <a class="lk" href=${PAGES.accounts}>${tr('Connect one', 'Kết nối account')}</a>
    </p>`;
  return html`<section class="berth others" data-ledge data-in style="--i:1" aria-label="${tr('Other accounts', 'Account khác')}">
    <header>
      <h2>${tr('Other accounts', 'Account khác')}</h2>
      ${others?.length ? html`<small>${tr('week', 'tuần')}</small>` : nothing}
    </header>
    ${body}
  </section>`;
}

/** The latest conversations of every project: a row opens its page. `null` = still loading. */
export function recentCard(rows: readonly SessionRow[] | null, running: number): TemplateResult {
  let body: TemplateResult;
  if (!rows) body = ghostLines(4);
  else if (rows.length)
    body = html`<ul>
      ${rows.map(
        ({ project, c }) =>
          html`<li data-session=${c.sessionId}>
            <i class=${c.running ? 'live' : 'dot'} title=${c.running ? tr('Running', 'Đang chạy') : nothing}></i>
            <a class="nm" href=${sessionUrl(project, c)} title="${conversationLabel(c)} · ${project.name}">${conversationLabel(c)}</a>
            <time>${sessionTime(c)}</time>
          </li>`,
      )}
    </ul>`;
  else
    body = html`<p class="empty">
      ${tr('No conversation yet.', 'Chưa có conversation nào.')}
      <a class="lk" href=${PAGES.projects}>${tr('Open Projects', 'Mở trang Projects')}</a>
    </p>`;
  return html`<section class="berth recent" data-ledge data-in style="--i:2" aria-label="${tr('Continue', 'Tiếp tục')}">
    <header>
      <h2>${tr('Continue', 'Tiếp tục')}</h2>
      ${running ? html`<small>${tr(`${running} running`, `${running} đang chạy`)}</small>` : nothing}
    </header>
    ${body}
  </section>`;
}
