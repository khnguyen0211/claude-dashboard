// "Mỗi thành phần một cơ chế" — embedded with ```widget:claude-mechanisms```.
// Rows = components, columns = moments of a session: shows WHEN each one acts and HOW.
// Click a row -> mechanism card + what exists on this machine. Chips filter by mechanism.
import { esc } from './html-escape.js';
import { COMPONENTS, MECHANISMS, STAGES } from './claude-component-mechanisms.js';
import { mechanismCardHtml } from './component-mechanism-card.js';
import { mechanismExamples } from './mechanism-examples.js';

const ORDER = ['account', 'claudeMd', 'rules', 'autoMemory', 'outputStyle', 'permissions', 'skills', 'agents', 'mcp', 'hooks', 'plugins'];

function tableHtml() {
  const head = `<tr><th>Thành phần</th>${STAGES.map((s, i) => `<th><span class="mech-stage-n">${i + 1}</span>${esc(s.label)}</th>`).join('')}</tr>`;
  const rows = ORDER.map((key) => {
    const c = COMPONENTS[key];
    const cells = STAGES.map((s) => (c.stages[s.key] ? `<td class="is-active">${esc(c.stages[s.key])}</td>` : '<td class="is-idle">—</td>')).join('');
    return `<tr class="mech-row" data-key="${key}" data-mech="${c.mechanism}" tabindex="0">
      <th scope="row"><span class="mech-name">${esc(c.name)}</span><span class="mech-badge-sm">${esc(MECHANISMS[c.mechanism].short)}</span></th>${cells}</tr>`;
  }).join('');
  return `<div class="mech-table-wrap"><table class="mech-table"><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;
}

const chipsHtml = () => `<button type="button" class="mech-chip is-on" data-filter="">Tất cả</button>${Object.entries(MECHANISMS)
  .map(([key, m]) => `<button type="button" class="mech-chip" data-filter="${key}" data-mech="${key}" title="${esc(m.hint)}">${esc(m.label)}</button>`).join('')}`;

export async function mountMechanisms(root, { api }) {
  root.classList.add('mech-root');
  root.innerHTML = `<div class="mech-chips" role="group" aria-label="Lọc theo cơ chế">${chipsHtml()}</div>
    <p class="mech-filter-hint muted"></p>${tableHtml()}
    <p class="muted mech-foot">Click một hàng để xem cơ chế chi tiết + ví dụ thật trên máy bạn. Ô "—" = thành phần đó không làm gì ở thời điểm này.</p>`;
  const examples = api('/api/handbook/setup-map').then(mechanismExamples).catch(() => null);

  function closeDetail() {
    root.querySelector('.mech-detail')?.remove();
    root.querySelectorAll('.mech-row.is-open').forEach((r) => r.classList.remove('is-open'));
  }

  function toggleRow(row) {
    const wasOpen = row.classList.contains('is-open');
    closeDetail();
    if (wasOpen) return;
    row.classList.add('is-open');
    row.insertAdjacentHTML('afterend', `<tr class="mech-detail"><td colspan="${STAGES.length + 1}"><div class="mech-detail-grid">${mechanismCardHtml(row.dataset.key, { withStages: false })}<div class="mech-machine"><b>Trên máy bạn</b><p class="muted">Đang quét…</p></div></div></td></tr>`);
    const box = row.nextElementSibling.querySelector('.mech-machine');
    examples.then((ex) => {
      const lines = ex?.[row.dataset.key];
      box.innerHTML = lines ? `<b>Trên máy bạn</b><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '<b>Trên máy bạn</b><p class="muted">Không quét được.</p>';
    });
  }

  function filter(key) {
    root.querySelectorAll('.mech-chip').forEach((c) => c.classList.toggle('is-on', c.dataset.filter === key));
    root.querySelectorAll('.mech-row').forEach((r) => r.classList.toggle('is-faded', Boolean(key) && r.dataset.mech !== key));
    root.querySelector('.mech-filter-hint').textContent = key ? MECHANISMS[key].hint : '';
  }

  root.addEventListener('click', (e) => {
    const chip = e.target.closest('.mech-chip');
    if (chip) return filter(chip.dataset.filter);
    const row = e.target.closest('.mech-row');
    if (row) toggleRow(row);
  });
  root.addEventListener('keydown', (e) => {
    const row = e.target.closest('.mech-row');
    if (row && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      toggleRow(row);
    }
  });
  return { destroy() {} };
}
