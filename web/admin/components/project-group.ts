// One project in the table of the Projects page of "Hải đăng" (plan 11): its head (fold, name = its page, ★, how many, folder, VS
// Code, "Mới", "⋯") and its conversations, the first ones until the owner asks for all. Buttons from allowedActions only.
import { html, nothing, type TemplateResult } from 'lit';
import type { ProjectView } from '../../shared/api-types.ts';
import { canProject, projectPageUrl } from '../../shared/project-format.ts';
import { icon } from '../admin-icons.ts';
import { toggled, type AdminState } from '../admin-store.ts';
import type { SessionGroup } from '../sessions-view.ts';
import { ghostRows, sessionRows, type SessionTableOptions } from './session-table.ts';
import { plural, tr } from '../../shared/i18n.ts';

/** Rows of a group before "Xem thêm": a project can hold hundreds. */
const ROWS = 10;

export interface ProjectGroupHandlers {
  readonly launchNew: (p: ProjectView) => void;
  readonly openEditor: (p: ProjectView) => void;
  readonly edit: (p: ProjectView) => void;
  /** Fold, unfold, show every row. */
  readonly set: (patch: Partial<AdminState>) => void;
}

function note({ project, load, rows }: SessionGroup, running: number): TemplateResult {
  if (project.state === 'missing') return html`<span class="is-bad">${tr('Folder not found', 'Không tìm thấy thư mục')}</span>`;
  if (load?.status === 'error')
    return html`<span class="is-bad" title=${load.message ?? ''}>${tr('Could not load', 'Không tải được')}</span>`;
  if (load?.indexing) return html`<span>${tr('Reading', 'Đang đọc')} ${load.indexing.done}/${load.indexing.total}…</span>`;
  const count = load && load.status === 'ok' ? tr(plural(rows.length, 'conversation'), `${rows.length} conversation`) : '';
  return html`<span
    >${count}${running ? html`<i class="live" title="${running} ${tr('Claude Code processes running here', 'tiến trình Claude Code đang chạy ở đây')}"></i>${running} ${tr('running', 'đang chạy')}` : nothing}</span
  >`;
}

function actions(p: ProjectView, opening: boolean, { launchNew, openEditor, edit }: ProjectGroupHandlers): TemplateResult {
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
  const shut = s.closed.has(p.id);
  const cut = s.full.has(p.id) ? g.rows : g.rows.slice(0, ROWS);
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
            @click=${() => on.set({ closed: toggled(s.closed, p.id) })}
          >
            ${icon('chevronDown', shut ? 'shut' : '')}
          </button>
          ${canProject(p, 'browseFiles') ? html`<a class="gr-name" href=${projectPageUrl(p)} title="${tr("Open the project's page", 'Mở trang project')}">${p.name}</a>` : html`<b class="gr-name">${p.name}</b>`}
          ${p.pinned ? icon('star', 'star') : nothing} ${note(g, processes)}
          <span class="gr-path mono" title=${p.path}><bdi>${p.path}</bdi></span
          >${actions(p, s.opening.has(`new:${p.id}`), on)}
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
