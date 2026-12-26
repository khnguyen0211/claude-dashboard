// <project-tree>: left column of the Source tab (removed mockup project-detail-v3, v4) — one tool line naming the
// project's folder (the tree's root; full path in its title) with "open in Explorer" (computer only) and "collapse
// all", then the folder tree, one level loaded per click. Folders first; what Claude Code reads is tagged in the
// tree itself. Entries the server hides (secrets, noise, git-ignored) never reach the page. Loading: faded rows.
import { html, nothing, type TemplateResult } from 'lit';
import { WiredElement } from '../../shared/light-element.ts';
import { canProject, splitFolder } from '../../shared/project-format.ts';
import { StoreController } from '../../shared/store.ts';
import type { ProjectsState, ProjectsStore } from '../../projects/projects-store.ts';
import type { DetailData } from '../detail-data.ts';
import type { DetailState, DetailStore } from '../detail-store.ts';
import { formatSize, treeRows, type TreeRow } from '../tree-rows.ts';
import { COLLAPSE_ICON, FILE_ICON, FOLDER_ICON, OPEN_OUTSIDE_ICON } from './detail-icons.ts';
import { tr } from '../../shared/i18n.ts';

export interface ProjectTreeDeps {
  readonly store: DetailStore;
  readonly data: DetailData;
  /** The Projects page's store: the project's folder for the tool line. */
  readonly projects: ProjectsStore;
  readonly openFolder: () => void;
  /** After a file is chosen (phones scroll down to it). */
  readonly fileChosen: () => void;
}

const AI_LABEL = { claude: 'Claude', agents: 'Agent' } as const;

export class ProjectTree extends WiredElement<ProjectTreeDeps> {
  #view: StoreController<DetailState> | null = null;
  #projects: StoreController<ProjectsState> | null = null;

  protected override wire(deps: ProjectTreeDeps): void {
    this.#view = new StoreController(this, deps.store);
    this.#projects = new StoreController(this, deps.projects);
  }

  #row(r: TreeRow, selected: string | null): TemplateResult {
    if (r.kind === 'note') return html`<div class="tree-note ${r.error ? 'is-error' : ''}" style="--d:${r.depth}">${r.text}</div>`;
    const { entry: e, path } = r;
    const dir = e.kind === 'dir';
    const meta = dir
      ? r.loading
        ? tr('loading…', 'đang tải…')
        : r.count !== null
          ? tr(`${r.count} items`, `${r.count} mục`)
          : ''
      : formatSize(e.size ?? 0);
    return html`<button
      class="node ${dir ? 'is-dir' : 'is-file'} ${e.ai ? 'is-ai' : ''}"
      type="button"
      role="treeitem"
      style="--d:${r.depth}"
      data-path=${path}
      title=${path}
      aria-expanded=${dir ? String(r.expanded) : nothing}
      aria-selected=${dir ? nothing : String(path === selected)}
      @click=${() => (dir ? this.deps.data.toggle(path) : (void this.deps.data.select(path), this.deps.fileChosen()))}
    >
      <span class="chev" aria-hidden="true">${dir ? '▶' : ''}</span><span class="ic">${dir ? FOLDER_ICON : FILE_ICON}</span
      ><span class="nm">${e.name}${dir ? '/' : ''}</span>${e.ai ? html`<span class="ai-tag">${AI_LABEL[e.ai]}</span>` : nothing}<span
        class="meta"
        >${meta}</span
      >
    </button>`;
  }

  /** The tree's root: the project's folder (once the list is known), then its two tools. */
  #tools(): TemplateResult {
    const p = this.#projects?.state.projects?.find((x) => x.id === this.deps.store.state.projectId);
    return html`<div class="pd-tools">
      <span class="pd-root" title=${p?.path ?? ''}
        >${p ? html`${FOLDER_ICON}<span class="one-line">${splitFolder(p.path).name}</span>` : nothing}</span
      >
      ${
        p && canProject(p, 'browseFiles')
          ? html`<button
              class="btn ghost icon pd-tool on-pc"
              type="button"
              data-cmd="explorer"
              title="${tr('Open the folder in Explorer', 'Mở thư mục trong Explorer')}"
              aria-label="${tr('Open the folder in Explorer', 'Mở thư mục trong Explorer')}"
              @click=${() => this.deps.openFolder()}
            >
              ${OPEN_OUTSIDE_ICON}
            </button>`
          : nothing
      }
      <button
        class="btn ghost icon pd-tool"
        type="button"
        id="collapse-all"
        title="${tr('Fold everything', 'Thu gọn tất cả')}"
        aria-label="${tr('Fold everything', 'Thu gọn tất cả')}"
        @click=${() => this.deps.data.collapseAll()}
      >
        ${COLLAPSE_ICON}
      </button>
    </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const root = state.dirs.get('');
    const rows = treeRows(state.dirs, state.expanded);
    const body =
      !root || root.status === 'loading'
        ? html`${[70, 55, 62, 48, 66, 40].map((w) => html`<span class="sk ghost-line tree-ghost" style="width:${w}%"></span>`)}`
        : rows.map((r) => this.#row(r, state.file?.path ?? null));
    return html`<section class="pd-tree">
      ${this.#tools()}
      <div
        class="tree thin-scroll"
        role="tree"
        aria-label="${tr('Folder tree', 'Cấu trúc thư mục')}"
        aria-busy=${String(!root || root.status === 'loading')}
      >
        ${body}
      </div>
    </section>`;
  }
}

customElements.define('project-tree', ProjectTree);
