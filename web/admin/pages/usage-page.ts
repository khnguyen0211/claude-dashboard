// <admin-usage>: the Usage page of "Hải đăng" (plan 11): token usage of this machine (today, 7 and 30 days, 14 days as bars, per
// model, what today is made of) and what uses the limits, in Claude's own words. Sums of what the API reported and
// Claude's `/usage`; only for the account in use (Claude Code does not record which account sent a message).
import { html, nothing, type TemplateResult } from 'lit';
import { formatTokens } from '../../shared/account-format.ts';
import type { TokenUsageSummary, TokenUsageTotals, UsagePeriod } from '../../shared/api-types.ts';
import { countUp } from '../../shared/count-up.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import { can } from '../../dashboard/account-row-view.ts';
import { dataRange } from '../../dashboard/components/token-usage.ts';
import { staleKey, type DashboardState, type DashboardStore } from '../../dashboard/dashboard-store.ts';
import { contributorsInfo, groupLabel, periodLabel, periodTotals } from '../../dashboard/usage-contributors-view.ts';
import { PAGES } from '../admin-urls.ts';
import { panel } from '../components/panel.ts';
import { ghostRows } from '../components/session-table.ts';
import { locale, plural, tr } from '../../shared/i18n.ts';

const dayLabel = (key: string): string => key.split('-').slice(1).reverse().join('/');

const total = (name: string, w: TokenUsageTotals | undefined): TemplateResult =>
  html`<div data-total=${name}>
    <small>${name}</small
    >${w ? html`<b class="num">${countUp(w.excludingCacheRead, formatTokens)}</b>` : html`<b class="num is-none">—</b>`}
    <small
      >${w ? tr(`${plural(w.sessions, 'session')} · ${plural(w.apiResponses, 'response')}`, `${w.sessions} session · ${w.apiResponses.toLocaleString(locale)} phản hồi`) : html`<span class="sk ghost-line"></span>`}</small
    >
  </div>`;

function days(daily: TokenUsageSummary['daily']): TemplateResult {
  const max = Math.max(1, ...daily.map((d) => d.excludingCacheRead));
  return html`<div class="dbars">
    ${daily.map((d, i) => {
      const value = formatTokens(d.excludingCacheRead);
      return html`<div
        class=${i === daily.length - 1 ? 'is-today' : ''}
        title="${dayLabel(d.date)}: ${value} tokens, ${d.apiResponses} ${tr('responses', 'phản hồi')}"
        aria-label="${dayLabel(d.date)}: ${value} tokens"
      >
        <span>${d.excludingCacheRead ? value : ''}</span><i style="--h:${(d.excludingCacheRead / max).toFixed(4)};--i:${i}"></i
        ><small>${d.date.slice(8)}<b>/${d.date.slice(5, 7)}</b></small>
      </div>`;
    })}
  </div>`;
}

const table = (head: readonly string[], rows: readonly (readonly [string | TemplateResult, ...string[]])[]): TemplateResult =>
  html`<table class="tb nums">
    <thead>
      <tr>
        ${head.map((h) => html`<th>${h}</th>`)}
      </tr>
    </thead>
    <tbody>
      ${rows.map(
        (r) =>
          html`<tr>
            ${r.map((c) => html`<td>${c}</td>`)}
          </tr>`,
      )}
    </tbody>
  </table>`;

function models(rows: TokenUsageSummary['byModel7d']): TemplateResult {
  const sum = rows.reduce((n, r) => n + r.excludingCacheRead, 0);
  if (!rows.length) return html`<p class="empty">${tr('No data in the last 7 days.', 'Chưa có dữ liệu 7 ngày qua.')}</p>`;
  const share = (n: number) => `${sum ? Math.round((n / sum) * 100) : 0}%`;
  return table(
    [tr('Model, 7 days', 'Model, 7 ngày'), tr('Share', 'Phần'), tr('Tokens', 'Token')],
    rows.map((r) => [r.model.replace(/^claude-/, ''), share(r.excludingCacheRead), formatTokens(r.excludingCacheRead)]),
  );
}

