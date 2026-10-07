// Renders an account's real usage limits, as reported by Claude Code's `/usage`:
// compact figures for the collapsed row + meters with reset times in the details.
// Values are Claude's; only the presentation (Vietnamese labels, local time, time left) is ours.
import { esc } from './html-escape.js';

const pad = (n) => String(n).padStart(2, '0');
const WARN_AT = 80;
const CRITICAL_AT = 95;

function level(percent) {
  if (percent >= CRITICAL_AT) return { cls: 'lv-critical', icon: '⛔', text: 'Sắp/đã hết' };
  if (percent >= WARN_AT) return { cls: 'lv-warn', icon: '⚠', text: 'Gần hết' };
  return { cls: '', icon: '', text: '' };
}

/** "Phiên hiện tại", "Tuần · mọi model", "Tuần · Opus"… (unknown labels stay as Claude wrote them). */
export function limitLabel(l) {
  const scope = l.scope && (/^all models$/i.test(l.scope) ? 'mọi model' : l.scope);
  if (l.kind === 'session') return 'Phiên hiện tại';
  if (l.kind === 'week') return scope ? `Tuần · ${scope}` : 'Tuần';
  return l.label;
}

/** Reset instant -> "13:29 hôm nay" / "08:59 mai" / "08:59 · 07/10". */
export function resetLabel(iso, now = new Date()) {
  if (!iso) return '';
  const d = new Date(iso);
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const tomorrow = new Date(now.getTime() + 86_400_000);
  if (d.toDateString() === now.toDateString()) return `${time} hôm nay`;
  if (d.toDateString() === tomorrow.toDateString()) return `${time} mai`;
  return `${time} · ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}

/** Time left until the reset Claude reported: "còn 4 giờ 20 phút". */
export function timeLeftLabel(iso, now = new Date()) {
  if (!iso) return '';
  const min = Math.round((new Date(iso) - now) / 60_000);
  if (min <= 0) return 'đã tới giờ reset';
  const days = Math.floor(min / 1440);
  const hours = Math.floor((min % 1440) / 60);
  const mins = min % 60;
  if (days) return `còn ${days} ngày ${hours} giờ`;
  if (hours) return `còn ${hours} giờ ${mins} phút`;
  return `còn ${mins} phút`;
}

/** Session + first weekly limit, for the collapsed account row. */
export function summaryLimitsHtml(data) {
  if (!data) return '<span class="muted">…</span>';
  if (data.error || !data.limits.length) {
    return `<span class="muted" title="${esc(data.error || data.raw || '')}">Không đọc được hạn mức</span>`;
  }
  const picks = [data.limits.find((l) => l.kind === 'session'), data.limits.find((l) => l.kind === 'week')].filter(Boolean);
  return picks.map((l) => {
    const lv = level(l.percent);
    const short = l.kind === 'session' ? 'Phiên' : 'Tuần';
    const reset = resetLabel(l.resetsAt);
    const title = `${limitLabel(l)}: ${l.percent}% đã dùng${reset ? ` · reset ${reset}` : ''}`;
    return `<span class="lim ${lv.cls}" title="${esc(title)}">${lv.icon ? `${lv.icon} ` : ''}${short} <b>${l.percent}%</b>${reset ? ` · ${esc(reset.replace(' hôm nay', ''))}` : ''}</span>`;
  }).join('');
}

function meterRow(l) {
  const lv = level(l.percent);
  const pct = Math.max(0, Math.min(100, l.percent));
  const reset = l.resetsAt
    ? `Reset ${resetLabel(l.resetsAt)} <span class="muted">(${timeLeftLabel(l.resetsAt)})</span>`
    : (l.resetsText ? `Reset ${esc(l.resetsText)}` : '');
  return `<div class="limit-row ${lv.cls}">
      <div class="limit-head">
        <span class="limit-name">${esc(limitLabel(l))}</span>
        <span class="limit-pct">${lv.icon ? `<span class="limit-flag">${lv.icon} ${lv.text}</span>` : ''}<b>${l.percent}%</b> đã dùng</span>
      </div>
      <div class="meter" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(limitLabel(l))}"><span style="width:${pct}%"></span></div>
      <div class="limit-reset">${reset}</div>
    </div>`;
}

const rawBlock = (raw, open = false) => (raw
  ? `<details class="limit-raw" ${open ? 'open' : ''}><summary>Nguyên văn <code>/usage</code></summary><pre>${esc(raw)}</pre></details>`
  : '');

/** Details panel: one meter per limit, update time and Claude's raw output. */
export function limitsPanelHtml(data) {
  const head = '<h3>Hạn mức <span class="info" title="Lấy từ lệnh /usage của Claude Code (số liệu của Anthropic, gồm cả claude.ai và máy khác). Không tốn token.">ⓘ</span></h3>';
  if (!data) return `${head}<p class="empty">Đang đọc /usage…</p>`;
  const d = new Date(data.fetchedAt);
  const meta = `<p class="meta">Cập nhật lúc ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} · nguồn: <code>/usage</code></p>`;
  if (data.error) return `${head}<p class="empty">Không đọc được hạn mức: ${esc(data.error)}</p>${meta}`;
  // Format changed in a newer Claude Code: show what Claude printed rather than nothing
  if (!data.limits.length) return `${head}<p class="empty">Không nhận ra định dạng /usage, hiện nguyên văn:</p>${rawBlock(data.raw, true)}${meta}`;
  return `${head}<div class="limits-grid">${data.limits.map(meterRow).join('')}</div>${meta}${rawBlock(data.raw)}`;
}
