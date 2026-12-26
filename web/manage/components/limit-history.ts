// The limit chart of one account (plan 11): every dot is one real `/usage` reading; the pointer reads the nearest one. The
// drawing rules (steps, breaks at a reset) are in limit-chart-view.ts.
import { html, nothing, svg, type TemplateResult } from 'lit';
import { clockTime, formatDateTime } from '../../shared/account-format.ts';
import type { HistoryLoad } from '../admin-store.ts';
import { chartTicks, limitChart, nearestDot, type ChartRange, type LimitChart } from '../limit-chart-view.ts';
import { tr } from '../../shared/i18n.ts';

const RANGES: ReadonlyArray<readonly [ChartRange, string]> = [
  ['day', tr('Session, 24 hours', 'Phiên, 24 giờ')],
  ['week', tr('Week, 7 days', 'Tuần, 7 ngày')],
];

function probe(e: PointerEvent, chart: LimitChart, range: ChartRange): void {
  const plot = e.currentTarget as HTMLElement;
  const label = plot.querySelector<HTMLElement>('.probe');
  const box = plot.getBoundingClientRect();
  const dot = nearestDot(chart, (e.clientX - box.left) / box.width);
  if (!label) return;
  label.hidden = !dot;
  if (!dot) return;
  label.style.left = `${dot.x / 10}%`;
  label.classList.toggle('flip', dot.x > 620);
  const when = range === 'day' ? clockTime(new Date(dot.at)) : formatDateTime(dot.at).slice(0, 11);
  label.firstElementChild!.textContent = `${when} · ${dot.percent}%`;
}

function plot(chart: LimitChart, range: ChartRange): TemplateResult {
  return html`<div class="hist">
    <div
      class="plot"
      role="img"
      aria-label="${chart.dots.length} ${tr('/usage readings, latest', 'lần đọc /usage, mới nhất')} ${chart.dots.at(-1)?.percent}%"
      @pointermove=${(e: PointerEvent) => probe(e, chart, range)}
      @pointerleave=${(e: PointerEvent) => ((e.currentTarget as HTMLElement).querySelector<HTMLElement>('.probe')!.hidden = true)}
    >
      <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
        <path class="grid" d="M0 20H1000M0 50H1000" />
        <g class="draw">${chart.lines.map((d) => svg`<path class="ln" d=${d} />`)}</g>
      </svg>
      ${chart.dots.map((d) => html`<i class="pt" style="left:${d.x / 10}%;top:${d.y}%"></i>`)}
      <span class="y" style="top:0">100%</span><span class="y" style="top:20%">80%</span><span class="y" style="top:50%">50%</span>
      <div class="probe" hidden><b></b></div>
    </div>
    <div class="xt" aria-hidden="true">${chartTicks(chart, range).map((t) => html`<span style="left:${t.x / 10}%">${t.label}</span>`)}</div>
  </div>`;
}

export function limitHistory(load: HistoryLoad | undefined, range: ChartRange, choose: (r: ChartRange) => void): TemplateResult {
  let body: TemplateResult;
  if (!load) body = html`<div class="hist sk" role="status" aria-label="${tr('Reading the history', 'Đang đọc lịch sử')}"></div>`;
  else if ('error' in load) body = html`<p class="empty">${tr('Could not read the history:', 'Không đọc được lịch sử:')} ${load.error}</p>`;
  else {
    const chart = limitChart(load, range);
    body = chart.dots.length
      ? plot(chart, range)
      : html`<p class="empty">
          ${
            range === 'day'
              ? tr('No /usage reading in the last 24 hours.', 'Chưa có lần đọc /usage nào trong 24 giờ qua.')
              : tr('No /usage reading in the last 7 days.', 'Chưa có lần đọc /usage nào trong 7 ngày qua.')
          }
        </p>`;
  }
  return html`<div class="seg" role="group" aria-label="${tr('Time range', 'Khoảng thời gian')}">
      ${RANGES.map(
        ([r, name]) =>
          html`<button type="button" data-range=${r} aria-pressed=${String(r === range)} @click=${() => choose(r)}>${name}</button>`,
      )}
    </div>
    ${body}
    ${load && !('error' in load) && load.length ? html`<p class="ad-hint">${tr('Each dot is one /usage reading.', 'Mỗi chấm là một lần đọc /usage.')}</p>` : nothing}`;
}
