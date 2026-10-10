// The account the whole machine uses, as the focal point of the page: who it is, its session and
// weekly limits as ring gauges with a live countdown to Claude's reset time, and its terminal actions.
// Without an active account (~/.claude logged out or not in the dashboard) it says so instead.
import { html, nothing, type TemplateResult } from 'lit';
import { planLabel } from '../../shared/account-format.ts';
import type { AccountView } from '../../shared/api-types.ts';
import { avatarLetter, can, displayName, subtitle } from '../account-row-view.ts';
import type { AccountRowContext } from './account-row-context.ts';
import { commandButton } from './command-button.ts';
import { staleKey } from '../dashboard-store.ts';
import { extraLimit, gauge, limitsProblem, mainLimits, updatedAt } from './limit-views.ts';
import { ghostGauges } from './loading-ghosts.ts';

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
    title="Lấy số liệu mới nhất: hạn mức (/usage) và token usage"
    aria-label="Làm mới số liệu"
    ?disabled=${busy}
    @click=${() => ctx.refreshFigures(a)}
  >
    ${REFRESH_ICON}
  </button>`;
}

export function accountHero(ctx: AccountRowContext, a: AccountView): TemplateResult {
  const plan = planLabel(a);
  const limits = heroLimits(ctx, a);
  return html`<section class="hero glass rise" style="--i:2" data-account=${a.id} data-id=${a.id} aria-label="Account đang dùng">
    <div class="who">
      <span class="avatar lg" aria-hidden="true">${avatarLetter(a)}</span>
      <div class="who-text">
        <span class="eyebrow"><span class="live-dot"></span>Đang dùng cho cả máy</span>
        <h2>${displayName(a)}${plan ? html`<span class="plan">${plan}</span>` : nothing}</h2>
        <div class="email">${subtitle(a)}</div>
      </div>
    </div>
    <div class="hero-limits ${limits.stale ? 'is-stale' : ''}">${limits.gauges}</div>
    <div class="hero-actions">
      ${commandButton(ctx, a, 'run', 'Mở Claude', 'primary')} ${commandButton(ctx, a, 'continue', '↻ Tiếp tục session')}
      ${commandButton(ctx, a, 'logout', 'Đăng xuất', 'ghost')}
    </div>
    ${limits.foot ? html`<div class="hero-foot">${limits.foot}${refreshButton(ctx, a)}</div>` : nothing}
  </section>`;
}

/** No account is active: ~/.claude is logged out, or logged in as an account the dashboard does not know. */
export function emptyHero(hasAccounts: boolean): TemplateResult {
  return html`<section class="hero glass rise is-empty" style="--i:2" aria-label="Account đang dùng">
    <div class="who">
      <span class="avatar lg" aria-hidden="true">?</span>
      <div class="who-text">
        <span class="eyebrow warn">⚠ Chưa có account nào đang dùng</span>
        <h2>~/.claude chưa đăng nhập</h2>
        <div class="email">
          ${hasAccounts ? 'Chọn “⇄ Dùng account này” ở một account bên dưới để dùng cho cả máy.' : 'Bấm “+ Kết nối account” để thêm account đầu tiên.'}
        </div>
      </div>
    </div>
  </section>`;
}

/** First load: the hero's shape, shimmering. */
export const heroSkeleton = html`<section class="hero glass" aria-label="Đang tải">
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
