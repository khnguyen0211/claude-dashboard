// Setup map view -> HTML (real text, crisp at any size; wires are drawn as SVG by the widget).
// Each leaf carries data-mech so the map can be coloured by scope or by mechanism.
import { esc } from '../../shared/html-escape.ts';
import { COMPONENTS, MECHANISMS, type MechanismKey } from '../mechanisms/claude-component-mechanisms.ts';
import type { Box, SetupView } from './setup-map-view-model.ts';

export type ColorMode = 'scope' | 'mechanism';

function leafHtml(l: Box['leaves'][number]): string {
  const mech = l.component ? COMPONENTS[l.component].mechanism : '';
  return `<button type="button" class="sm-leaf${l.tone ? ` tone-${l.tone}` : ''}" data-ref="${esc(l.ref)}" data-mech="${mech}">
    <span class="sm-leaf-title">${esc(l.title)}</span>
    <span class="sm-leaf-meta">${esc(l.meta)}</span>
    ${mech ? `<span class="sm-mech-tag" title="${esc(MECHANISMS[mech].hint)}">${esc(MECHANISMS[mech].short)}</span>` : ''}
  </button>`;
}

function boxHtml(box: Box, kind: 'account' | 'global' | 'project'): string {
  return `<section class="sm-box sm-${kind}" data-ref="${esc(box.ref)}">
    <header class="sm-box-head" data-ref="${esc(box.ref)}">
      <span class="sm-box-title">${esc(box.title)}</span>
      ${box.subtitle ? `<span class="sm-box-sub">${esc(box.subtitle)}</span>` : ''}
    </header>
    <div class="sm-leaves">${box.leaves.map(leafHtml).join('')}</div>
  </section>`;
}

const tierHead = (n: number, title: string, note: string) =>
  `<div class="sm-tier-head"><span class="sm-step">${n}</span><b>${title}</b><span class="muted">${note}</span></div>`;

export function renderSetupView(view: SetupView): string {
  const others = view.others
    ? `<section class="sm-box sm-project sm-others" data-ref="others"><header class="sm-box-head" data-ref="others"><span class="sm-box-title">Dự án khác</span></header>
        <div class="sm-leaves"><button type="button" class="sm-leaf tone-muted" data-ref="others:list"><span class="sm-leaf-title">${view.others.count} thư mục</span><span class="sm-leaf-meta">chỉ dùng cấu hình global</span></button></div></section>`
    : '';
  return `<div class="sm-diagram">
    <svg class="sm-wires" aria-hidden="true"></svg>
    <div class="sm-tier" data-tier="accounts">
      ${tierHead(1, 'Account', 'chọn bằng CLAUDE_CONFIG_DIR · riêng từng account')}
      <div class="sm-row">${view.accounts.map((a) => boxHtml(a, 'account')).join('')}</div>
    </div>
    <div class="sm-tier" data-tier="global">
      ${tierHead(2, 'Global', 'áp dụng cho MỌI dự án, mọi account liên kết')}
      <div class="sm-row">${boxHtml(view.global, 'global')}</div>
    </div>
    <div class="sm-tier" data-tier="projects">
      ${tierHead(3, 'Dự án', 'chỉ áp dụng khi chạy claude trong thư mục đó · dùng chung mọi account')}
      <div class="sm-grid">${view.projects.map((p) => boxHtml(p, 'project')).join('')}${others}</div>
    </div>
  </div>`;
}

/** Legend for the current colour mode. */
export function legendHtml(mode: ColorMode): string {
  if (mode === 'mechanism') {
    return (Object.entries(MECHANISMS) as Array<[MechanismKey, (typeof MECHANISMS)[MechanismKey]]>)
      .map(([key, m]) => `<span class="sm-key" data-mech="${key}" title="${esc(m.hint)}">${esc(m.label)}</span>`)
      .join('');
  }
  return `<span class="sm-key scope-account">Account · riêng</span><span class="sm-key scope-global">Global · mọi dự án</span>
    <span class="sm-key scope-project">Dự án · chỉ thư mục đó</span><span class="sm-key scope-warn">Cần chú ý</span>`;
}
