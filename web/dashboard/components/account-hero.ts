// The account the whole machine uses, as the focal point of the page: who it is, its session and
// weekly limits as ring gauges with a live countdown to Claude's reset time, and its terminal actions.
// Without an active account (~/.claude logged out or not in the dashboard) it says so instead.
import { html, nothing, type TemplateResult } from 'lit';
import { planLabel } from '../../shared/account-format.ts';
import type { AccountView } from '../../shared/api-types.ts';
import { avatarLetter, can, displayName, subtitle } from '../account-row-view.ts';
import type { AccountRowContext } from './account-row-context.ts';
import { commandButton } from './command-button.ts';
import { extraLimit, gauge, limitsProblem, mainLimits, updatedAt } from './limit-views.ts';

function heroLimits(ctx: AccountRowContext, a: AccountView): { gauges: TemplateResult; foot: TemplateResult | null } {
  const report = ctx.state.limits.get(a.id);
  if (!can(a, 'readLimits')) return { gauges: html``, foot: null };
  if (!report)
    return {
      gauges: html`<div class="sk gauge-sk"></div>
        <div class="sk gauge-sk"></div>`,
      foot: null,
    };
  const problem = limitsProblem(report);
  if (problem) return { gauges: problem, foot: updatedAt(report) };
  const { session, week, others } = mainLimits(report);
  return {
    gauges: html`${session ? gauge(session) : nothing}${week ? gauge(week) : nothing}`,
    foot: html`${others.map(extraLimit)}${updatedAt(report)}`,
  };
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
    <div class="hero-limits">${limits.gauges}</div>
    <div class="hero-actions">
      ${commandButton(ctx, a, 'run', 'Mở Claude', 'primary')} ${commandButton(ctx, a, 'continue', '↻ Tiếp tục session')}
      ${commandButton(ctx, a, 'logout', 'Đăng xuất', 'ghost')}
    </div>
    ${limits.foot ? html`<div class="hero-foot">${limits.foot}</div>` : nothing}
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
  <div class="hero-limits">
    <div class="sk gauge-sk"></div>
    <div class="sk gauge-sk"></div>
  </div>
</section>`;
