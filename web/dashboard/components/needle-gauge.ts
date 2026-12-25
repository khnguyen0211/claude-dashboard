// The analog limit gauge of the "Bàn điều khiển" UI (plan 08; the "Bầu trời" UI draws a ring: limit-views.ts): ticks,
// warning zones, the used part of the track, a needle that swings to the percent (CSS, var(--angle)), the percent and
// an LCD with the reset time and the live countdown. Same data, same level classes (lv-warn / lv-critical) as the ring.
import { html, svg, nothing, type TemplateResult } from 'lit';
import { limitLabel, limitLevel, progressLabel, resetLabel } from '../../shared/account-format.ts';
import type { UsageLimit } from '../../shared/api-types.ts';
import { countUp } from '../../shared/count-up.ts';
import { CENTER, CRITICAL_ZONE, needleAngle, TICKS, TRACK, WARN_ZONE } from '../needle-gauge-view.ts';
import './reset-countdown.ts';
import { tr } from '../../shared/i18n.ts';

const percentText = (n: number) => `${n}%`;

const TICK_LINES = TICKS.map((t) => svg`<line class="tick ${t.major ? 'maj' : ''}" x1=${t.x1} y1=${t.y1} x2=${t.x2} y2=${t.y2}></line>`);

function lcd(l: UsageLimit): TemplateResult {
  const progress = l.progress
    ? html`<span class="gauge-progress" title="${tr('When the figures were read', 'Lúc đọc số liệu')}">${progressLabel(l.progress)}</span>`
    : nothing;
  if (l.resetsAt)
    return html`<div class="lcd">
      <span class="lcd-at">${resetLabel(l.resetsAt)}</span><reset-countdown .at=${l.resetsAt}></reset-countdown>${progress}
    </div>`;
  return html`<div class="lcd">${l.resetsText ? `reset ${l.resetsText}` : nothing}${progress}</div>`;
}

/** `name`: the short label under the needle (Phiên, Tuần…). */
export function needleGauge(l: UsageLimit, name: string): TemplateResult {
  const lv = limitLevel(l.percent);
  const pct = Math.max(0, Math.min(100, l.percent));
  return html`<div
    class="gauge needle-gauge ${lv.cls}"
    style="--pct:${pct};--angle:${needleAngle(pct)}deg"
    title="${limitLabel(l)}: ${l.percent}${tr('% used · figures from /usage', '% đã dùng · số liệu từ /usage')}"
  >
    <svg viewBox="0 0 200 158" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${pct} aria-label=${limitLabel(l)}>
      ${TICK_LINES}
      <path class="zone warn" d=${WARN_ZONE}></path>
      <path class="zone critical" d=${CRITICAL_ZONE}></path>
      <path class="track" d=${TRACK}></path>
      <path class="val" pathLength="100" d=${TRACK}></path>
      <g class="needle"><line x1=${CENTER} y1="112" x2=${CENTER} y2="40"></line></g>
      <circle class="hub" cx=${CENTER} cy=${CENTER} r="7"></circle>
      <text class="glbl" x=${CENTER} y="128">${name.toUpperCase()}</text>
      <text class="read" x=${CENTER} y="156">${countUp(l.percent, percentText)}</text>
    </svg>
    ${lcd(l)}
  </div>`;
}
