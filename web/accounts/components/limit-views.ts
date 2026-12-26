// An account's usage limits as Claude Code's `/usage` reports them: which ones the compact views show, and why there are none. The
// bars and blocks: web/manage/components/limit-parts.ts.
import { html, type TemplateResult } from 'lit';
import type { UsageLimit, UsageLimitsReport } from '../../shared/api-types.ts';
import { tr } from '../../shared/i18n.ts';

/** The session limit and the first weekly one (what the compact views show). */
export function mainLimits(report: UsageLimitsReport): { session?: UsageLimit; week?: UsageLimit; others: UsageLimit[] } {
  const session = report.limits.find((l) => l.kind === 'session');
  const week = report.limits.find((l) => l.kind === 'week');
  return { session, week, others: report.limits.filter((l) => l !== session && l !== week) };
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
