// What a panel looks like while its figures are on their way (first visit, nothing remembered yet):
// the real shapes and labels, faded and gently pulsing (empty rings, empty bars, faint chart), so the
// page reads as "loading" and never jumps. No number is ever made up (CLAUDE.md: only Claude's figures).
import { html, type TemplateResult } from 'lit';
import { tr } from '../../shared/i18n.ts';

/** An empty ring with its real name ("Phiên", "Tuần"). */
function ghostGauge(name: string): TemplateResult {
  return html`<div class="gauge is-ghost" aria-hidden="true">
    <div class="gauge-ring">
      <svg viewBox="0 0 120 120"><circle class="track" cx="60" cy="60" r="52" fill="none" stroke-width="10"></circle></svg>
      <div class="gauge-center"><span class="ghost-value">—</span><span class="gauge-name">${name}</span></div>
    </div>
    <div class="gauge-reset"><span class="ghost-line" style="width:84px"></span></div>
  </div>`;
}

export const ghostGauges = html`<div class="ghost-wrap" role="status" aria-label="${tr('Reading the limits', 'Đang đọc hạn mức')}">
  ${ghostGauge(tr('Session', 'Phiên'))}${ghostGauge(tr('Week', 'Tuần'))}
</div>`;

function ghostMeter(name: string): TemplateResult {
  return html`<div>
    <div class="meter-label"><span>${name}</span><b class="ghost-value">—</b></div>
    <div class="meter is-ghost"></div>
    <div class="meter-sub"><span class="ghost-line" style="width:70px"></span></div>
  </div>`;
}

/** A card's two meters, empty. */
export const ghostCardMeters = html`<div class="card-meters" role="status" aria-label="${tr('Reading the limits', 'Đang đọc hạn mức')}">
  ${ghostMeter(tr('Session', 'Phiên'))}${ghostMeter(tr('Week', 'Tuần'))}
</div>`;

/** "Đang ngốn hạn mức": its two periods, faded lines instead of tips. */
export const ghostContributors = html`${[tr('Last 24 hours', '24 giờ qua'), tr('Last 7 days', '7 ngày qua')].map(
  (label) =>
    html`<div class="uc-period" role="status" aria-label="${tr('Reading the limit analysis', 'Đang đọc phân tích hạn mức')}">
      <div class="chart-head"><b>${label}</b></div>
      ${[0, 1].map(
        () =>
          html`<div class="uc-tip">
            <span class="ghost-value">—</span>
            <div class="uc-tip-main"><span class="ghost-line" style="width:80%"></span><span class="share is-ghost"></span></div>
          </div>`,
      )}
    </div>`,
)}`;

/** Bar heights of the faint chart: decorative only (no value is shown), so the chart has its shape. */
const GHOST_BARS = [18, 26, 14, 34, 22, 40, 30, 46, 28, 52, 38, 58, 44, 64];

/** Token usage: real tile labels, empty values, a faint chart and two model lines. */
export const ghostTokenUsage = html`<div
  class="usage-ghost"
  role="status"
  aria-label="${tr('Reading token usage', 'Đang đọc token usage')}"
>
  <div class="usage-tiles">
    ${[tr('Today', 'Hôm nay'), tr('7 days', '7 ngày'), tr('30 days', '30 ngày')].map(
      (label) =>
        html`<div class="tile">
          <div class="label">${label}</div>
          <div class="ghost-line ghost-big"></div>
          <div class="hint"><span class="ghost-line" style="width:60px"></span></div>
        </div>`,
    )}
  </div>
  <div>
    <div class="chart-head"><b>${tr('Last 14 days', '14 ngày gần nhất')}</b></div>
    <div class="bars">${GHOST_BARS.map((h, i) => html`<div class="bar is-ghost" style="--h:${h}%;--i:${i}"></div>`)}</div>
    <div class="axis"><span class="ghost-line" style="width:36px"></span><span>${tr('Today', 'Hôm nay')}</span></div>
  </div>
  <div class="models">
    <div class="chart-head"><b>${tr('By model · 7 days', 'Theo model · 7 ngày')}</b></div>
    ${[0, 1].map(
      () =>
        html`<div class="model">
          <span class="ghost-line" style="width:110px"></span><span class="share is-ghost"></span
          ><span class="ghost-line" style="width:40px"></span>
        </div>`,
    )}
  </div>
</div>`;
