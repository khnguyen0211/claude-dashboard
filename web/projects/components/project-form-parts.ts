// Parts of the project form (project-form-dialog.ts): the folder field (the computer's folder dialog first,
// pasting a path as the fallback), colour swatches, the git-root hint. Templates only; the dialog owns the
// state and passes callbacks.
import { html, nothing, type TemplateResult } from 'lit';
import type { PathInspection, ProjectView } from '../../shared/api-types.ts';
import type { DialogStatus } from '../../shared/dialog-status.ts';
import { splitFolder } from '../../shared/project-format.ts';
import { tr } from '../../shared/i18n.ts';

/** The six colours of src/domain/project/project.ts (the server refuses any other). */
export const PROJECT_COLORS = ['#c96442', '#3d6fd1', '#2f9e6e', '#8f5fd6', '#d6a12f', '#d64f7f'] as const;

const FOLDER_ICON = html`<svg
  viewBox="0 0 24 24"
  width="18"
  height="18"
  fill="none"
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" />
</svg>`;

export interface FolderFieldView {
  /** Prefix of the element ids (default pf, the project form): the field is in two popups of the same page. */
  readonly id?: string;
  readonly path: string;
  /** The folder dialog is open on the computer. */
  readonly browsing: boolean;
  /** The owner chose to paste a path (or the dialog could not be shown). */
  readonly typing: boolean;
  readonly browse: () => void;
  readonly startTyping: () => void;
  readonly input: (value: string) => void;
}

/** Nothing chosen: one big "Choose a folder…"; chosen: the folder (name + where) with "Change"; pasting: a path input. */
export function folderField(v: FolderFieldView): TemplateResult {
  const chosen = v.path.trim();
  const id = v.id ?? 'pf';
  const { name, parent } = splitFolder(chosen);
  const pick = v.typing
    ? html`<input
        id="${id}-path"
        class="mono"
        type="text"
        spellcheck="false"
        autocomplete="off"
        placeholder="C:\\work\\my-project"
        aria-label="${tr('Folder path', 'Đường dẫn thư mục')}"
        .value=${v.path}
        @input=${(e: Event) => v.input((e.target as HTMLInputElement).value)}
      />`
    : chosen
      ? html`<div class="pf-folder">
          <span class="pf-folder-icon">${FOLDER_ICON}</span>
          <span class="pf-folder-text"
            ><b class="one-line">${name}</b><span class="p-path one-line" title=${chosen}><bdi>${parent}</bdi></span></span
          >
          <button class="btn sm pf-browse" type="button" id="${id}-browse" ?disabled=${v.browsing} @click=${v.browse}>
            ${v.browsing ? tr('Opening…', 'Đang mở…') : tr('Change', 'Đổi')}
          </button>
        </div>`
      : html`<button class="pf-pick pf-browse" type="button" id="${id}-browse" ?disabled=${v.browsing} @click=${v.browse}>
          ${FOLDER_ICON}<span
            >${v.browsing ? tr('A window is opening on the computer…', 'Đang mở hộp thoại trên máy tính…') : tr('Choose a folder…', 'Chọn thư mục…')}</span
          >
        </button>`;
  return html`<div class="field">
    <span class="pf-label"
      >${tr('Folder', 'Thư mục')}
      ${v.typing ? nothing : html`<button class="link-btn" type="button" id="${id}-type" @click=${v.startTyping}>${tr('Paste a path', 'Dán đường dẫn')}</button>`}</span
    >
    ${pick}
  </div>`;
}

const swatches = (selected: string, pick: (color: string) => void): TemplateResult =>
  html`<div class="field" role="radiogroup" aria-label="${tr('Colour', 'Màu')}">
    ${tr('Colour', 'Màu')}
    <div class="swatches">
      ${PROJECT_COLORS.map(
        (c) =>
          html`<button
            type="button"
            class="swatch"
            role="radio"
            style="--pc:${c}"
            aria-checked=${String(c === selected)}
            aria-label="${tr('Colour', 'Màu')} ${c}"
            @click=${() => pick(c)}
          ></button>`,
      )}
    </div>
  </div>`;

