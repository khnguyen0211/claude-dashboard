// One project card (mockup v2): identical structure for every card — top (icon, name, folder, running),
// one line of facts, a flexible gap, the actions on the bottom edge — so cards of a row line up
// (design-guidelines §7.1). Buttons come from the API's allowedActions only. Name and icon open the project's
// page (its conversations: pick one there to continue it — no "continue the latest" here, decision 53).
import { html, nothing, type TemplateResult } from 'lit';
import type { ProjectView } from '../../shared/api-types.ts';
import { canProject, initials, lastUsedLabel, projectPageUrl } from '../../shared/project-format.ts';
import { tr } from '../../shared/i18n.ts';

export interface CardHandlers {
  /** A new conversation in the project's folder. */
  readonly launch: (p: ProjectView) => void;
  readonly edit: (p: ProjectView) => void;
}

/** Faded shape of a card while the list loads (real shapes, no fake text). */
export const ghostCard = (i: number): TemplateResult =>
  html`<article class="p-card glass is-ghost" aria-hidden="true" style="--i:${i}">
    <div class="p-top"><span class="p-icon sk"></span><span class="sk ghost-line"></span><span></span></div>
    <div class="p-facts"><span class="sk ghost-line short"></span></div>
    <span></span>
    <div class="p-actions"><span class="sk ghost-btn"></span><span class="sk ghost-btn"></span></div>
  </article>`;

function facts(p: ProjectView): TemplateResult {
  if (p.state === 'missing') return html`<span class="p-warn">${tr('⚠ Folder not found', '⚠ Không tìm thấy thư mục')}</span>`;
  const last = lastUsedLabel(p.lastUsedAt);
  const lastTitle = p.lastLaunch?.accountEmail
    ? tr(`Last opened from the dashboard with ${p.lastLaunch.accountEmail}`, `Mở gần nhất từ dashboard bằng ${p.lastLaunch.accountEmail}`)
    : tr('The last time Claude Code wrote a conversation', 'Lần Claude Code ghi conversation gần nhất');
  return html`<span title=${lastTitle}
      >${last ? tr(`Last ${last}`, `Lần cuối ${last}`) : tr('Claude Code has not run here yet', 'Chưa mở Claude Code ở đây')}</span
    >
    ${p.branch ? html`<span class="p-branch" title="${tr('Current git branch', 'Nhánh git hiện tại')}">⎇ ${p.branch}</span>` : nothing}`;
}

function actions(p: ProjectView, busy: ReadonlySet<string>, on: CardHandlers): TemplateResult {
  const opening = busy.has(`${p.id}:new`);
  const edit = html`<button
    class="btn ghost sm icon push"
    type="button"
    data-cmd="edit"
    title="${tr('Edit · pin · remove from the list', 'Sửa · ghim · bỏ khỏi danh sách')}"
    aria-label="${tr('Edit', 'Sửa')} ${p.name}"
    @click=${() => on.edit(p)}
  >
    ⋯
  </button>`;
  if (!canProject(p, 'launch')) {
    return canProject(p, 'edit')
      ? html`<button class="btn sm" type="button" data-cmd="fix-path" @click=${() => on.edit(p)}>${tr('Fix path', 'Sửa đường dẫn')}</button
          >${edit}`
      : edit;
  }
  // Never used here: "▶ Mở Claude"; used: "+ Mới" (to continue one, open the project and pick it)
  return html`<button
      class="btn ${p.lastUsedAt ? '' : 'primary'} sm"
      type="button"
      data-cmd="new"
      ?disabled=${opening}
      title="${tr('New conversation', 'Conversation mới')}"
      @click=${() => on.launch(p)}
    >
      ${opening ? tr('Opening…', 'Đang mở…') : p.lastUsedAt ? tr('+ New', '+ Mới') : tr('▶ Open Claude', '▶ Mở Claude')}</button
    >${edit}`;
}

const name = (p: ProjectView) =>
  html`${p.name}${p.pinned ? html` <span class="p-pin" title="${tr('Pinned', 'Đã ghim')}">★</span>` : nothing}`;
const icon = (p: ProjectView) => {
  const shape = html`<span class="p-icon" style="--pc:${p.color}" aria-hidden="true">${initials(p.name)}</span>`;
  return canProject(p, 'browseFiles')
    ? html`<a class="p-icon-link" href=${projectPageUrl(p)} tabindex="-1" aria-hidden="true">${shape}</a>`
    : shape;
};

export function projectCard(p: ProjectView, i: number, running: number, busy: ReadonlySet<string>, on: CardHandlers): TemplateResult {
  return html`<article
    class="p-card glow-card glass rise ${p.state === 'missing' ? 'is-missing' : ''}"
    data-project=${p.id}
    style="--i:${i}"
  >
    <div class="p-top">
      ${icon(p)}
      <div class="p-name">
        ${
          canProject(p, 'browseFiles')
            ? html`<a class="p-link one-line" href=${projectPageUrl(p)} title="${tr("See the project's files", 'Xem cấu trúc project')}"
                >${name(p)}</a
              >`
            : html`<b class="one-line">${name(p)}</b>`
        }
        <span class="p-path one-line" title=${p.path}><bdi>${p.path}</bdi></span>
      </div>
      ${running ? html`<span class="p-run" title="${running} ${tr('Claude Code sessions running in this folder', 'session Claude Code đang chạy trong thư mục này')}">${running}</span>` : html`<span></span>`}
    </div>
    <div class="p-facts">${facts(p)}</div>
    <span></span>
    <div class="p-actions">${actions(p, busy, on)}</div>
  </article>`;
}
