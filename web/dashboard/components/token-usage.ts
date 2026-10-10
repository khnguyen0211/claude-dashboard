// Token usage of the active account: stat tiles, 14-day bars, per-model table. Every figure is a sum
// of token counts the API reported in Claude Code's session logs (machine-wide).
import { html, type TemplateResult } from 'lit';
import { formatDate, formatDateTime, formatTokens } from '../../shared/account-format.ts';
import type { TokenUsageSummary, TokenUsageTotals } from '../../shared/api-types.ts';
import type { TokenUsageState } from '../dashboard-store.ts';

const USAGE_INFO = 'Số lớn = Input + Output + Cache write (không tính Cache read). Di chuột vào từng ô để xem chi tiết 4 loại token.';

const breakdown = (w: TokenUsageTotals) =>
  `Input ${w.input.toLocaleString()} · Output ${w.output.toLocaleString()} · Cache write ${w.cacheWrite.toLocaleString()} · Cache read ${w.cacheRead.toLocaleString()}`;

function statTile(label: string, w: TokenUsageTotals): TemplateResult {
  return html`<div class="stat" title=${breakdown(w)}>
    <div class="label">${label}</div>
    <div class="value">${formatTokens(w.excludingCacheRead)}</div>
    <div class="hint">${w.apiResponses.toLocaleString()} phản hồi API · ${w.sessions} session</div>
  </div>`;
}

function dailyBars(daily: TokenUsageSummary['daily']): TemplateResult {
  const max = Math.max(1, ...daily.map((d) => d.excludingCacheRead));
  const [, mm, dd] = (daily[0]?.date ?? '--').split('-'); // date key is yyyy-mm-dd
  return html`<div class="bars">
      ${daily.map(
        (d, i) =>
          html`<div
            class=${i === daily.length - 1 ? 'bar today' : 'bar'}
            style="height:${Math.round((d.excludingCacheRead / max) * 100)}%"
            title="${d.date}: ${formatTokens(d.excludingCacheRead)} tokens · ${d.apiResponses} phản hồi API"
          ></div>`,
      )}
    </div>
    <div class="bar-labels"><span>${dd ? `${dd}/${mm}` : ''}</span><span>Hôm nay</span></div>`;
}

function modelTable(rows: TokenUsageSummary['byModel7d']): TemplateResult {
  if (!rows.length) return html`<p class="empty">Chưa có dữ liệu 7 ngày qua.</p>`;
  return html`<div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>Model</th>
          <th>Input</th>
          <th>Output</th>
          <th>Cache write</th>
          <th>Cache read</th>
          <th>Phản hồi API</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map(
          (r) =>
            html`<tr>
              <td>${r.model}</td>
              <td>${formatTokens(r.input)}</td>
              <td>${formatTokens(r.output)}</td>
              <td>${formatTokens(r.cacheWrite)}</td>
              <td>${formatTokens(r.cacheRead)}</td>
              <td>${r.apiResponses.toLocaleString()}</td>
            </tr>`,
        )}
      </tbody>
    </table>
  </div>`;
}

function dataRangeNote(u: TokenUsageSummary): string {
  if (!u.lastActivity || !u.firstActivity) return 'Chưa có hoạt động Claude Code trong 30 ngày.';
  return `Dữ liệu log từ ${formatDate(u.firstActivity)} · hoạt động gần nhất ${formatDateTime(u.lastActivity)}`;
}

/** `undefined` = still loading. */
export function tokenUsage(u: TokenUsageState | undefined): TemplateResult {
  if (!u) return html`<p class="empty">Đang tính usage…</p>`;
  if ('error' in u) return html`<p class="empty">Lỗi đọc usage: ${u.error}</p>`;
  const w = u.windows;
  return html`<h3>Token usage <span class="info" title=${USAGE_INFO}>ⓘ</span></h3>
    <div class="stats">${statTile('Hôm nay', w.today)} ${statTile('7 ngày', w.last7d)} ${statTile('30 ngày', w.last30d)}</div>
    <p class="meta">${dataRangeNote(u)}</p>
    <h3>14 ngày gần nhất</h3>
    ${dailyBars(u.daily)}
    <h3>Theo model (7 ngày)</h3>
    ${modelTable(u.byModel7d)}`;
}
