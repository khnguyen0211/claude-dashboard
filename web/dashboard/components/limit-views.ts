// An account's usage limits exactly as Claude Code's `/usage` reports them, in three sizes: gauges (the active
// account: a ring in "Bầu trời", an analog needle in "Bàn điều khiển", plan 08), two mini meters (a card) and the
// full list (a card's details). Values are Claude's; only the presentation (Vietnamese labels, local time, countdown) is ours.
import { html, nothing, type TemplateResult } from 'lit';
import { clockTime, limitLabel, limitLevel, progressLabel, resetLabel } from '../../shared/account-format.ts';
import type { UsageLimit, UsageLimitsReport } from '../../shared/api-types.ts';
import { countUp } from '../../shared/count-up.ts';
import { ghostCardMeters } from './loading-ghosts.ts';
import { byUi } from '../../shared/theme-parts.ts';
import { needleGauge } from './needle-gauge.ts';
import './reset-countdown.ts';
import { tr } from '../../shared/i18n.ts';

const RING = 2 * Math.PI * 52;
const percentText = (n: number) => `${n}%`;

/** The session limit and the first weekly one (what the compact views show). */
export function mainLimits(report: UsageLimitsReport): { session?: UsageLimit; week?: UsageLimit; others: UsageLimit[] } {
  const session = report.limits.find((l) => l.kind === 'session');
  const week = report.limits.find((l) => l.kind === 'week');
  return { session, week, others: report.limits.filter((l) => l !== session && l !== week) };
}

const shortName = (l: UsageLimit) =>
  l.kind === 'session' ? tr('Session', 'Phiên') : l.kind === 'week' ? tr('Week', 'Tuần') : limitLabel(l);

/** "reset 13:50 hôm nay" (or Claude's own text when it gave no parsable time). */
function resetText(l: UsageLimit): string {
  if (l.resetsAt) return tr(`resets ${resetLabel(l.resetsAt)}`, `reset ${resetLabel(l.resetsAt)}`);
  return l.resetsText ? tr(`resets ${l.resetsText}`, `reset ${l.resetsText}`) : '';
}

function ringGauge(l: UsageLimit): TemplateResult {
  const lv = limitLevel(l.percent);
  const pct = Math.max(0, Math.min(100, l.percent));
  const id = `ring-${l.kind}-${Math.round(pct)}`;
  const [from, to] =
    lv.cls === 'lv-critical'
      ? ['#ff8a7a', 'var(--danger)']
      : lv.cls === 'lv-warn'
        ? ['#ffd27a', 'var(--warn)']
        : ['var(--accent-2)', 'var(--accent)'];
  return html`<div
    class="gauge ${lv.cls}"
    style="--pct:${pct};--pct-int:${Math.round(l.percent)}"
    title="${limitLabel(l)}: ${l.percent}${tr('% used · figures from /usage', '% đã dùng · số liệu từ /usage')}"
  >
    <div class="gauge-ring" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${pct} aria-label=${limitLabel(l)}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <linearGradient id=${id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color=${from}></stop>
            <stop offset="1" stop-color=${to}></stop>
          </linearGradient>
        </defs>
        <circle class="track" cx="60" cy="60" r="52" fill="none" stroke-width="10"></circle>
        <circle
          class="arc"
          cx="60"
          cy="60"
          r="52"
          fill="none"
          stroke="url(#${id})"
          stroke-width="10"
          stroke-linecap="round"
          stroke-dasharray=${RING}
        ></circle>
      </svg>
      <div class="gauge-center"><span class="gauge-pct" aria-hidden="true"></span><span class="gauge-name">${shortName(l)}</span></div>
    </div>
    <div class="gauge-reset">
      ${l.resetsAt ? html`<reset-countdown .at=${l.resetsAt}></reset-countdown>` : l.resetsText ? tr(`resets ${l.resetsText}`, `reset ${l.resetsText}`) : nothing}
    </div>
    ${l.progress ? html`<div class="gauge-progress" title="${tr('When the figures were read', 'Lúc đọc số liệu')}">${progressLabel(l.progress)}</div>` : nothing}
  </div>`;
}

/** The active account's gauge, drawn the way the page's UI draws it (web/shared/theme-parts.ts). */
export const gauge: (l: UsageLimit) => TemplateResult = byUi({
  sky: ringGauge,
  console: (l) => needleGauge(l, shortName(l)),
  admin: ringGauge, // its pages draw bars (web/admin/limit-parts.ts)
});

