// "Cơ chế hoạt động" card for one Claude Code component — same layout everywhere, so the
// differences between components (when they load, who triggers them, context cost…) stand out.
import { esc } from '../../shared/html-escape.ts';
import { COMPONENTS, MECHANISMS, STAGES, type ComponentKey } from './claude-component-mechanisms.ts';

export function mechanismCardHtml(componentKey: string, { withStages = true }: { withStages?: boolean } = {}): string {
  const c = COMPONENTS[componentKey as ComponentKey];
  if (!c) return '';
  const m = MECHANISMS[c.mechanism];
  const stages = withStages
    ? STAGES.filter((s) => c.stages[s.key])
        .map((s) => `<li><b>${esc(s.label)}:</b> ${esc(c.stages[s.key])}</li>`)
        .join('')
    : '';
  return `<div class="mech-card" data-mech="${c.mechanism}">
    <div class="mech-card-head"><span class="mech-badge" data-mech="${c.mechanism}">${esc(m.label)}</span><span class="mech-strength">${esc(c.strength)}</span></div>
    <p class="mech-hint">${esc(m.hint)}</p>
    <dl class="mech-facts">
      <dt>Là gì</dt><dd>${esc(c.what)}</dd>
      <dt>Ai kích hoạt</dt><dd>${esc(c.trigger)}</dd>
      <dt>Vào context</dt><dd>${esc(c.context)}</dd>
      <dt>Trùng / gộp</dt><dd>${esc(c.conflict)}</dd>
      <dt>Kiểm tra</dt><dd><code>${esc(c.verify)}</code></dd>
    </dl>
    ${stages ? `<p class="mech-sub">Trong một session</p><ul class="mech-stages">${stages}</ul>` : ''}
    <a class="mech-doc" href="${esc(c.docs)}" target="_blank" rel="noopener noreferrer">Docs: ${esc(c.name)} ↗</a>
  </div>`;
}
