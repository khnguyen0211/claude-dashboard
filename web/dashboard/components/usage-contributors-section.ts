// <usage-contributors-section>: what uses the limits, as Claude Code's `/usage` explains it (last 24 hours, last 7 days):
// requests, its tips with their share, the top skills / subagents / MCP servers. Figures of this machine, so only for
// the account the machine uses. Nothing when Claude reported none; the limits' own error is shown by the hero.
import { html, nothing, type TemplateResult } from 'lit';
import type { UsagePeriod, UsageShareGroup } from '../../shared/api-types.ts';
import { countUp } from '../../shared/count-up.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import { can } from '../account-row-view.ts';
import { staleKey, type DashboardState, type DashboardStore } from '../dashboard-store.ts';
import { contributorsInfo, groupLabel, periodLabel, periodTotals } from '../usage-contributors-view.ts';
import { ghostContributors } from './loading-ghosts.ts';
import { tr } from '../../shared/i18n.ts';

const percentText = (n: number) => `${n}%`;

function tip(t: UsagePeriod['tips'][number]): TemplateResult {
  return html`<li class="uc-tip">
    <b class="uc-pct">${countUp(t.percent, percentText)}</b>
    <div class="uc-tip-main">
      <span class="uc-title">${t.title}</span>
      <span class="share"><span style="--pct:${Math.max(0, Math.min(100, t.percent))}%"></span></span>
      ${t.detail ? html`<span class="uc-detail">${t.detail}</span>` : nothing}
    </div>
  </li>`;
}

function group(g: UsageShareGroup): TemplateResult {
  return html`<dt>${groupLabel(g)}</dt>
    <dd>${g.shares.map((s) => html`<span class="uc-share">${s.name} <b>${s.percent}%</b></span>`)}</dd>`;
}

function period(p: UsagePeriod): TemplateResult {
  return html`<div class="uc-period">
    <div class="chart-head"><b>${periodLabel(p)}</b><span class="uc-totals">${periodTotals(p)}</span></div>
    ${
      p.tips.length
        ? html`<ul class="uc-tips">
            ${p.tips.map(tip)}
          </ul>`
        : nothing
    }
    ${p.groups.length ? html`<dl class="uc-groups">${p.groups.map(group)}</dl>` : nothing}
  </div>`;
}

export class UsageContributorsSection extends WiredElement<{ readonly store: DashboardStore }> {
  #view: StoreController<DashboardState> | null = null;

  protected override wire(deps: { readonly store: DashboardStore }): void {
    this.#view = new StoreController(this, deps.store);
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    const active = state?.accounts?.find((a) => a.state === 'active' && can(a, 'readLimits'));
    if (!state || !active) return nothing;
    const report = state.limits.get(active.id);
    const contributors = report && !('error' in report) ? (report.contributors ?? null) : null;
    if (report && !contributors) return nothing;
    const stale = state.stale.has(staleKey('limits', active.id));
    return html`<div class="section-head rise" style="--i:4">
        <h2>
          ${tr('Using your limit', 'Đang ngốn hạn mức')} <span class="info muted" title=${contributorsInfo(contributors)}>ⓘ</span>
          ${stale ? html`<span class="updating"><span class="updating-dot"></span>${tr('updating…', 'đang cập nhật…')}</span>` : nothing}
        </h2>
      </div>
      <section class="usage-contributors glass rise ${stale ? 'is-stale' : ''}" style="--i:5">
        ${contributors ? contributors.periods.map(period) : ghostContributors}
      </section>`;
  }
}

customElements.define('usage-contributors-section', UsageContributorsSection);
