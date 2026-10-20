// <project-header>: one thin line under the top bar of a project's page (mockups/project-detail-v3.html): the
// project's name (its folder in the title) and ONE small launch button, from allowedActions only: "▶ Tiếp tục"
// when it was used before (Shift + click = a new conversation), else "▶ Mở Claude". No card, no icon, no path.
// Loading: a faded line; a project no longer in the list: a short notice with the way back.
import { html, nothing, type TemplateResult } from 'lit';
import type { ProjectView } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { canProject } from '../../shared/project-format.ts';
import { StoreController } from '../../shared/store.ts';
import type { ProjectsState, ProjectsStore } from '../../projects/projects-store.ts';

export interface ProjectHeaderDeps {
  readonly store: ProjectsStore;
  readonly projectId: string;
  readonly launch: (p: ProjectView, mode: 'continue' | 'new') => void;
}

export class ProjectHeader extends WiredElement<ProjectHeaderDeps> {
  #view: StoreController<ProjectsState> | null = null;

  protected override wire(deps: ProjectHeaderDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  #launch(p: ProjectView, busy: ReadonlySet<string>): TemplateResult | typeof nothing {
    if (!canProject(p, 'launch')) return nothing;
    const opening = busy.has(`${p.id}:continue`) || busy.has(`${p.id}:new`);
    const used = Boolean(p.lastUsedAt);
    return html`<button
      class="btn primary pd-launch"
      type="button"
      data-cmd=${used ? 'continue' : 'new'}
      title=${used ? 'Tiếp tục conversation gần nhất · Shift + bấm: conversation mới' : 'Mở Claude Code trong thư mục này'}
      ?disabled=${opening}
      @click=${(e: MouseEvent) => this.deps.launch(p, used && !e.shiftKey ? 'continue' : 'new')}
    >
      ${opening ? 'Đang mở…' : used ? '▶ Tiếp tục' : '▶ Mở Claude'}
    </button>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const back = html`<a class="pd-back" href="/manage/projects/">Về danh sách Projects</a>`;
    if (state.listError && !state.projects) {
      return html`<div class="pd-head rise" style="--i:1" role="alert">
        <span>Không tải được project: ${state.listError}</span>${back}
      </div>`;
    }
    if (!state.projects) {
      return html`<div class="pd-head is-ghost" aria-hidden="true"><span class="sk ghost-line"></span></div>`;
    }
    const p = state.projects.find((x) => x.id === this.deps.projectId);
    if (!p)
      return html`<div class="pd-head rise" style="--i:1" role="alert"><span>Project này không còn trong danh sách.</span>${back}</div>`;
    return html`<div class="pd-head rise" style="--i:1" data-project=${p.id}>
      <h1 class="one-line" title=${p.path}>${p.name}</h1>
      ${p.pinned ? html`<span class="p-pin" title="Đã ghim">★</span>` : nothing} ${this.#launch(p, state.busy)}
    </div>`;
  }
}

customElements.define('project-header', ProjectHeader);
