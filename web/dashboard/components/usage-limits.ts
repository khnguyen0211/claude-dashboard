// An account's real usage limits as Claude Code's `/usage` reports them: compact figures for the
// collapsed row, meters with reset times in the details. Values are Claude's; only the presentation
// (Vietnamese labels, local time, time left) is ours.
import { html, nothing, type TemplateResult } from 'lit';
import { clockTimeWithSeconds, limitLabel, limitLevel, resetLabel, timeLeftLabel } from '../../shared/account-format.ts';
import type { UsageLimit, UsageLimitsReport } from '../../shared/api-types.ts';

const LIMITS_INFO = 'Lấy từ lệnh /usage của Claude Code (số liệu của Anthropic, gồm cả claude.ai và máy khác). Không tốn token.';

/** Session + first weekly limit, for the collapsed row (`undefined` = still loading). */
export function limitsSummary(data: UsageLimitsReport | undefined): TemplateResult {
  if (!data) return html`<span class="muted">…</span>`;
  if ('error' in data || !data.limits.length) {
    const why = 'error' in data ? data.error : data.raw;
    return html`<span class="muted" title=${why || ''}>Không đọc được hạn mức</span>`;
  }
  const picks = [data.limits.find((l) => l.kind === 'session'), data.limits.find((l) => l.kind === 'week')].filter((l): l is UsageLimit =>
    Boolean(l),
  );
  return html`${picks.map((l) => {
    const lv = limitLevel(l.percent);
    const reset = resetLabel(l.resetsAt);
    const title = `${limitLabel(l)}: ${l.percent}% đã dùng${reset ? ` · reset ${reset}` : ''}`;
    return html`<span class="lim ${lv.cls}" title=${title}
      >${lv.icon ? `${lv.icon} ` : ''}${l.kind === 'session' ? 'Phiên' : 'Tuần'} <b>${l.percent}%</b>${
        reset ? ` · ${reset.replace(' hôm nay', '')}` : ''
      }</span
    >`;
  })}`;
}

function meterRow(l: UsageLimit): TemplateResult {
  const lv = limitLevel(l.percent);
  const pct = Math.max(0, Math.min(100, l.percent));
  const reset = l.resetsAt
    ? html`Reset ${resetLabel(l.resetsAt)} <span class="muted">(${timeLeftLabel(l.resetsAt)})</span>`
    : l.resetsText
      ? `Reset ${l.resetsText}`
      : '';
  return html`<div class="limit-row ${lv.cls}">
    <div class="limit-head">
      <span class="limit-name">${limitLabel(l)}</span>
      <span class="limit-pct"
        >${lv.icon ? html`<span class="limit-flag">${lv.icon} ${lv.text}</span>` : nothing}<b>${l.percent}%</b> đã dùng</span
      >
    </div>
    <div class="meter" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${pct} aria-label=${limitLabel(l)}>
      <span style="width:${pct}%"></span>
    </div>
    <div class="limit-reset">${reset}</div>
  </div>`;
}

const rawBlock = (raw: string, open = false) =>
  raw
    ? html`<details class="limit-raw" ?open=${open}>
        <summary>Nguyên văn <code>/usage</code></summary>
        <pre>${raw}</pre>
      </details>`
    : nothing;

/** Details panel: one meter per limit, update time and Claude's raw output. */
export function limitsPanel(data: UsageLimitsReport | undefined): TemplateResult {
  const head = html`<h3>Hạn mức <span class="info" title=${LIMITS_INFO}>ⓘ</span></h3>`;
  if (!data)
    return html`${head}
      <p class="empty">Đang đọc /usage…</p>`;
  const meta = html`<p class="meta">Cập nhật lúc ${clockTimeWithSeconds(new Date(data.fetchedAt))} · nguồn: <code>/usage</code></p>`;
  if ('error' in data)
    return html`${head}
      <p class="empty">Không đọc được hạn mức: ${data.error}</p>
      ${meta}`;
  // Format changed in a newer Claude Code: show what Claude printed rather than nothing
  if (!data.limits.length)
    return html`${head}
      <p class="empty">Không nhận ra định dạng /usage, hiện nguyên văn:</p>
      ${rawBlock(data.raw, true)}${meta}`;
  return html`${head}
    <div class="limits-grid">${data.limits.map(meterRow)}</div>
    ${meta}${rawBlock(data.raw)}`;
}
