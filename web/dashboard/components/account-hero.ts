// The account the whole machine uses, as the focal point of the page: who it is, its session and
// weekly limits as gauges with a live countdown to Claude's reset time, its terminal actions and the folder they open in.
// Without an active account (~/.claude logged out or not in the dashboard) it says so instead.
import { html, nothing, type TemplateResult } from 'lit';
import { planLabel } from '../../shared/account-format.ts';
import type { AccountView } from '../../shared/api-types.ts';
import { avatarLetter, can, displayName, subtitle } from '../account-row-view.ts';
import type { AccountRowContext } from './account-row-context.ts';
import { commandButton } from './command-button.ts';
import { staleKey, workDir } from '../dashboard-store.ts';
import { extraLimit, gauge, limitsProblem, mainLimits, updatedAt } from './limit-views.ts';
import { ghostGauges } from './loading-ghosts.ts';
import { tr } from '../../shared/i18n.ts';

function heroLimits(ctx: AccountRowContext, a: AccountView): { gauges: TemplateResult; foot: TemplateResult | null; stale: boolean } {
  const report = ctx.state.limits.get(a.id);
  const stale = ctx.state.stale.has(staleKey('limits', a.id));
  if (!can(a, 'readLimits')) return { gauges: html``, foot: null, stale };
  if (!report) return { gauges: ghostGauges, foot: null, stale };
  const problem = limitsProblem(report);
  if (problem) return { gauges: problem, foot: updatedAt(report, stale), stale };
  const { session, week, others } = mainLimits(report);
  return {
    gauges: html`${session ? gauge(session) : nothing}${week ? gauge(week) : nothing}`,
    foot: html`${others.map(extraLimit)}${updatedAt(report, stale)}`,
    stale,
  };
}

const REFRESH_ICON = html`<svg
  viewBox="0 0 24 24"
  width="14"
  height="14"
  fill="none"
  stroke="currentColor"
  stroke-width="2.2"
  stroke-linecap="round"
  aria-hidden="true"
>
  <path d="M20 11a8 8 0 1 0-2.3 5.7" />
  <path d="M20 4v7h-7" />
</svg>`;

/** One small ↻ for the whole active account: limits (past the server cache) and the token usage below. */
function refreshButton(ctx: AccountRowContext, a: AccountView): TemplateResult {
  const busy = ctx.state.busy.has(`refresh:${a.id}`);
  return html`<button
    class="mini-refresh ${busy ? 'is-busy' : ''}"
    type="button"
    data-act="refresh-figures"
    title="${tr('Get the latest figures: limits (/usage) and token usage', 'Lấy số liệu mới nhất: hạn mức (/usage) và token usage')}"
    aria-label="${tr('Refresh figures', 'Làm mới số liệu')}"
    ?disabled=${busy}
    @click=${() => ctx.refreshFigures(a)}
  >
    ${REFRESH_ICON}
  </button>`;
}

const FOLDER_ICON = html`<svg
  viewBox="0 0 24 24"
  width="16"
  height="16"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  aria-hidden="true"
>
  <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
</svg>`;

/** Where "Mở Claude" / "Tiếp tục session" open the terminal (plan 08 Q5: moved here from the top bar). Kept per browser. */
function workFolder(): TemplateResult {
  return html`<label
    class="cwd hero-cwd"
    title="${tr('Working folder: Open Claude / Resume a session open the terminal here', 'Thư mục làm việc: Mở Claude / Tiếp tục session mở terminal ở đây')}"
  >
    ${FOLDER_ICON}<span class="cwd-label">${tr('Folder', 'Thư mục')}</span>
    <input
      id="cwd"
      type="text"
      placeholder="${tr('Default: home', 'Mặc định: home')}"
      spellcheck="false"
      aria-label="${tr('Working folder', 'Thư mục làm việc')}"
      .value=${workDir.load()}
      @change=${(e: Event) => workDir.save((e.target as HTMLInputElement).value)}
    />
  </label>`;
}

export function accountHero(ctx: AccountRowContext, a: AccountView): TemplateResult {
  const plan = planLabel(a);
  const limits = heroLimits(ctx, a);
  return html`<section
    class="hero glass rise"
    style="--i:2"
    data-account=${a.id}
    data-id=${a.id}
    aria-label="${tr('Account in use', 'Account đang dùng')}"
  >
    <div class="who">
      <span class="avatar lg" aria-hidden="true">${avatarLetter(a)}</span>
      <div class="who-text">
        <span class="eyebrow"><span class="live-dot"></span>${tr('In use on this machine', 'Đang dùng cho cả máy')}</span>
        <h2>${displayName(a)}${plan ? html`<span class="plan">${plan}</span>` : nothing}</h2>
        <div class="email">${subtitle(a)}</div>
      </div>
    </div>
    <div class="hero-limits ${limits.stale ? 'is-stale' : ''}">${limits.gauges}</div>
    <div class="hero-actions">
      ${commandButton(ctx, a, 'run', tr('Open Claude', 'Mở Claude'), 'primary')}
      ${commandButton(ctx, a, 'continue', tr('↻ Resume a session', '↻ Tiếp tục session'))}
      ${commandButton(ctx, a, 'logout', tr('Sign out', 'Đăng xuất'), 'ghost')}
    </div>
    ${workFolder()} ${limits.foot ? html`<div class="hero-foot">${limits.foot}${refreshButton(ctx, a)}</div>` : nothing}
  </section>`;
}

/** No account is active: ~/.claude is logged out, or logged in as an account the dashboard does not know. */
export function emptyHero(hasAccounts: boolean): TemplateResult {
  return html`<section class="hero glass rise is-empty" style="--i:2" aria-label="${tr('Account in use', 'Account đang dùng')}">
    <div class="who">
      <span class="avatar lg" aria-hidden="true">?</span>
      <div class="who-text">
        <span class="eyebrow warn">${tr('⚠ No account in use', '⚠ Chưa có account nào đang dùng')}</span>
        <h2>${tr('~/.claude is not signed in', '~/.claude chưa đăng nhập')}</h2>
        <div class="email">
          ${hasAccounts ? tr('Press “⇄ Use this account” on an account below to use it for the whole machine.', 'Chọn “⇄ Dùng account này” ở một account bên dưới để dùng cho cả máy.') : tr('Press “+ Connect account” to add the first account.', 'Bấm “+ Kết nối account” để thêm account đầu tiên.')}
        </div>
      </div>
    </div>
  </section>`;
}

/** First load: the hero's shape, shimmering. */
export const heroSkeleton = html`<section class="hero glass" aria-label="${tr('Loading', 'Đang tải')}">
  <div class="who">
    <span class="avatar lg sk"></span>
    <div class="who-text" style="flex:1">
      <div class="sk" style="height:12px;width:140px"></div>
      <div class="sk" style="height:24px;width:min(240px,100%);margin-top:8px"></div>
      <div class="sk" style="height:12px;width:min(200px,100%);margin-top:8px"></div>
    </div>
  </div>
  <div class="hero-limits">${ghostGauges}</div>
</section>`;
