// <project-header>: the compact strip on top of a project's page (mockup v2): back to the list, icon, name,
// folder, and the same open buttons as its card (from allowedActions only) plus "show in Explorer".
// Loading: a faded strip; a project no longer in the list: a short notice with the way back.
import { html, nothing, type TemplateResult } from 'lit';
import type { ProjectView } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { canProject, initials } from '../../shared/project-format.ts';
import { StoreController } from '../../shared/store.ts';
import type { ProjectsState, ProjectsStore } from '../../projects/projects-store.ts';
import { FOLDER_ICON } from './detail-icons.ts';

export interface ProjectHeaderDeps {
  readonly store: ProjectsStore;
  readonly projectId: string;
  readonly launch: (p: ProjectView, mode: 'continue' | 'new') => void;
  readonly openFolder: (p: ProjectView) => void;
}

export class ProjectHeader extends WiredElement<ProjectHeaderDeps> {
  #view: StoreController<ProjectsState> | null = null;

  protected override wire(deps: ProjectHeaderDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  #actions(p: ProjectView, busy: ReadonlySet<string>): TemplateResult {
    const running = (mode: string) => busy.has(`${p.id}:${mode}`);
    const any = running('continue') || running('new');
    const button = (mode: 'continue' | 'new', label: string, primary: boolean) =>
      html`<button
        class="btn sm ${primary ? 'primary' : ''}"
        type="button"
        data-cmd=${mode}
        ?disabled=${any}
        @click=${() => this.deps.launch(p, mode)}
      >
        ${running(mode) ? 'Đang mở…' : label}
      </button>`;
    const launch = !canProject(p, 'launch')
      ? nothing
      : p.lastUsedAt
        ? html`${button('continue', '↻ Tiếp tục', true)}${button('new', '+ Mới', false)}`
        : button('new', '▶ Mở Claude', true);
    return html`<div class="pd-actions">
      ${launch}
      ${
        canProject(p, 'browseFiles')
          ? html`<button
              class="btn ghost sm icon on-pc"
              type="button"
              data-cmd="explorer"
              title="Mở thư mục trong Explorer"
              aria-label="Mở thư mục trong Explorer"
              @click=${() => this.deps.openFolder(p)}
            >
              ${FOLDER_ICON}
            </button>`
          : nothing
      }
    </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const back = html`<a class="icon-btn" href="/manage/projects/" title="Về danh sách Projects" aria-label="Về danh sách Projects">←</a>`;
    if (state.listError && !state.projects) {
      return html`<div class="pd-head glass rise" style="--i:1" role="alert">
        ${back}<span>Không tải được project: ${state.listError}</span>
      </div>`;
    }
    if (!state.projects) {
      return html`<div class="pd-head glass is-ghost" aria-hidden="true">
        <span class="icon-btn"></span><span class="p-icon sk"></span><span class="sk ghost-line"></span>
      </div>`;
    }
    const p = state.projects.find((x) => x.id === this.deps.projectId);
    if (!p)
      return html`<div class="pd-head glass rise" style="--i:1" role="alert">
        ${back}<span>Project này không còn trong danh sách.</span>
      </div>`;
    return html`<div class="pd-head glass rise" style="--i:1" data-project=${p.id}>
      ${back}
      <span class="p-icon" style="--pc:${p.color}" aria-hidden="true">${initials(p.name)}</span>
      <div class="pd-name">
        <h1 class="one-line">${p.name}${p.pinned ? html` <span class="p-pin" title="Đã ghim">★</span>` : nothing}</h1>
        <span class="p-path one-line" title=${p.path}><bdi>${p.path}</bdi></span>
      </div>
      ${this.#actions(p, state.busy)}
    </div>`;
  }
}

customElements.define('project-header', ProjectHeader);
