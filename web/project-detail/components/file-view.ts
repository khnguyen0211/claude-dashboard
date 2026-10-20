// <file-view>: right panel of the "Cấu trúc" tab — one file, read-only: breadcrumb, size, last change, open in
// VS Code / Explorer (computer only), copy the full path; the text with line numbers. A file over 200 KB or not
// text is named, not shown (VS Code opens it). Nothing chosen: a one-line hint.
import { html, nothing, type TemplateResult } from 'lit';
import type { OpenApp, ProjectFileView } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { lastUsedLabel } from '../../shared/project-format.ts';
import { StoreController } from '../../shared/store.ts';
import type { DetailState, DetailStore } from '../detail-store.ts';
import { crumbs, formatSize } from '../tree-rows.ts';
import { COPY_ICON, FOLDER_ICON } from './detail-icons.ts';

export interface FileViewDeps {
  readonly store: DetailStore;
  readonly open: (path: string, app: OpenApp) => void;
  readonly copyPath: (path: string) => void;
}

function body(v: ProjectFileView, vscode: () => void): TemplateResult {
  const c = v.content;
  if (c.kind === 'text')
    return html`<pre class="code thin-scroll" tabindex="0">${c.text.split('\n').map((line) => html`<span>${line || ' '}</span>`)}</pre>`;
  const [icon, title, hint] =
    c.kind === 'too-large'
      ? ['📄', `File lớn (${formatSize(v.size ?? 0)})`, 'Chỉ xem trực tiếp file dưới 200 KB.']
      : ['🧩', 'Không phải file chữ', 'Ảnh, file nén, file chạy… không xem được ở đây.'];
  return html`<div class="fstate">
    <span class="big" aria-hidden="true">${icon}</span><b>${title}</b><span>${hint}</span>
    <button class="btn sm on-pc" type="button" @click=${vscode}>Mở trong VS Code</button>
  </div>`;
}

export class FileView extends WiredElement<FileViewDeps> {
  #view: StoreController<DetailState> | null = null;

  protected override wire(deps: FileViewDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  #head(path: string, meta: string): TemplateResult {
    const parts = crumbs(path);
    return html`<div class="fhead">
      <div class="crumbs" title=${path}>
        ${parts.map((p, i) => (i === parts.length - 1 ? html`<b>${p}</b>` : html`<span>${p}</span><span aria-hidden="true">›</span>`))}
      </div>
      <span class="fmeta">${meta}</span>
      <div class="pd-actions">
        <button
          class="btn sm on-pc"
          type="button"
          data-cmd="vscode"
          title="Mở file trong VS Code"
          @click=${() => this.deps.open(path, 'vscode')}
        >
          VS Code
        </button>
        <button
          class="btn ghost sm icon on-pc"
          type="button"
          data-cmd="reveal"
          title="Hiện trong Explorer"
          aria-label="Hiện trong Explorer"
          @click=${() => this.deps.open(path, 'explorer')}
        >
          ${FOLDER_ICON}
        </button>
        <button
          class="btn ghost sm icon"
          type="button"
          data-cmd="copy"
          title="Copy đường dẫn"
          aria-label="Copy đường dẫn"
          @click=${() => this.deps.copyPath(path)}
        >
          ${COPY_ICON}
        </button>
      </div>
    </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const f = state.file;
    let content: TemplateResult;
    if (!f) content = html`<div class="fstate"><span>Chọn một file trong cây để xem nội dung.</span></div>`;
    else if (f.status === 'loading') {
      content = html`${this.#head(f.path, '')}
        <div class="code is-ghost" aria-busy="true">
          ${[80, 64, 72, 40, 58].map((w) => html`<span class="sk ghost-line" style="width:${w}%"></span>`)}
        </div>`;
    } else if (f.status === 'error')
      content = html`${this.#head(f.path, '')}
        <div class="fstate" role="alert"><span>${f.message}</span></div>`;
    else {
      const v = f.view;
      content = html`${this.#head(f.path, `${formatSize(v.size ?? 0)} · sửa ${lastUsedLabel(v.modifiedAt) ?? ''}`)}${body(v, () => this.deps.open(f.path, 'vscode'))}`;
    }
    return html`<section class="pd-file glass" id="file-view" aria-label="Nội dung file">${content}</section>`;
  }
}

customElements.define('file-view', FileView);
