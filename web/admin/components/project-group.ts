// One project in the table of the Projects page of "Lighthouse" (plans 11, 14): its head (fold, name = its page, ★, how many, folder, VS
// Code, "New", "⋯"), which stays in sight while its rows scroll, and its conversations, the first ones until the owner asks
// for all. A project not used for two weeks starts folded. Buttons from allowedActions only.
import { html, nothing, type TemplateResult } from 'lit';
import { newKey } from '../../launching/launching.ts';
import type { ProjectView } from '../../shared/api-types.ts';
import { canProject, initials, lastUsedLabel, projectPageUrl } from '../../shared/project-format.ts';
import { icon } from '../admin-icons.ts';
import { toggled, type AdminState } from '../admin-store.ts';
import { firstRows, isQuiet, lastWorkedAt, type SessionGroup } from '../sessions-view.ts';
import { ghostRows, sessionRows, type SessionTableOptions } from './session-table.ts';
import { plural, tr } from '../../shared/i18n.ts';

/** Rows of a group before "Show more": a project can hold hundreds. More while a search or a filter narrows the list. */
const ROWS = 5;
const ROWS_NARROWED = 10;

export interface ProjectGroupHandlers {
  readonly launchNew: (p: ProjectView) => void;
  readonly openEditor: (p: ProjectView) => void;
  readonly edit: (p: ProjectView) => void;
  /** Fold, unfold, show every row. */
  readonly set: (patch: Partial<AdminState>) => void;
}

/** How many conversations, how many run, or what is wrong. `last` = also when it was last used (nothing else tells it). */
export function projectNote(g: SessionGroup, running: number, last = false): TemplateResult {
  const { project, load, rows } = g;
  if (project.state === 'missing') return html`<span class="is-bad">${tr('Folder not found', 'Không tìm thấy thư mục')}</span>`;
  if (load?.status === 'error')
    return html`<span class="is-bad" title=${load.message ?? ''}>${tr('Could not load', 'Không tải được')}</span>`;
  if (load?.indexing) return html`<span>${tr('Reading', 'Đang đọc')} ${load.indexing.done}/${load.indexing.total}…</span>`;
  const used = last ? lastUsedLabel(lastWorkedAt(g))?.replace(/^./, (first) => first.toLowerCase()) : null; // inside a sentence
  const count = load && load.status === 'ok' ? tr(plural(rows.length, 'conversation'), `${rows.length} conversation`) : '';
  return html`<span
    >${count}${running ? html`<i class="live" title="${running} ${tr('Claude Code processes running here', 'tiến trình Claude Code đang chạy ở đây')}"></i>${running} ${tr('running', 'đang chạy')}` : nothing}${used ? html`<i class="mid">·</i>${tr('last used', 'dùng lần cuối')} ${used}` : nothing}</span
  >`;
}

/** The project's own colour and letters, the same as in the Ctrl K launcher. */
export const projectSign = (p: ProjectView): TemplateResult =>
  html`<span class="p-icon sm" style="--pc:${p.color}" aria-hidden="true">${initials(p.name)}</span>`;

export function projectActions(p: ProjectView, opening: boolean, { launchNew, openEditor, edit }: ProjectGroupHandlers): TemplateResult {
  return html`<span class="gr-acts">
    ${
      canProject(p, 'browseFiles')
        ? html`<button
            class="btn sm ghost on-pc"
            type="button"
            data-cmd="vscode"
            title="${tr('Open the folder in VS Code', 'Mở thư mục trong VS Code')}"
            @click=${() => openEditor(p)}
          >
            VS Code
          </button>`
        : nothing
    }
    ${
      canProject(p, 'launch')
        ? html`<button
            class="btn sm"
            type="button"
            data-cmd="new"
            title="${tr('New conversation in a terminal', 'Conversation mới trong terminal')}"
            ?disabled=${opening}
            @click=${() => launchNew(p)}
          >
            ${icon('plus')}${opening ? tr('Opening…', 'Đang mở…') : tr('New', 'Mới')}
          </button>`
        : html`<button class="btn sm" type="button" data-cmd="fix-path" @click=${() => edit(p)}>${tr('Fix path', 'Sửa đường dẫn')}</button>`
    }
    <button
      class="icon-btn"
      type="button"
      data-cmd="edit"
      title="${tr('Edit · pin · remove from the list', 'Sửa · ghim · bỏ khỏi danh sách')}"
      aria-label="${tr('Edit', 'Sửa')} ${p.name}"
      @click=${() => edit(p)}
    >
      ${icon('more')}
    </button>
  </span>`;
}

export function projectGroup(
  g: SessionGroup,
  s: AdminState,
  processes: number,
  o: SessionTableOptions,
  on: ProjectGroupHandlers,
): TemplateResult {
  const p = g.project;
  const narrowed = s.filter !== 'all' || Boolean(s.query.trim());
  const shut = s.folds.get(p.id) ?? (!narrowed && isQuiet(g, processes)); // what is searched for is never hidden by itself
  const cut = s.full.has(p.id) ? g.rows : firstRows(g.rows, narrowed ? ROWS_NARROWED : ROWS);
  const more = g.rows.length - cut.length;
  const waiting = canProject(p, 'viewConversations') && (!g.load || (g.load.status === 'loading' && !g.rows.length));
  const wide = o.columns.length;
  return html`<tbody data-project=${p.id}>
    <tr class="gr" data-key="g-${p.id}">
      <td colspan=${wide}>
        <div>
          <button
            class="gr-fold"
            type="button"
            aria-expanded=${String(!shut)}
            aria-label="${shut ? tr('Unfold', 'Mở') : tr('Fold', 'Gập')} ${p.name}"
            @click=${() => on.set({ folds: new Map(s.folds).set(p.id, !shut) })}
          >
            ${icon('chevronDown', shut ? 'shut' : '')}
          </button>
          ${projectSign(p)}
          ${canProject(p, 'browseFiles') ? html`<a class="gr-name" href=${projectPageUrl(p)} title="${tr("Open the project's page", 'Mở trang project')}">${p.name}</a>` : html`<b class="gr-name">${p.name}</b>`}
          ${p.pinned ? icon('star', 'star') : nothing} ${projectNote(g, processes, shut)}
          <span class="gr-path mono" title=${p.path}><bdi>${p.path}</bdi></span
          >${projectActions(p, o.opening.has(newKey(p)), on)}
        </div>
      </td>
    </tr>
    ${shut ? nothing : waiting ? ghostRows(wide, 2) : sessionRows(cut, o)}
    ${
      !shut && more > 0
        ? html`<tr class="gr-more" data-key="m-${p.id}">
            <td colspan=${wide}>
              <button class="lk" type="button" data-cmd="more" @click=${() => on.set({ full: toggled(s.full, p.id, true) })}>
                ${tr(`Show ${more} more`, `Xem thêm ${more} conversation`)}
              </button>
            </td>
          </tr>`
        : nothing
    }
  </tbody>`;
}
