// <harness-list>: left column of the Harness tab (removed mockup project-detail-v4) — what Claude Code reads in the
// project, read-only: the guides (CLAUDE.md, AGENTS.md…), the .claude folder's parts with their counts (empty ones
// faded), the settings files. A file opens in the file view on the right (the same one as Source); a folder opens
// in place and in the Source tree. Built from data the tree API already returned (harness-rows.ts).
import { html, nothing, type TemplateResult } from 'lit';
import { WiredElement } from '../../../shared/light-element.ts';
import { StoreController } from '../../../shared/store.ts';
import { FILE_ICON, FOLDER_ICON } from '../../components/detail-icons.ts';
import type { DetailData } from '../../detail-data.ts';
import type { DetailState, DetailStore } from '../../detail-store.ts';
import { claudeDir, harnessRows, type HarnessRow } from '../harness-rows.ts';
import { tr } from '../../../shared/i18n.ts';

export interface HarnessListDeps {
  readonly store: DetailStore;
  readonly data: DetailData;
  /** After a file is chosen (phones scroll down to it). */
  readonly fileChosen: () => void;
}

export class HarnessList extends WiredElement<HarnessListDeps> {
  #view: StoreController<DetailState> | null = null;

  protected override wire(deps: HarnessListDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  #open(row: Extract<HarnessRow, { kind: 'item' }>): void {
    if (!row.path) return;
    const { data } = this.deps;
    if (!row.dir) {
      void data.select(row.path);
      this.deps.fileChosen();
    } else if (row.expanded) data.toggle(row.path);
    else data.reveal(row.path);
  }

  #row(row: HarnessRow, selected: string | null): TemplateResult {
    if (row.kind === 'group') return html`<div class="hgroup">${row.label}</div>`;
    if (row.kind === 'note') return html`<div class="conv-note">${row.text}</div>`;
    return html`<button
      class="hitem ${row.path ? '' : 'is-off'}"
      type="button"
      style="--d:${row.depth}"
      data-path=${row.path ?? nothing}
      ?disabled=${!row.path}
      aria-expanded=${row.dir && row.path ? String(row.expanded) : nothing}
      aria-selected=${row.dir ? nothing : String(row.path === selected)}
      @click=${() => this.#open(row)}
    >
      <span class="hi">${row.dir ? FOLDER_ICON : FILE_ICON}</span><span class="nm one-line">${row.name}</span
      ><span class="k">${row.meta}</span>
    </button>`;
  }

  protected override updated(): void {
    // The .claude folder's own listing names the settings files: load it once the root says it exists
    const state = this.#view?.state;
    const dir = state ? claudeDir(state.dirs) : null;
    if (state?.claude?.folder && dir && !state.dirs.has(dir)) void this.deps.data.loadDir(dir);
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const root = state.dirs.get('');
    const body =
      !root || root.status === 'loading'
        ? html`${[60, 45, 52, 38].map((w) => html`<span class="sk ghost-line tree-ghost" style="width:${w}%"></span>`)}`
        : root.status === 'error'
          ? html`<div class="conv-note is-error" role="alert">${root.message}</div>`
          : harnessRows(state.claude, state.dirs, state.expanded).map((r) => this.#row(r, state.file?.path ?? null));
    return html`<div
      class="hlist thin-scroll"
      aria-label="${tr('What Claude Code reads in this project', 'Claude Code đọc gì trong project')}"
    >
      ${body}
    </div>`;
  }
}

customElements.define('harness-list', HarnessList);
