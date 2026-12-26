// <admin-projects>: the Projects page of "Lighthouse" (plans 11, 14): every project's conversations in one table, a foldable group per
// project, or a grid with a card per project (its page, VS Code, a new conversation, edit), a filter ("hidden:" = the hidden ones), running / starred, sortable
// columns. First visit: the folders Claude Code opened, one click to add.
import { html, nothing, type TemplateResult } from 'lit';
import type { ConversationView, ProjectView } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import type { OpeningState, OpeningStore } from '../../launching/launching.ts';
import { StoreController } from '../../shared/store.ts';
import { folderSuggestionList } from '../../projects/components/folder-suggestion-list.ts';
import type { ProjectsState, ProjectsStore } from '../../projects/projects-store.ts';
import { icon, type IconName } from '../admin-icons.ts';
import type { AdminState, AdminStore, ProjectsView } from '../admin-store.ts';
import { ghostCards, projectGrid } from '../components/project-card.ts';
import { projectGroup, type ProjectGroupHandlers } from '../components/project-group.ts';
import { RowMotion } from '../components/row-motion.ts';
import { ghostRows, sessionTable, visibleColumns, type SessionTableOptions } from '../components/session-table.ts';
import { keepProjectsView } from '../projects-view-memory.ts';
import { filterCounts, nextSort, sessionGroups, type SessionFilter } from '../sessions-view.ts';
import { tr } from '../../shared/i18n.ts';

export interface AdminProjectsDeps {
  readonly projects: ProjectsStore;
  readonly admin: AdminStore;
  readonly openings: OpeningStore;
  readonly search: (query: string) => void;
  readonly resume: (project: ProjectView, c: ConversationView) => void;
  readonly launchNew: (p: ProjectView) => void;
  readonly openEditor: (p: ProjectView) => void;
  /** The project form: edit `p`, or add (optionally with a folder already chosen). */
  readonly edit: (p: ProjectView | null, path?: string) => void;
  readonly retry: () => void;
}

const FILTERS: ReadonlyArray<readonly [SessionFilter, string]> = [
  ['all', tr('All', 'Tất cả')],
  ['running', tr('Running', 'Đang chạy')],
  ['starred', tr('Starred', 'Đánh dấu')],
];

const VIEWS: ReadonlyArray<readonly [ProjectsView, IconName, string]> = [
  ['list', 'rows', tr('As a list', 'Dạng danh sách')],
  ['grid', 'grid', tr('As cards', 'Dạng thẻ')],
];

export class AdminProjects extends WiredElement<AdminProjectsDeps> {
  readonly #motion = new RowMotion(this);
  #projects: StoreController<ProjectsState> | null = null;
  #admin: StoreController<AdminState> | null = null;
  #openings: StoreController<OpeningState> | null = null;

  protected override wire(deps: AdminProjectsDeps): void {
    this.#projects = new StoreController(this, deps.projects);
    this.#admin = new StoreController(this, deps.admin);
    this.#openings = new StoreController(this, deps.openings);
    window.addEventListener('resize', () => this.requestUpdate()); // the table drops columns
  }

