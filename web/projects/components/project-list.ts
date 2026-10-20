// <project-list>: the Projects section — head (count, "+ Thêm project"), then one of: faded card shapes
// while loading, an error with "Thử lại", the first-visit empty state (folders Claude Code opened, one click
// to add), or the grid of cards. Cards follow the pointer like the account cards.
import { html, nothing, type TemplateResult } from 'lit';
import type { FolderSuggestion, ProjectView } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { followPointer } from '../../shared/pointer-follow.ts';
import { lastUsedLabel } from '../../shared/project-format.ts';
import { StoreController } from '../../shared/store.ts';
import type { ProjectsState, ProjectsStore } from '../projects-store.ts';
import { ghostCard, projectCard, type CardHandlers } from './project-card.ts';

export interface ProjectListDeps extends CardHandlers {
  readonly store: ProjectsStore;
  readonly add: (path?: string) => void;
  readonly retry: () => void;
}

const MAX_EMPTY_SUGGESTIONS = 5;

export class ProjectList extends WiredElement<ProjectListDeps> {
  #view: StoreController<ProjectsState> | null = null;
  #following = false;

  protected override wire(deps: ProjectListDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  override updated(): void {
    const grid = this.querySelector<HTMLElement>('.p-grid');
    if (grid && !this.#following) {
      followPointer(grid, '.p-card');
      this.#following = true;
    }
  }

  #empty(suggestions: readonly FolderSuggestion[]): TemplateResult {
    const list = suggestions.slice(0, MAX_EMPTY_SUGGESTIONS);
    return html`<section class="p-empty glass rise" style="--i:2">
      <h2>Chưa có project nào</h2>
      <p class="muted">Thêm thư mục dự án để mở Claude Code đúng chỗ bằng một cú bấm.</p>
      <button class="btn primary" type="button" id="empty-add" @click=${() => this.deps.add()}>+ Thêm project</button>
      ${
        list.length
          ? html`<div class="p-suggest">
              <div class="p-suggest-title">Claude Code từng mở</div>
              ${list.map(
                (s) =>
                  html`<div class="p-suggest-row">
                    <span class="p-path one-line" title=${s.path}><bdi>${s.path}</bdi></span>
                    <span class="muted">${lastUsedLabel(s.lastUsedAt) ?? ''}</span>
                    <button class="btn sm" type="button" @click=${() => this.deps.add(s.path)}>Thêm</button>
                  </div>`,
              )}
            </div>`
          : nothing
      }
    </section>`;
  }

  #content(state: ProjectsState): TemplateResult {
    if (state.listError && !state.projects) {
      return html`<div class="p-error glass" role="alert">
        <span>Không tải được danh sách: ${state.listError}</span>
        <button class="btn sm" type="button" @click=${() => this.deps.retry()}>Thử lại</button>
      </div>`;
    }
    if (!state.projects) return html`<div class="p-grid">${[0, 1, 2].map((i) => ghostCard(i + 2))}</div>`;
    if (!state.projects.length) return this.#empty(state.suggestions);
    return html`<div class="p-grid" data-align-last>
      ${state.projects.map((p: ProjectView, i) => projectCard(p, i + 2, state.running[p.id] ?? 0, state.busy, this.deps))}
    </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const count = state.projects?.length;
    return html`<div class="section-head rise" style="--i:1">
        <h2>Projects ${count ? html`<span class="count">${count}</span>` : nothing}</h2>
        ${count ? html`<button class="btn primary sm" type="button" id="add-project" @click=${() => this.deps.add()}>+ Thêm project</button>` : nothing}
      </div>
      ${this.#content(state)}`;
  }
}

customElements.define('project-list', ProjectList);
