// Renders the usage section (stat tiles, 14-day bars, per-model table) for one account.
// All figures are sums of token counts reported by the API in Claude Code's session logs.
import { esc } from './html-escape.js';

export function fmtTokens(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(n);
}

// Explicit dd/mm/yyyy — locale formats like "03-09" are ambiguous (3 Sep vs 9 Mar)
const pad = (n) => String(n).padStart(2, '0');
const fmtDate = (ts) => { const d = new Date(ts); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
const fmtDateTime = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())} ${fmtDate(ts)}`; };
const breakdown = (w) =>
  `Input ${w.input.toLocaleString()} · Output ${w.output.toLocaleString()} · Cache write ${w.cacheWrite.toLocaleString()} · Cache read ${w.cacheRead.toLocaleString()}`;

function statTile(label, w) {
  return `<div class="stat" title="${esc(breakdown(w))}">
    <div class="label">${esc(label)}</div>
    <div class="value">${fmtTokens(w.excludingCacheRead)}</div>
    <div class="hint">${w.apiResponses.toLocaleString()} phản hồi API · ${w.sessions} session</div>
  </div>`;
}

function dailyBars(daily) {
  const max = Math.max(1, ...daily.map((d) => d.excludingCacheRead));
  const bars = daily
    .map((d, i) => {
      const h = Math.round((d.excludingCacheRead / max) * 100);
      const cls = i === daily.length - 1 ? 'bar today' : 'bar';
      return `<div class="${cls}" style="height:${h}%" title="${esc(d.date)}: ${fmtTokens(d.excludingCacheRead)} tokens · ${d.apiResponses} phản hồi API"></div>`;
    })
    .join('');
  const [, mm, dd] = (daily[0]?.date ?? '--').split('-'); // date key is yyyy-mm-dd
  const first = dd ? `${dd}/${mm}` : '';
  return `<div class="bars">${bars}</div><div class="bar-labels"><span>${esc(first)}</span><span>Hôm nay</span></div>`;
}

function modelTable(rows) {
  if (!rows.length) return '<p class="empty">Chưa có dữ liệu 7 ngày qua.</p>';
  const body = rows
    .map((r) => `<tr><td>${esc(r.model)}</td><td>${fmtTokens(r.input)}</td><td>${fmtTokens(r.output)}</td>
      <td>${fmtTokens(r.cacheWrite)}</td><td>${fmtTokens(r.cacheRead)}</td><td>${r.apiResponses.toLocaleString()}</td></tr>`)
    .join('');
  return `<div class="table-wrap"><table>
    <thead><tr><th>Model</th><th>Input</th><th>Output</th><th>Cache write</th><th>Cache read</th><th>Phản hồi API</th></tr></thead>
    <tbody>${body}</tbody></table></div>`;
}

function dataRangeNote(u) {
  if (!u.lastActivity) return 'Chưa có hoạt động Claude Code trong 30 ngày.';
  return `Dữ liệu log từ ${fmtDate(u.firstActivity)} · hoạt động gần nhất ${fmtDateTime(u.lastActivity)}`;
}

export function renderUsage(u) {
  const w = u.windows;
  return `
    <h3>Token usage <span class="info" title="Số lớn = Input + Output + Cache write (không tính Cache read). Di chuột vào từng ô để xem chi tiết 4 loại token.">ⓘ</span></h3>
    <div class="stats">
      ${statTile('Hôm nay', w.today)}
      ${statTile('7 ngày', w.last7d)}
      ${statTile('30 ngày', w.last30d)}
    </div>
    <p class="meta">${esc(dataRangeNote(u))}</p>
    <h3>14 ngày gần nhất</h3>
    ${dailyBars(u.daily)}
    <h3>Theo model (7 ngày)</h3>
    ${modelTable(u.byModel7d)}`;
}