export const gitHint = (root: string | null | undefined, useRoot: (root: string) => void): TemplateResult | typeof nothing =>
  root
    ? html`<p class="pf-hint">
        ${tr('Inside the repo', 'Nằm trong repo')} <code>${root}</code>
        <button class="link-btn" type="button" @click=${() => useRoot(root)}>${tr('Use the repo root', 'Dùng gốc repo')}</button>
      </p>`
    : nothing;

export interface DetailsView {
  readonly name: string;
  readonly color: string;
  readonly pinned: boolean;
  readonly rename: (name: string) => void;
  readonly recolor: (color: string) => void;
  readonly pin: (pinned: boolean) => void;
}

/** Alias (what the card shows), colour, pin: shown once a folder is chosen (nothing to name before). */
export const detailsFields = (v: DetailsView): TemplateResult =>
  html`<label class="field" for="pf-name"
      >${tr('Name', 'Tên gợi nhớ')}
      <input
        id="pf-name"
        type="text"
        maxlength="60"
        placeholder="${tr('Name shown on the card', 'Tên hiện trên thẻ')}"
        .value=${v.name}
        @input=${(e: Event) => v.rename((e.target as HTMLInputElement).value)}
      />
    </label>
    ${swatches(v.color, v.recolor)}
    <label class="check-row"
      ><input
        type="checkbox"
        id="pf-pinned"
        .checked=${v.pinned}
        @change=${(e: Event) => v.pin((e.target as HTMLInputElement).checked)}
      /><span>${tr('Pin to the top', 'Ghim lên đầu')}</span></label
    >`;

export interface FormActionsView {
  readonly editing: boolean;
  /** "Remove from the list" was clicked once: the next click removes. */
  readonly confirmRemove: boolean;
  readonly busy: boolean;
  readonly canSave: boolean;
  readonly remove: () => void;
  readonly cancel: () => void;
  readonly save: () => void;
}

export const formActions = (v: FormActionsView): TemplateResult =>
  html`<div class="modal-actions">
      ${
        v.editing
          ? html`<button class="btn danger-ghost push-left" type="button" id="pf-remove" @click=${v.remove}>
              ${v.confirmRemove ? tr('Press again to remove', 'Bấm lần nữa để bỏ') : tr('Remove from the list', 'Bỏ khỏi danh sách')}
            </button>`
          : nothing
      }
      <button class="btn" type="button" id="pf-cancel" @click=${v.cancel}>${tr('Cancel', 'Huỷ')}</button>
      <button class="btn primary" type="button" id="pf-save" ?disabled=${!v.canSave} @click=${v.save}>
        ${v.busy ? tr('Saving…', 'Đang lưu…') : v.editing ? tr('Save', 'Lưu') : tr('Add', 'Thêm')}
      </button>
    </div>
    ${v.editing ? html`<p class="pf-note">${tr('Removing only deletes the shortcut. The folder, files and conversations are not touched.', 'Bỏ khỏi danh sách chỉ xoá shortcut. Thư mục, file và conversation không bị đụng.')}</p>` : nothing}`;

/** What the form says when it opens: a project whose folder is gone needs a new one. */
export const openingStatus = (project: Pick<ProjectView, 'state'> | null): DialogStatus => ({
  text:
    project?.state === 'missing'
      ? tr('The folder was moved or deleted: choose the new one.', 'Thư mục đã bị dời hoặc xoá: chọn thư mục mới.')
      : '',
});

/** Status line of a checked folder: usable, or already a project (another one than the one being edited). */
export function inspectionStatus(r: PathInspection, editingId: string | null): DialogStatus {
  if (r.alreadyAdded && r.alreadyAdded.id !== editingId)
    return {
      text: tr(`Already in the list: "${r.alreadyAdded.name}".`, `Đã có trong danh sách: "${r.alreadyAdded.name}".`),
      kind: 'error',
    };
  return { text: tr('✓ The folder can be used', '✓ Thư mục dùng được'), kind: 'ok' };
}
