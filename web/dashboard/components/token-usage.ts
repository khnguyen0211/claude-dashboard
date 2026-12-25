// Token usage of the active account: stat tiles, 14-day bars (hover = figures), share per model. Every
// figure is a sum of token counts the API reported in Claude Code's session logs (machine-wide).
import { html, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { formatDate, formatDateTime, formatTokens } from '../../shared/account-format.ts';
import type { TokenUsageSummary, TokenUsageTotals } from '../../shared/api-types.ts';
import { countUp } from '../../shared/count-up.ts';
import type { TokenUsageState } from '../dashboard-store.ts';
import { tr } from '../../shared/i18n.ts';

const MODEL_COLORS = ['var(--accent)', '#7c5cff', '#2a9d8f', '#4f7fd6', '#e2a33a'];

const breakdown = (w: TokenUsageTotals) =>
  `Input ${w.input.toLocaleString()} · Output ${w.output.toLocaleString()} · Cache write ${w.cacheWrite.toLocaleString()} · Cache read ${w.cacheRead.toLocaleString()}`;

function tile(label: string, w: TokenUsageTotals): TemplateResult {
  return html`<div class="tile" title="${breakdown(w)} · ${w.apiResponses.toLocaleString()} ${tr('API responses', 'phản hồi API')}">
    <div class="label">${label}</div>
    <div class="value">${countUp(w.excludingCacheRead, formatTokens)}</div>
    <div class="hint">${w.sessions} session</div>
  </div>`;
}

/** "27/09" from a yyyy-mm-dd day key. */
const dayLabel = (key: string | undefined) => {
  const [, mm, dd] = (key ?? '').split('-');
  return dd ? `${dd}/${mm}` : '';
};

function dailyBars(daily: TokenUsageSummary['daily']): TemplateResult {
  const max = Math.max(1, ...daily.map((d) => d.excludingCacheRead));
  return html`<div>
    <div class="chart-head"><b>${tr('Last 14 days', '14 ngày gần nhất')}</b></div>
    <div class="bars">
      ${daily.map(
        (d, i) =>
          html`<div
            class=${i === daily.length - 1 ? 'bar today' : 'bar'}
            style="--h:${Math.round((d.excludingCacheRead / max) * 100)}%;--i:${i}"
            aria-label="${dayLabel(d.date)}: ${formatTokens(d.excludingCacheRead)} tokens"
          >
            <span class="tip"
              >${dayLabel(d.date)} · ${formatTokens(d.excludingCacheRead)} tokens · ${d.apiResponses} ${tr('responses', 'phản hồi')}</span
            >
          </div>`,
      )}
    </div>
    <div class="axis"><span>${dayLabel(daily[0]?.date)}</span><span>${tr('Today', 'Hôm nay')}</span></div>
  </div>`;
}

function models(rows: TokenUsageSummary['byModel7d']): TemplateResult {
  const total = rows.reduce((n, r) => n + r.excludingCacheRead, 0);
  return html`<div class="models">
    <div class="chart-head"><b>${tr('By model · 7 days', 'Theo model · 7 ngày')}</b></div>
    ${
      rows.length
        ? repeat(
            rows,
            (r) => r.model, // keyed: each model's figure runs from its own previous one, even if the order changes
            (r, i) =>
              html`<div class="model" title=${breakdown(r)}>
                <span class="model-name">${r.model}</span>
                <span class="share"
                  ><span
                    style="--pct:${total ? (r.excludingCacheRead / total) * 100 : 0}%;--c:${MODEL_COLORS[i % MODEL_COLORS.length]}"
                  ></span
                ></span>
                <span class="model-num">${countUp(r.excludingCacheRead, formatTokens)}</span>
              </div>`,
          )
        : html`<p class="empty">${tr('No data in the last 7 days.', 'Chưa có dữ liệu 7 ngày qua.')}</p>`
    }
  </div>`;
}

export function dataRange(u: TokenUsageSummary): string {
  if (!u.lastActivity || !u.firstActivity) return tr('No Claude Code activity in 30 days.', 'Chưa có hoạt động Claude Code trong 30 ngày.');
  return tr(
    `Logs since ${formatDate(u.firstActivity)} · last activity ${formatDateTime(u.lastActivity)}`,
    `Dữ liệu log từ ${formatDate(u.firstActivity)} · hoạt động gần nhất ${formatDateTime(u.lastActivity)}`,
  );
}

/** A loaded summary, or why it could not be read. */
export function tokenUsage(u: TokenUsageState): TemplateResult {
  if ('error' in u) return html`<p class="empty">${tr('Could not read usage:', 'Lỗi đọc usage:')} ${u.error}</p>`;
  const w = u.windows;
  return html`<div class="usage-tiles">
      ${tile(tr('Today', 'Hôm nay'), w.today)}${tile(tr('7 days', '7 ngày'), w.last7d)}${tile(tr('30 days', '30 ngày'), w.last30d)}
    </div>
    ${dailyBars(u.daily)} ${models(u.byModel7d)}`;
}
