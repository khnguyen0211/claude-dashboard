// Interactive "Claude setup on this machine" diagram, embedded in a handbook page with a
// ```widget:claude-setup-map``` block. Plain HTML/CSS boxes (crisp text, reflows with the
// width instead of being scaled down) + SVG wires. Click a box -> details + mechanism card;
// click a project -> the configuration that really applies when running `claude` there.
import { buildSetupView } from './setup-map-view-model.js';
import { renderSetupView, legendHtml } from './setup-map-renderer.js';
import { nodeDetails } from './setup-map-node-details.js';
import { mechanismCardHtml } from './component-mechanism-card.js';
import { drawWires } from './setup-map-wires.js';

const TEMPLATE = `
  <div class="sm-head">
    <div class="sm-legend"></div>
    <div class="sm-tools">
      <div class="sm-seg" role="group" aria-label="Tô màu theo">
        <span class="muted">Màu theo:</span>
        <button class="btn sm-btn" data-mode="scope" aria-pressed="true">Phạm vi</button>
        <button class="btn sm-btn" data-mode="mechanism" aria-pressed="false">Cơ chế</button>
      </div>
      <button class="btn sm-btn" data-act="full">Toàn màn hình</button>
      <button class="btn sm-btn" data-act="reload" title="Quét lại cấu hình trên máy">Quét lại</button>
    </div>
  </div>
  <p class="sm-hint muted">Click một ô để xem chi tiết và <b>cơ chế hoạt động</b> của nó · click tên một <b>dự án</b> để xem cấu hình thực sự có hiệu lực khi chạy <code>claude</code> ở đó.</p>
  <div class="sm-stage">
    <div class="sm-canvas"></div>
    <aside class="sm-panel" hidden>
      <button class="sm-close" type="button" aria-label="Đóng">×</button>
      <h3 class="sm-title"></h3>
      <div class="sm-body"></div>
    </aside>
  </div>
  <p class="sm-meta muted"></p>`;

/** Boxes that stay lit when `ref` is selected (the rest fades). */
function focusRefs(view, ref) {
  const [kind, id] = ref.split(':');
  const accounts = view.accounts.map((a) => a.ref);
  if (kind === 'project') return [`project:${id}`, 'global', ...accounts];
  if (kind === 'account') return [`account:${id}`, 'global'];
  if (kind === 'global') return ['global', ...view.projects.map((p) => p.ref), 'others', ...accounts];
  if (kind === 'others') return ['others', 'global', ...accounts];
  return null;
}

export async function mountSetupMap(root, { api }) {
  root.classList.add('sm-root');
  root.innerHTML = TEMPLATE;
  const $ = (sel) => root.querySelector(sel);
  const canvas = $('.sm-canvas');
  const panel = $('.sm-panel');
  let map = null;
  let view = null;
  let leavesByRef = new Map();
  let mode = 'scope';

  const redrawWires = () => view && drawWires(canvas.querySelector('.sm-diagram'), view);
  const resizeObserver = new ResizeObserver(redrawWires);

  function setMode(next) {
    mode = next;
    root.dataset.colorMode = mode;
    $('.sm-legend').innerHTML = legendHtml(mode);
    root.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  }

  function clearFocus() {
    canvas.querySelector('.sm-diagram')?.classList.remove('has-focus');
    root.querySelectorAll('.is-focus, .is-selected, .is-inherit').forEach((el) => el.classList.remove('is-focus', 'is-selected', 'is-inherit'));
    panel.hidden = true;
    root.classList.remove('panel-open');
    redrawWires();
  }

  function select(ref) {
    clearFocus();
    const diagram = canvas.querySelector('.sm-diagram');
    const lit = focusRefs(view, ref);
    if (lit) {
      diagram.classList.add('has-focus');
      for (const r of lit) diagram.querySelector(`.sm-box[data-ref="${CSS.escape(r)}"]`)?.classList.add('is-focus');
    }
    if (ref.startsWith('global')) diagram.querySelectorAll('.sm-project').forEach((el) => el.classList.add('is-inherit'));
    diagram.querySelector(`[data-ref="${CSS.escape(ref)}"]`)?.classList.add('is-selected');

    const d = nodeDetails(map, ref);
    const component = leavesByRef.get(ref)?.component;
    $('.sm-title').textContent = d.title;
    $('.sm-body').innerHTML = `${d.html}${component ? `<h4>Cơ chế hoạt động</h4>${mechanismCardHtml(component)}` : ''}`;
    $('.sm-body').scrollTop = 0;
    panel.hidden = false;
    root.classList.add('panel-open');
    requestAnimationFrame(redrawWires); // layout changed (panel takes width)
  }

  function toggleFullscreen(force) {
    const on = force ?? !root.classList.contains('is-fullscreen');
    root.classList.toggle('is-fullscreen', on);
    document.body.classList.toggle('sm-lock-scroll', on);
    $('[data-act="full"]').textContent = on ? 'Thoát toàn màn hình' : 'Toàn màn hình';
    requestAnimationFrame(redrawWires);
  }

  async function load() {
    $('.sm-meta').textContent = 'Đang quét cấu hình Claude trên máy…';
    map = await api('/api/handbook/setup-map');
    view = buildSetupView(map);
    leavesByRef = new Map([view.global, ...view.accounts, ...view.projects].flatMap((b) => b.leaves.map((l) => [l.ref, l])));
    canvas.innerHTML = renderSetupView(view);
    resizeObserver.disconnect();
    resizeObserver.observe(canvas.querySelector('.sm-diagram'));
    clearFocus();
    const total = map.projects.length + map.globalOnlyProjects.length;
    $('.sm-meta').textContent = `Quét lúc ${new Date(map.scannedAt).toLocaleTimeString('vi-VN')} · ${map.accounts.length} account · ${total} thư mục từng chạy claude (${map.projects.length} có cấu hình riêng). Chỉ đọc tên/số lượng, không đọc nội dung bí mật.`;
  }

  root.addEventListener('click', (e) => {
    const modeBtn = e.target.closest('[data-mode]');
    if (modeBtn) return setMode(modeBtn.dataset.mode);
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'full') return toggleFullscreen();
    if (act === 'reload') return load().catch((err) => { $('.sm-meta').textContent = err.message; });
    if (e.target.closest('.sm-close')) return clearFocus();
    const target = e.target.closest('.sm-canvas [data-ref]');
    if (target) return select(target.dataset.ref);
    if (e.target.closest('.sm-canvas')) clearFocus(); // click on empty space
  });
  const onKey = (e) => {
    if (e.key !== 'Escape') return;
    if (root.classList.contains('is-fullscreen')) toggleFullscreen(false);
    else if (!panel.hidden) clearFocus();
  };
  document.addEventListener('keydown', onKey);

  setMode('scope');
  try {
    await load();
  } catch (err) {
    $('.sm-meta').textContent = `Không tải được sơ đồ: ${err.message}`;
  }

  return {
    destroy() {
      resizeObserver.disconnect();
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('sm-lock-scroll');
    },
  };
}
