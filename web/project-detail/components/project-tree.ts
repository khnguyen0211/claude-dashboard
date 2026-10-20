// <project-tree>: left panel of the "Cấu trúc" tab — chips for what Claude Code reads (CLAUDE.md, AGENTS.md,
// .claude/), then the folder tree, one level loaded per click. Folders first; entries the server hides (secrets,
// noise, git-ignored) never reach the page. Loading: faded rows, never fake names.
import { html, nothing, type TemplateResult } from 'lit';
import type { ClaudeSetup } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import type { DetailData } from '../detail-data.ts';
import type { DetailState, DetailStore } from '../detail-store.ts';
import { formatSize, treeRows, type TreeRow } from '../tree-rows.ts';
import { FILE_ICON, FOLDER_ICON } from './detail-icons.ts';

export interface ProjectTreeDeps {
  readonly store: DetailStore;
  readonly data: DetailData;
  /** After a file is chosen (phones scroll down to it). */
  readonly fileChosen: () => void;
}

const AI_LABEL = { claude: 'Claude', agents: 'Agent' } as const;

function claudeChips(setup: ClaudeSetup | null, open: (file: string) => void, reveal: () => void): TemplateResult | typeof nothing {
  if (!setup || (!setup.files.length && !setup.folder)) return nothing;
  const f = setup.folder;
  const parts = f
    ? (
        [
          [f.rules, 'rules'],
          [f.skills, 'skills'],
          [f.agents, 'agents'],
          [f.commands, 'commands'],
          [f.settings, 'settings'],
        ] as const
      ).filter(([n]) => n > 0)
    : [];
  return html`<div class="cc" aria-label="Những gì Claude Code đọc trong project">
    ${setup.files.map((name) => html`<button class="cc-chip" type="button" @click=${() => open(name)}>★ <b>${name}</b></button>`)}
    ${
      f
        ? html`<button class="cc-chip" type="button" @click=${reveal}>
            .claude${parts.map(([n, label]) => html` · <b>${n}</b> ${label}`)}
          </button>`
        : nothing
    }
  </div>`;
}

export class ProjectTree extends WiredElement<ProjectTreeDeps> {
  #view: StoreController<DetailState> | null = null;

  protected override wire(deps: ProjectTreeDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  #row(r: TreeRow, selected: string | null): TemplateResult {
    if (r.kind === 'note') return html`<div class="tree-note ${r.error ? 'is-error' : ''}" style="--d:${r.depth}">${r.text}</div>`;
    const { entry: e, path } = r;
    const dir = e.kind === 'dir';
    const meta = dir ? (r.loading ? 'đang tải…' : r.count !== null ? `${r.count} mục` : '') : formatSize(e.size ?? 0);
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

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const root = state.dirs.get('');
    const rows = treeRows(state.dirs, state.expanded);
    const body =
      !root || root.status === 'loading'
        ? html`${[70, 55, 62, 48, 66, 40].map((w) => html`<span class="sk ghost-line tree-ghost" style="width:${w}%"></span>`)}`
        : rows.map((r) => this.#row(r, state.file?.path ?? null));
    return html`<section class="pd-tree glass">
      ${claudeChips(
        state.claude,
        (name) => (void this.deps.data.select(name), this.deps.fileChosen()),
        () => this.deps.data.reveal(state.claude?.folder?.rules ? '.claude/rules' : '.claude'), // the rules, as in the mockup
      )}
      <div class="pd-tools">
        <span class="pd-label">Cấu trúc</span>
        <button
          class="btn ghost sm icon"
          type="button"
          id="collapse-all"
          title="Thu gọn tất cả"
          aria-label="Thu gọn tất cả"
          @click=${() => this.deps.data.collapseAll()}
        >
          ⇤
        </button>
      </div>
      <div class="tree" role="tree" aria-label="Cấu trúc thư mục" aria-busy=${String(!root || root.status === 'loading')}>${body}</div>
    </section>`;
  }
}

customElements.define('project-tree', ProjectTree);