  /** A change of the table the owner asked for: rows slide to their new place. */
  #set(patch: Partial<AdminState>): void {
    this.#motion.capture();
    this.deps.admin.update(patch);
    if (patch.view || patch.folds)
      keepProjectsView(this.deps.admin.state, new Set((this.#projects?.state.projects ?? []).map((p) => p.id)));
  }

  #toolbar(projects: readonly ProjectView[], s: AdminState): TemplateResult {
    const counts = filterCounts(projects, s.sessions);
    return html`<div class="ad-tools" data-in style="--i:0">
      <label class="flt"
        >${icon('search')}<input
          type="search"
          data-filter-input
          placeholder="${tr('Filter conversations', 'Lọc conversation')}"
          autocomplete="off"
          aria-label="${tr('Filter conversations (type hidden: to see the hidden ones)', 'Lọc conversation (gõ ẩn: để xem conversation đã ẩn)')}"
          .value=${s.query}
          @input=${(e: Event) => this.deps.search((e.target as HTMLInputElement).value)}
        /><kbd>/</kbd></label
      >
      <div class="seg" role="group" aria-label="${tr('Show', 'Hiện')}">
        ${FILTERS.map(
          ([f, name]) =>
            html`<button type="button" data-filter=${f} aria-pressed=${String(s.filter === f)} @click=${() => this.#set({ filter: f })}>
              ${name} <span class="n">${counts[f]}</span>
            </button>`,
        )}
      </div>
      <span class="sp"></span>
      <div class="views" role="group" aria-label="${tr('Show projects', 'Cách hiện project')}">
        ${VIEWS.map(
          ([view, sign, name]) =>
            html`<button
              type="button"
              data-view=${view}
              title=${name}
              aria-label=${name}
              aria-pressed=${String(s.view === view)}
              @click=${() => s.view !== view && this.#set({ view })}
            >
              ${s.view === view ? icon('check') : nothing}${icon(sign)}
            </button>`,
        )}
      </div>
      <button class="btn primary" type="button" id="add-project" data-ledge="9" @click=${() => this.deps.edit(null)}>
        ${icon('plus')}${tr('Add project', 'Thêm project')}
      </button>
    </div>`;
  }

  #empty(state: ProjectsState): TemplateResult {
    return html`<section class="ad-panel ad-first" data-in style="--i:0">
      <h2>${tr('No project yet', 'Chưa có project nào')}</h2>
      <p>
        ${tr('Add a project folder to open Claude Code in the right place with one click.', 'Thêm thư mục dự án để mở Claude Code đúng chỗ bằng một cú bấm.')}
      </p>
      <button class="btn primary" type="button" id="empty-add" @click=${() => this.deps.edit(null)}>
        ${icon('plus')}${tr('Add project', 'Thêm project')}
      </button>
      ${folderSuggestionList(state.suggestions, { action: tr('Add', 'Thêm'), choose: (path) => this.deps.edit(null, path) })}
    </section>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#projects?.state;
    const s = this.#admin?.state;
    if (!state || !s) return nothing;
    if (state.listError && !state.projects) {
      return html`<section class="ad-panel ad-first" role="alert">
        <p>${tr('Could not load the list:', 'Không tải được danh sách:')} ${state.listError}</p>
        <button class="btn" type="button" @click=${() => this.deps.retry()}>${tr('Try again', 'Thử lại')}</button>
      </section>`;
    }
    if (state.projects && !state.projects.length) return this.#empty(state);
    const projects = state.projects ?? [];
    const o: SessionTableOptions = {
      columns: visibleColumns(['mark', 'title', 'branch', 'turns', 'source', 'time', 'act']),
      sort: { now: s.sort, by: (key) => this.#set({ sort: nextSort(s.sort, key) }) },
      opening: this.#openings?.state.opening ?? new Set<string>(),
      resume: this.deps.resume,
    };
    const { launchNew, openEditor, edit } = this.deps;
    const on: ProjectGroupHandlers = { launchNew, openEditor, edit, set: (patch) => this.#set(patch) };
    const groups = sessionGroups(projects, s.sessions, { filter: s.filter, sort: s.sort, searching: Boolean(s.query.trim()) });
    const nothingFits = state.projects && !groups.length;
    return html`${this.#toolbar(projects, s)}
      <section class="ad-panel ad-grow" data-in style="--i:1" aria-label="${tr('Conversations by project', 'Conversation theo project')}">
        <div class="pb thin-scroll">
          ${
            nothingFits
              ? html`<p class="empty">
                  ${tr('No conversation matches.', 'Không có conversation nào khớp.')}
                  <button class="lk" type="button" @click=${() => (this.#set({ filter: 'all' }), this.deps.search(''))}>
                    ${tr('Clear the filter', 'Bỏ lọc')}
                  </button>
                </p>`
              : s.view === 'grid'
                ? state.projects
                  ? projectGrid(groups, s, state.running, o, on)
                  : ghostCards()
                : sessionTable(
                    state.projects
                      ? groups.map((g) => projectGroup(g, s, state.running[g.project.id] ?? 0, o, on))
                      : html`<tbody>
                          ${ghostRows(o.columns.length, 6)}
                        </tbody>`,
                    o,
                  )
          }
        </div>
      </section>`;
  }
}

customElements.define('admin-projects', AdminProjects);
