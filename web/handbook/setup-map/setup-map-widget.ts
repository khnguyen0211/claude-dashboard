// Interactive "Claude setup on this machine" diagram, embedded in a handbook page with a
// ```widget:claude-setup-map``` block. Plain HTML/CSS boxes (crisp text, reflows with the
// width instead of being scaled down) + SVG wires. Click a box -> details + mechanism card;
// click a project -> the configuration that really applies when running `claude` there.
import type { HandbookApi } from '../handbook-api.ts';
import { mechanismCardHtml } from '../mechanisms/component-mechanism-card.ts';
import type { MountedWidget } from '../widget-types.ts';
import { nodeDetails } from './setup-map-node-details.ts';
import { legendHtml, renderSetupView, type ColorMode } from './setup-map-renderer.ts';
import type { SetupMap } from './setup-map-types.ts';
import { buildSetupView, type SetupView } from './setup-map-view-model.ts';
import { drawWires } from './setup-map-wires.ts';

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
function focusRefs(view: SetupView, ref: string): string[] | null {
  const [kind, id] = ref.split(':');
  const accounts = view.accounts.map((a) => a.ref);
  if (kind === 'project') return [`project:${id}`, 'global', ...accounts];
  if (kind === 'account') return [`account:${id}`, 'global'];
  if (kind === 'global') return ['global', ...view.projects.map((p) => p.ref), 'others', ...accounts];
  if (kind === 'others') return ['others', 'global', ...accounts];
  return null;
}

const errorText = (err: unknown) => (err instanceof Error ? err.message : String(err));

export async function mountSetupMap(root: HTMLElement, { handbook }: { handbook: HandbookApi }): Promise<MountedWidget> {
  root.classList.add('sm-root');
  root.innerHTML = TEMPLATE;
  const $ = <T extends Element = HTMLElement>(sel: string) => root.querySelector<T>(sel) as T;
  const canvas = $('.sm-canvas');
  const panel = $('.sm-panel');
  let map: SetupMap | null = null;
  let view: SetupView | null = null;
  let leavesByRef = new Map<string, SetupView['global']['leaves'][number]>();

  const redrawWires = () => {
    if (view) drawWires(canvas.querySelector('.sm-diagram'), view);
  };
  const resizeObserver = new ResizeObserver(redrawWires);

  function setMode(mode: ColorMode) {
    root.dataset['colorMode'] = mode;
    $('.sm-legend').innerHTML = legendHtml(mode);
    root.querySelectorAll<HTMLElement>('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset['mode'] === mode)));
  }

  function clearFocus() {
    canvas.querySelector('.sm-diagram')?.classList.remove('has-focus');
    root
      .querySelectorAll('.is-focus, .is-selected, .is-inherit')
      .forEach((el) => el.classList.remove('is-focus', 'is-selected', 'is-inherit'));
    panel.hidden = true;
    root.classList.remove('panel-open');
    redrawWires();
  }

  function select(ref: string) {
    if (!map || !view) return;
    clearFocus();
    const diagram = canvas.querySelector('.sm-diagram');
    if (!diagram) return;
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

  function toggleFullscreen(force?: boolean) {
    const on = force ?? !root.classList.contains('is-fullscreen');
    root.classList.toggle('is-fullscreen', on);
    document.body.classList.toggle('sm-lock-scroll', on);
    $('[data-act="full"]').textContent = on ? 'Thoát toàn màn hình' : 'Toàn màn hình';
    requestAnimationFrame(redrawWires);
  }

  async function load() {
    $('.sm-meta').textContent = 'Đang quét cấu hình Claude trên máy…';
    const loaded = await handbook.setupMap();
    map = loaded;
    view = buildSetupView(loaded);
    leavesByRef = new Map([view.global, ...view.accounts, ...view.projects].flatMap((b) => b.leaves.map((l) => [l.ref, l] as const)));
    canvas.innerHTML = renderSetupView(view);
    resizeObserver.disconnect();
    const diagram = canvas.querySelector('.sm-diagram');
    if (diagram) resizeObserver.observe(diagram);
    clearFocus();
    const total = loaded.projects.length + loaded.globalOnlyProjects.length;
    $('.sm-meta').textContent =
      `Quét lúc ${new Date(loaded.scannedAt).toLocaleTimeString('vi-VN')} · ${loaded.accounts.length} account · ${total} thư mục từng chạy claude (${loaded.projects.length} có cấu hình riêng). Chỉ đọc tên/số lượng, không đọc nội dung bí mật.`;
  }

  root.addEventListener('click', (e) => {
    const target = e.target as Element;
    const modeBtn = target.closest<HTMLElement>('[data-mode]');
    if (modeBtn) return setMode(modeBtn.dataset['mode'] as ColorMode);
    const act = target.closest<HTMLElement>('[data-act]')?.dataset['act'];
    if (act === 'full') return toggleFullscreen();
    if (act === 'reload') {
      load().catch((err: unknown) => ($('.sm-meta').textContent = errorText(err)));
      return;
    }
    if (target.closest('.sm-close')) return clearFocus();
    const box = target.closest<HTMLElement>('.sm-canvas [data-ref]');
    if (box?.dataset['ref']) return select(box.dataset['ref']);
    if (target.closest('.sm-canvas')) clearFocus(); // click on empty space
  });
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    if (root.classList.contains('is-fullscreen')) toggleFullscreen(false);
    else if (!panel.hidden) clearFocus();
  };
  document.addEventListener('keydown', onKey);

  setMode('scope');
  try {
    await load();
  } catch (err) {
    $('.sm-meta').textContent = `Không tải được sơ đồ: ${errorText(err)}`;
  }

  return {
    destroy() {
      resizeObserver.disconnect();
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('sm-lock-scroll');
    },
  };
}