/** One labelled bar: name, percent, reset. */
function meterBlock(l: UsageLimit, label = shortName(l)): TemplateResult {
  const lv = limitLevel(l.percent);
  const pct = Math.max(0, Math.min(100, l.percent));
  return html`<div class=${lv.cls} title="${limitLabel(l)}: ${l.percent}${tr('% used', '% đã dùng')}">
    <div class="meter-label"><span>${lv.icon ? `${lv.icon} ` : ''}${label}</span><b>${countUp(l.percent, percentText)}</b></div>
    <div class="meter" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${pct} aria-label=${limitLabel(l)}>
      <span style="--pct:${pct}%"></span>
    </div>
    <div class="meter-sub">${resetText(l)}</div>
    ${l.progress ? html`<div class="meter-sub" title="${tr('When the figures were read', 'Lúc đọc số liệu')}">${progressLabel(l.progress)}</div>` : nothing}
  </div>`;
}

/** A small inline bar for the hero footer ("Tuần · Opus ▬ 12%"). */
export function extraLimit(l: UsageLimit): TemplateResult {
  const lv = limitLevel(l.percent);
  return html`<span class="extra-limit ${lv.cls}" title=${[resetText(l), progressLabel(l.progress)].filter(Boolean).join(' · ')}
    >${limitLabel(l)} <span class="meter mini ${lv.cls}"><span style="--pct:${Math.max(0, Math.min(100, l.percent))}%"></span></span>
    <b>${countUp(l.percent, percentText)}</b></span
  >`;
}

const SOURCE = tr(
  "From Claude Code's /usage command (Anthropic's figures, claude.ai and other machines included)",
  'Số liệu từ lệnh /usage của Claude Code (của Anthropic, gồm cả claude.ai và máy khác)',
);

/** When the figures were read (their source is in the tooltip); `stale` = shown from the last visit, fresh ones on the way. */
export function updatedAt(report: UsageLimitsReport, stale = false): TemplateResult {
  const at = clockTime(new Date(report.fetchedAt));
  return stale
    ? html`<span class="updating" title=${SOURCE}
        ><span class="updating-dot"></span>${tr('Figures of', 'Số liệu lúc')} ${at} ${tr('· updating…', '· đang cập nhật…')}</span
      >`
    : html`<span title=${SOURCE}>${tr('Updated', 'Cập nhật')} ${at}</span>`;
}

/** Why there are no figures: Claude's error, or a /usage format this dashboard does not recognise (then Claude's own text). */
export function limitsProblem(report: UsageLimitsReport): TemplateResult | null {
  if ('error' in report) return html`<p class="empty">${tr('Could not read the limits:', 'Không đọc được hạn mức:')} ${report.error}</p>`;
  if (report.limits.length) return null;
  return html`<div class="empty">
    ${tr('/usage has a format the dashboard does not know. Word for word:', 'Không nhận ra định dạng /usage. Nguyên văn:')}
    <pre class="limit-raw">${report.raw}</pre>
  </div>`;
}

/** Card: session + week meters (empty ghosts while loading, dimmed when from the last visit, or the problem). */
export function cardMeters(report: UsageLimitsReport | undefined, stale = false): TemplateResult {
  if (!report) return ghostCardMeters;
  const problem = limitsProblem(report);
  if (problem) return problem;
  const { session, week } = mainLimits(report);
  return html`<div
    class="card-meters ${stale ? 'is-stale' : ''}"
    title=${stale ? tr(`Read ${clockTime(new Date(report.fetchedAt))}, updating…`, `Số liệu lúc ${clockTime(new Date(report.fetchedAt))}, đang cập nhật…`) : nothing}
  >
    ${session ? meterBlock(session) : nothing}${week ? meterBlock(week) : nothing}
  </div>`;
}

/** Card details: the limits the meters above do not show (e.g. "Tuần · Opus"). */
export function otherLimits(report: UsageLimitsReport | undefined): TemplateResult | typeof nothing {
  if (!report || 'error' in report) return nothing;
  const { others } = mainLimits(report);
  return others.length ? html`<div class="limit-list">${others.map((l) => meterBlock(l, limitLabel(l)))}</div>` : nothing;
}