const today = (w: TokenUsageTotals): TemplateResult =>
  table(
    [tr('Today', 'Hôm nay'), tr('Tokens', 'Token')],
    [
      ['Input', formatTokens(w.input)],
      ['Output', formatTokens(w.output)],
      [tr('Cache write', 'Ghi cache'), formatTokens(w.cacheWrite)],
      [tr('Cache read (not in the total)', 'Đọc cache (không tính vào tổng)'), formatTokens(w.cacheRead)],
    ],
  );

const period = (p: UsagePeriod): TemplateResult =>
  table(
    [tr(`Using your limit, ${periodLabel(p)}`, `Ngốn hạn mức, ${periodLabel(p)}`), tr('Share', 'Phần')],
    [
      ...p.tips.map((t) => [html`${t.title}${t.detail ? html`<small>${t.detail}</small>` : nothing}`, `${t.percent}%`] as const),
      ...p.groups.flatMap((g) => g.shares.map((s) => [html`${s.name}<small>${groupLabel(g)}</small>`, `${s.percent}%`] as const)),
    ],
  );

export class AdminUsage extends WiredElement<{ readonly store: DashboardStore }> {
  #view: StoreController<DashboardState> | null = null;

  protected override wire(deps: { readonly store: DashboardStore }): void {
    this.#view = new StoreController(this, deps.store);
  }

  #contributors(state: DashboardState, id: string): TemplateResult | typeof nothing {
    const report = state.limits.get(id);
    const found = report && !('error' in report) ? (report.contributors ?? null) : null;
    if (!found) return nothing; // Claude reported none, or its answer is on the way (the bar says so)
    const stale = state.stale.has(staleKey('limits', id)) ? 'is-stale' : '';
    return html`${found.periods.map(
      (p, i) =>
        html`<section class="ad-panel ${stale}" data-in style="--i:${4 + i}" data-panel="contributors">
          <div class="pb" title=${contributorsInfo(found)}>${period(p)}</div>
          <p class="ad-hint">
            ${periodTotals(p)}${tr(". Claude's estimate, the shares overlap.", '. Ước tính của Claude, các phần chồng nhau.')}
          </p>
        </section>`,
    )}`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const active = state.accounts?.find((a) => can(a, 'readTokenUsage'));
    if (state.accounts && !active) {
      return html`<section class="ad-panel ad-first" data-in>
        <h2>${tr('No account in use', 'Chưa có account nào đang dùng')}</h2>
        <p>
          ${tr('Token usage can only be read for the account in use on this machine.', 'Token usage chỉ đọc được cho account cả máy đang dùng.')}
        </p>
        <a class="btn primary" href=${PAGES.accounts}>${tr('Choose an account', 'Chọn account')}</a>
      </section>`;
    }
    const usage = active ? state.usage.get(active.id) : undefined;
    if (usage && 'error' in usage) {
      return html`<section class="ad-panel ad-first" role="alert">
        <p>${tr('Could not read usage:', 'Lỗi đọc usage:')} ${usage.error}</p>
      </section>`;
    }
    const w = usage?.windows;
    const stale = active && state.stale.has(staleKey('usage', active.id)) ? 'is-stale' : '';
    const ghost = html`<table class="tb">
      <tbody>
        ${ghostRows(1, 3)}
      </tbody>
    </table>`;
    return html`<section class="ad-panel tot ${stale}" data-in style="--i:0" aria-label="${tr('Total tokens', 'Tổng token')}">
        ${total(tr('Today', 'Hôm nay'), w?.today)}${total(tr('7 days', '7 ngày'), w?.last7d)}${total(tr('30 days', '30 ngày'), w?.last30d)}
      </section>
      ${panel(tr('Tokens a day', 'Token mỗi ngày'), usage ? days(usage.daily) : html`<div class="dbars sk"></div>`, {
        i: 1,
        note: tr('14 days, whole machine, without cache reads', '14 ngày, cả máy, không tính đọc cache'),
        right: usage ? html`<small class="on-wide">${dataRange(usage)}</small>` : nothing,
        cls: `ch ${stale}`,
      })}
      <div class="ad-4">
        <section class="ad-panel ${stale}" data-in style="--i:2"><div class="pb">${usage ? models(usage.byModel7d) : ghost}</div></section>
        <section class="ad-panel ${stale}" data-in style="--i:3"><div class="pb">${w ? today(w.today) : ghost}</div></section>
        ${active ? this.#contributors(state, active.id) : nothing}
      </div>`;
  }
}

customElements.define('admin-usage', AdminUsage);
