// Token usage of the active account: stat tiles, 14-day bars (hover = figures), share per model. Every
// figure is a sum of token counts the API reported in Claude Code's session logs (machine-wide).
import { html, type TemplateResult } from 'lit';
import { formatDate, formatDateTime, formatTokens } from '../../shared/account-format.ts';
import type { TokenUsageSummary, TokenUsageTotals } from '../../shared/api-types.ts';
import type { TokenUsageState } from '../dashboard-store.ts';

const MODEL_COLORS = ['var(--accent)', '#7c5cff', '#2a9d8f', '#4f7fd6', '#e2a33a'];

const breakdown = (w: TokenUsageTotals) =>
  `Input ${w.input.toLocaleString()} · Output ${w.output.toLocaleString()} · Cache write ${w.cacheWrite.toLocaleString()} · Cache read ${w.cacheRead.toLocaleString()}`;

function tile(label: string, w: TokenUsageTotals): TemplateResult {
  return html`<div class="tile" title="${breakdown(w)} · ${w.apiResponses.toLocaleString()} phản hồi API">
    <div class="label">${label}</div>
    <div class="value">${formatTokens(w.excludingCacheRead)}</div>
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
    <div class="chart-head"><b>14 ngày gần nhất</b></div>
    <div class="bars">
      ${daily.map(
        (d, i) =>
          html`<div
            class=${i === daily.length - 1 ? 'bar today' : 'bar'}
            style="--h:${Math.round((d.excludingCacheRead / max) * 100)}%;--i:${i}"
            aria-label="${dayLabel(d.date)}: ${formatTokens(d.excludingCacheRead)} tokens"
          >
            <span class="tip">${dayLabel(d.date)} · ${formatTokens(d.excludingCacheRead)} tokens · ${d.apiResponses} phản hồi</span>
          </div>`,
      )}
    </div>
    <div class="axis"><span>${dayLabel(daily[0]?.date)}</span><span>Hôm nay</span></div>
  </div>`;
}

function models(rows: TokenUsageSummary['byModel7d']): TemplateResult {
  const total = rows.reduce((n, r) => n + r.excludingCacheRead, 0);
  return html`<div class="models">
    <div class="chart-head"><b>Theo model · 7 ngày</b></div>
    ${
      rows.length
        ? rows.map(
            (r, i) =>
              html`<div class="model" title=${breakdown(r)}>
                <span class="model-name">${r.model}</span>
                <span class="share"
                  ><span
                    style="--pct:${total ? (r.excludingCacheRead / total) * 100 : 0}%;--c:${MODEL_COLORS[i % MODEL_COLORS.length]}"
                  ></span
                ></span>
                <span class="model-num">${formatTokens(r.excludingCacheRead)}</span>
              </div>`,
          )
        : html`<p class="empty">Chưa có dữ liệu 7 ngày qua.</p>`
    }
  </div>`;
}

export function dataRange(u: TokenUsageSummary): string {
  if (!u.lastActivity || !u.firstActivity) return 'Chưa có hoạt động Claude Code trong 30 ngày.';
  return `Dữ liệu log từ ${formatDate(u.firstActivity)} · hoạt động gần nhất ${formatDateTime(u.lastActivity)}`;
}

/** `undefined` = still loading. */
export function tokenUsage(u: TokenUsageState | undefined): TemplateResult {
  if (!u)
    return html`<div class="usage-tiles">
        <div class="sk" style="height:86px"></div>
        <div class="sk" style="height:86px"></div>
        <div class="sk" style="height:86px"></div>
      </div>
      <div class="sk" style="height:140px"></div>`;
  if ('error' in u) return html`<p class="empty">Lỗi đọc usage: ${u.error}</p>`;
  const w = u.windows;
  return html`<div class="usage-tiles">${tile('Hôm nay', w.today)}${tile('7 ngày', w.last7d)}${tile('30 ngày', w.last30d)}</div>
    ${dailyBars(u.daily)} ${models(u.byModel7d)}`;
}
