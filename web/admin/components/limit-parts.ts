// A usage limit in "Lighthouse" (plan 11): a bar + percent (tables, side menu) and a full block (name, percent, bar, reset). The
// figures are Claude's (`/usage`); an account that was not read yet shows empty shapes, never a number.
import { html, nothing, type TemplateResult } from 'lit';
import { limitLabel, limitLevel, progressLabel, resetLabel } from '../../shared/account-format.ts';
import type { UsageLimit, UsageLimitsReport } from '../../shared/api-types.ts';
import { countUp } from '../../shared/count-up.ts';
import { limitsProblem, mainLimits } from '../../dashboard/components/limit-views.ts';
import '../../dashboard/components/reset-countdown.ts';
import { tr } from '../../shared/i18n.ts';

const percentText = (n: number) => `${n}%`;

export function limitBar(l: UsageLimit | undefined, name = l ? limitLabel(l) : ''): TemplateResult {
  if (!l) return html`<span class="mtr is-none" aria-hidden="true"></span>`;
  const pct = Math.max(0, Math.min(100, l.percent));
  return html`<span
    class="mtr ${limitLevel(l.percent).cls}"
    role="meter"
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow=${pct}
    aria-label=${name}
    ><i style="width:${pct}%"></i
  ></span>`;
}

export const limitPercent = (l: UsageLimit | undefined): TemplateResult =>
  l ? html`<b class="pc ${limitLevel(l.percent).cls}">${countUp(l.percent, percentText)}</b>` : html`<b class="pc is-none">—</b>`;

/** The same without the run from 0: in the frame, which must look the same on every page. */
export const plainPercent = (l: UsageLimit | undefined): TemplateResult =>
  l ? html`<b class="pc ${limitLevel(l.percent).cls}">${percentText(l.percent)}</b>` : limitPercent(l);

function reset(l: UsageLimit): TemplateResult | typeof nothing {
  if (l.resetsAt)
    return html`<small title="${tr('Resets', 'Reset')} ${resetLabel(l.resetsAt)}"
      ><reset-countdown .at=${l.resetsAt}></reset-countdown
    ></small>`;
  return l.resetsText ? html`<small>${tr('resets', 'reset')} ${l.resetsText}</small>` : nothing;
}

export function limitBlock(l: UsageLimit): TemplateResult {
  const progress = progressLabel(l.progress);
  return html`<div class="lm">
    <b class="lm-name">${limitLabel(l)}</b>${limitPercent(l)} ${limitBar(l)}
    <div class="lm-foot">
      ${reset(l)}${progress ? html`<small title="${tr('When the figures were read', 'Lúc đọc số liệu')}">${progress}</small>` : nothing}
    </div>
  </div>`;
}

const ghostBlock = (name: string): TemplateResult =>
  html`<div class="lm is-ghost" role="status" aria-label="${tr('Reading the limits', 'Đang đọc hạn mức')}">
    <b class="lm-name">${name}</b><b class="pc is-none">—</b><span class="mtr sk"></span><small><span class="sk ghost-line"></span></small>
  </div>`;

/** Every limit of an account: blocks, empty shapes while they are read, or why there are none. */
export function limitBlocks(report: UsageLimitsReport | undefined, stale: boolean): TemplateResult {
  if (!report) return html`<div class="lms">${ghostBlock(tr('Current session', 'Phiên hiện tại'))}${ghostBlock(tr('Week', 'Tuần'))}</div>`;
  const problem = limitsProblem(report);
  if (problem) return html`<div class="ad-problem">${problem}</div>`;
  const { session, week, others } = mainLimits(report);
  return html`<div class="lms ${stale ? 'is-stale' : ''}">${[session, week, ...others].map((l) => (l ? limitBlock(l) : nothing))}</div>`;
}

/** Session and week as two table cells' content. */
export function limitCell(report: UsageLimitsReport | undefined, kind: 'session' | 'week'): TemplateResult {
  const l = report ? mainLimits(report)[kind] : undefined;
  return html`<span class="mt">${report ? limitBar(l) : html`<span class="mtr sk"></span>`}${limitPercent(l)}</span>`;
}
