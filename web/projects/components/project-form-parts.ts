// Parts of the project form (project-form-dialog.ts): colour swatches, the git-root hint, the folders
// Claude Code has opened. Templates only; the dialog owns the state and passes callbacks.
import { html, nothing, type TemplateResult } from 'lit';
import type { FolderSuggestion, PathInspection } from '../../shared/api-types.ts';
import type { DialogStatus } from '../../shared/dialog-status.ts';

/** The six colours of src/domain/project/project.ts (the server refuses any other). */
export const PROJECT_COLORS = ['#c96442', '#3d6fd1', '#2f9e6e', '#8f5fd6', '#d6a12f', '#d64f7f'] as const;
const MAX_SUGGESTIONS = 5;

export const swatches = (selected: string, pick: (color: string) => void): TemplateResult =>
  html`<div class="field" role="radiogroup" aria-label="Màu">
    Màu
    <div class="swatches">
      ${PROJECT_COLORS.map(
        (c) =>
          html`<button
            type="button"
            class="swatch"
            role="radio"
            style="--pc:${c}"
            aria-checked=${String(c === selected)}
            aria-label="Màu ${c}"
            @click=${() => pick(c)}
          ></button>`,
      )}
    </div>
  </div>`;

export const gitHint = (root: string | null | undefined, useRoot: (root: string) => void): TemplateResult | typeof nothing =>
  root
    ? html`<p class="pf-hint">
        Nằm trong repo <code>${root}</code>
        <button class="link-btn" type="button" @click=${() => useRoot(root)}>Dùng gốc repo</button>
      </p>`
    : nothing;

export function folderSuggestions(list: readonly FolderSuggestion[], choose: (path: string) => void): TemplateResult | typeof nothing {
  const shown = list.slice(0, MAX_SUGGESTIONS);
  if (!shown.length) return nothing;
  return html`<div class="p-suggest">
    <div class="p-suggest-title">Claude Code từng mở</div>
    ${shown.map(
      (s) =>
        html`<button class="p-suggest-row as-button" type="button" @click=${() => choose(s.path)}>
          <span class="p-path one-line" title=${s.path}><bdi>${s.path}</bdi></span
          ><span class="muted">Chọn</span>
        </button>`,
    )}
  </div>`;
}

/** Status line of a checked folder: usable, or already a project (another one than the one being edited). */
export function inspectionStatus(r: PathInspection, editingId: string | null): DialogStatus {
  if (r.alreadyAdded && r.alreadyAdded.id !== editingId) return { text: `Đã có trong danh sách: "${r.alreadyAdded.name}".`, kind: 'error' };
  return { text: '✓ Thư mục dùng được', kind: 'ok' };
}
