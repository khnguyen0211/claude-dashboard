// <project-side-head>: head of the left column of a project's page (removed mockup project-detail-v4) — the
// project's name (its folder in the title), ★ when pinned, "+ New" (a new conversation in a terminal, from
// allowedActions, on every tab), then the text tabs Conversations · Source · Harness (the open one underlined,
// its URL in the href so a middle click / Back / F5 work). Loading: a faded line; a project no longer in the
// list: a short notice with the way back.
import { html, nothing, type TemplateResult } from 'lit';
import type { ProjectView } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { canProject } from '../../shared/project-format.ts';
import { StoreController } from '../../shared/store.ts';
import { newKey, type OpeningState, type OpeningStore } from '../../launching/launching.ts';
import type { ProjectsState, ProjectsStore } from '../../projects/projects-store.ts';
import type { DetailState, DetailStore } from '../detail-store.ts';
import { PAGE_TABS, TAB_LABELS, searchWithTab, type PageTab } from '../page-tabs.ts';
import { tr } from '../../shared/i18n.ts';

export interface ProjectSideHeadDeps {
  readonly projects: ProjectsStore;
  readonly store: DetailStore;
  readonly openings: OpeningStore;
  readonly launchNew: (p: ProjectView) => void;
  readonly selectTab: (tab: PageTab) => void;
}

export class ProjectSideHead extends WiredElement<ProjectSideHeadDeps> {
  #projects: StoreController<ProjectsState> | null = null;
  #page: StoreController<DetailState> | null = null;
  #openings: StoreController<OpeningState> | null = null;

  protected override wire(deps: ProjectSideHeadDeps): void {
    this.#projects = new StoreController(this, deps.projects);
    this.#page = new StoreController(this, deps.store);
    this.#openings = new StoreController(this, deps.openings);
  }

  #name(state: ProjectsState): TemplateResult {
    const back = html`<a class="pd-back" href="/manage/projects/">${tr('Back to the list', 'Về danh sách')}</a>`;
    if (state.listError && !state.projects)
      return html`<div class="pd-name" role="alert">
        <span class="one-line">${tr('Could not load the project:', 'Không tải được project:')} ${state.listError}</span>${back}
      </div>`;
    if (!state.projects) return html`<div class="pd-name is-ghost" aria-hidden="true"><span class="sk ghost-line"></span></div>`;
    const p = state.projects.find((x) => x.id === this.deps.store.state.projectId);
    if (!p)
      return html`<div class="pd-name" role="alert">
        <span class="one-line">${tr('This project is no longer in the list.', 'Project này không còn trong danh sách.')}</span>${back}
      </div>`;
    const opening = this.#openings?.state.opening.has(newKey(p)) ?? false;
    return html`<div class="pd-name" data-project=${p.id}>
      <h1 class="one-line" title=${p.path}>${p.name}</h1>
      ${p.pinned ? html`<span class="p-pin" title="${tr('Pinned', 'Đã ghim')}">★</span>` : nothing}
      ${
        canProject(p, 'launch')
          ? html`<button
              class="btn pd-new"
              type="button"
              data-cmd="new"
              title="${tr('Open a terminal with a new conversation', 'Mở terminal với một conversation mới')}"
              ?disabled=${opening}
              @click=${() => this.deps.launchNew(p)}
            >
              ${opening ? tr('Opening…', 'Đang mở…') : tr('+ New', '+ Mới')}
            </button>`
          : nothing
      }
    </div>`;
  }

  #tab(tab: PageTab, page: DetailState): TemplateResult {
    const count = tab === 'conversations' ? page.conversations.total : null;
    return html`<a
      href=${searchWithTab(location.search, tab)}
      data-tab-link=${tab}
      aria-current=${page.tab === tab ? 'page' : nothing}
      @click=${(e: MouseEvent) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return; // a new browser tab: let it go
        e.preventDefault();
        this.deps.selectTab(tab);
      }}
      >${TAB_LABELS[tab]}${count !== null ? html` <span class="count">${count}</span>` : nothing}</a
    >`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#projects?.state;
    const page = this.#page?.state;
    if (!state || !page) return nothing;
    return html`<div class="pd-head">
      ${this.#name(state)}
      <nav class="pd-tabs" aria-label="${tr('Parts of the project', 'Phần của project')}">${PAGE_TABS.map((t) => this.#tab(t, page))}</nav>
    </div>`;
  }
}

customElements.define('project-side-head', ProjectSideHead);
