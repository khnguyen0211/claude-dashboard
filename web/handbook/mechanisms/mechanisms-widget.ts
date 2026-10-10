// "Mỗi thành phần một cơ chế" — embedded with ```widget:claude-mechanisms```.
// Rows = components, columns = moments of a session: shows WHEN each one acts and HOW.
// Click a row -> mechanism card + what exists on this machine. Chips filter by mechanism.
import { esc } from '../../shared/html-escape.ts';
import type { HandbookApi } from '../handbook-api.ts';
import type { MountedWidget } from '../widget-types.ts';
import { COMPONENTS, MECHANISMS, STAGES, type ComponentKey, type MechanismKey } from './claude-component-mechanisms.ts';
import { mechanismCardHtml } from './component-mechanism-card.ts';
import { mechanismExamples } from './mechanism-examples.ts';

const ORDER: readonly ComponentKey[] = [
  'account',
  'claudeMd',
  'rules',
  'autoMemory',
  'outputStyle',
  'permissions',
  'skills',
  'agents',
  'mcp',
  'hooks',
  'plugins',
];

function tableHtml(): string {
  const head = `<tr><th>Thành phần</th>${STAGES.map((s, i) => `<th><span class="mech-stage-n">${i + 1}</span>${esc(s.label)}</th>`).join('')}</tr>`;
  const rows = ORDER.map((key) => {
    const c = COMPONENTS[key];
    const cells = STAGES.map((s) =>
      c.stages[s.key] ? `<td class="is-active">${esc(c.stages[s.key])}</td>` : '<td class="is-idle">—</td>',
    ).join('');
    return `<tr class="mech-row" data-key="${key}" data-mech="${c.mechanism}" tabindex="0">
      <th scope="row"><span class="mech-name">${esc(c.name)}</span><span class="mech-badge-sm">${esc(MECHANISMS[c.mechanism].short)}</span></th>${cells}</tr>`;
  }).join('');
  return `<div class="mech-table-wrap"><table class="mech-table"><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;
}

const chipsHtml = () =>
  `<button type="button" class="mech-chip is-on" data-filter="">Tất cả</button>${(
    Object.entries(MECHANISMS) as Array<[MechanismKey, (typeof MECHANISMS)[MechanismKey]]>
  )
    .map(
      ([key, m]) =>
        `<button type="button" class="mech-chip" data-filter="${key}" data-mech="${key}" title="${esc(m.hint)}">${esc(m.label)}</button>`,
    )
    .join('')}`;

export async function mountMechanisms(root: HTMLElement, { handbook }: { handbook: HandbookApi }): Promise<MountedWidget> {
  root.classList.add('mech-root');
  root.innerHTML = `<div class="mech-chips" role="group" aria-label="Lọc theo cơ chế">${chipsHtml()}</div>
    <p class="mech-filter-hint muted"></p>${tableHtml()}
    <p class="muted mech-foot">Click một hàng để xem cơ chế chi tiết + ví dụ thật trên máy bạn. Ô "—" = thành phần đó không làm gì ở thời điểm này.</p>`;
  const examples = handbook
    .setupMap()
    .then(mechanismExamples)
    .catch(() => null);

  function closeDetail() {
    root.querySelector('.mech-detail')?.remove();
    root.querySelectorAll('.mech-row.is-open').forEach((r) => r.classList.remove('is-open'));
  }

  function toggleRow(row: HTMLElement) {
    const wasOpen = row.classList.contains('is-open');
    closeDetail();
    if (wasOpen) return;
    const key = row.dataset['key'] as ComponentKey;
    row.classList.add('is-open');
    row.insertAdjacentHTML(
      'afterend',
      `<tr class="mech-detail"><td colspan="${STAGES.length + 1}"><div class="mech-detail-grid">${mechanismCardHtml(key, { withStages: false })}<div class="mech-machine"><b>Trên máy bạn</b><p class="muted">Đang quét…</p></div></div></td></tr>`,
    );
    const box = row.nextElementSibling?.querySelector('.mech-machine');
    void examples.then((ex) => {
      const lines = ex?.[key];
      if (!box) return;
      box.innerHTML = lines
        ? `<b>Trên máy bạn</b><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`
        : '<b>Trên máy bạn</b><p class="muted">Không quét được.</p>';
    });
  }

  function filter(key: string) {
    root.querySelectorAll<HTMLElement>('.mech-chip').forEach((c) => c.classList.toggle('is-on', c.dataset['filter'] === key));
    root
      .querySelectorAll<HTMLElement>('.mech-row')
      .forEach((r) => r.classList.toggle('is-faded', Boolean(key) && r.dataset['mech'] !== key));
    const hint = root.querySelector('.mech-filter-hint');
    if (hint) hint.textContent = key ? MECHANISMS[key as MechanismKey].hint : '';
  }

  root.addEventListener('click', (e) => {
    const target = e.target as Element;
    const chip = target.closest<HTMLElement>('.mech-chip');
    if (chip) return filter(chip.dataset['filter'] ?? '');
    const row = target.closest<HTMLElement>('.mech-row');
    if (row) toggleRow(row);
  });
  root.addEventListener('keydown', (e) => {
    const row = (e.target as Element).closest<HTMLElement>('.mech-row');
    if (row && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      toggleRow(row);
    }
  });
  return { destroy() {} };
}
