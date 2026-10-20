// <project-form-dialog>: add a project, or edit one (rename, folder, colour, pin, remove from the list).
// The folder is checked while typing (POST /api/projects/inspect): usable, git root above it, already added.
// The name follows the folder until the owner types one. Removing asks twice inside the popup (no confirm()).
import { html, nothing, type TemplateResult } from 'lit';
import type { ApiClient } from '../../shared/api-client.ts';
import type { PathInspection, ProjectView } from '../../shared/api-types.ts';
import { dialogStatus, type DialogStatus } from '../../shared/dialog-status.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import { errorMessage, type Toast } from '../../shared/toast.ts';
import type { ProjectsState, ProjectsStore } from '../projects-store.ts';
import { PROJECT_COLORS, folderSuggestions, gitHint, inspectionStatus, swatches } from './project-form-parts.ts';

const CHECK_DELAY_MS = 350;

export interface ProjectFormDeps {
  readonly api: ApiClient;
  readonly store: ProjectsStore;
  readonly toast: Toast;
  readonly onDone: () => void;
}

export class ProjectFormDialog extends WiredElement<ProjectFormDeps> {
  #view: StoreController<ProjectsState> | null = null;
  #editing: ProjectView | null = null;
  #path = '';
  #name = '';
  #nameTyped = false;
  #color: string = PROJECT_COLORS[0];
  #pinned = false;
  #inspection: PathInspection | null = null;
  #status: DialogStatus = { text: '' };
  #busy = false;
  #confirmRemove = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  protected override wire(deps: ProjectFormDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  isOpen(): boolean {
    return Boolean(this.querySelector('dialog')?.open);
  }

  /** Add (optionally with a folder already chosen) or edit `project`. */
  async open(project: ProjectView | null = null, path = ''): Promise<void> {
    const count = this.deps.store.state.projects?.length ?? 0;
    this.#editing = project;
    this.#path = project?.path ?? path;
    this.#name = project?.name ?? '';
    this.#nameTyped = Boolean(project);
    this.#color = project?.color ?? PROJECT_COLORS[count % PROJECT_COLORS.length] ?? PROJECT_COLORS[0];
    this.#pinned = project?.pinned ?? false;
    this.#inspection = null;
    this.#confirmRemove = false;
    this.#status = { text: project?.state === 'missing' ? 'Thư mục đã bị dời hoặc xoá: chọn đường dẫn mới.' : '' };
    this.requestUpdate();
    await this.updateComplete;
    this.querySelector('dialog')?.showModal();
    this.querySelector<HTMLInputElement>('#pf-path')?.focus();
    if (this.#path && !project) void this.#inspect();
  }

  #close(): void {
    clearTimeout(this.#timer);
    this.querySelector('dialog')?.close();
  }

  #onPath(value: string): void {
    this.#path = value;
    this.#inspection = null;
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => void this.#inspect(), CHECK_DELAY_MS);
    this.requestUpdate();
  }

  async #inspect(): Promise<void> {
    const path = this.#path.trim();
    if (!path) {
      this.#status = { text: '' };
      return this.requestUpdate();
    }
    try {
      const r = await this.deps.api.inspectProjectPath(path);
      if (path !== this.#path.trim()) return; // typed on meanwhile
      this.#inspection = r;
      if (!this.#nameTyped) this.#name = r.suggestedName;
      this.#status = inspectionStatus(r, this.#editing?.id ?? null);
    } catch (err) {
      this.#status = { text: errorMessage(err), kind: 'error' };
    }
    this.requestUpdate();
  }

  async #save(): Promise<void> {
    this.#busy = true;
    this.requestUpdate();
    const input = { path: this.#path.trim(), name: this.#name.trim(), color: this.#color, pinned: this.#pinned };
    try {
      const p = this.#editing ? await this.deps.api.updateProject(this.#editing.id, input) : await this.deps.api.addProject(input);
      this.deps.toast(this.#editing ? `Đã lưu ${p.name}` : `Đã thêm ${p.name}`);
      this.#close();
      this.deps.onDone();
    } catch (err) {
      this.#status = { text: errorMessage(err), kind: 'error' };
    } finally {
      this.#busy = false;
      this.requestUpdate();
    }
  }

  async #remove(): Promise<void> {
    const p = this.#editing;
    if (!p) return;
    if (!this.#confirmRemove) {
      this.#confirmRemove = true;
      return this.requestUpdate();
    }
    try {
      await this.deps.api.removeProject(p.id);
      this.deps.toast(`Đã bỏ ${p.name} khỏi danh sách`);
      this.#close();
      this.deps.onDone();
    } catch (err) {
      this.#status = { text: errorMessage(err), kind: 'error' };
      this.requestUpdate();
    }
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const editing = this.#editing;
    const taken = this.#status.kind === 'error';
    const canSave = !this.#busy && Boolean(this.#path.trim()) && Boolean(this.#name.trim()) && !taken;
    return html`<dialog class="modal" id="project-form" aria-labelledby="pf-title" @close=${() => clearTimeout(this.#timer)}>
      <h2 id="pf-title">${editing ? 'Sửa project' : 'Thêm project'}</h2>
      <label class="field" for="pf-path"
        >Thư mục
        <input
          id="pf-path"
          class="mono"
          type="text"
          spellcheck="false"
          autocomplete="off"
          placeholder="C:\\work\\my-project"
          .value=${this.#path}
          @input=${(e: Event) => this.#onPath((e.target as HTMLInputElement).value)}
          @keydown=${(e: KeyboardEvent) => e.key === 'Enter' && void this.#inspect()}
        />
      </label>
      ${dialogStatus('pf-status', this.#status)} ${gitHint(this.#inspection?.gitRoot, (root) => this.#onPath(root))}
      <label class="field" for="pf-name"
        >Tên
        <input
          id="pf-name"
          type="text"
          maxlength="60"
          .value=${this.#name}
          @input=${(e: Event) => {
            this.#name = (e.target as HTMLInputElement).value;
            this.#nameTyped = true;
            this.requestUpdate();
          }}
        />
      </label>
      ${swatches(this.#color, (c) => {
        this.#color = c;
        this.requestUpdate();
      })}
      <label class="check-row"
        ><input
          type="checkbox"
          id="pf-pinned"
          .checked=${this.#pinned}
          @change=${(e: Event) => (this.#pinned = (e.target as HTMLInputElement).checked)}
        /><span>Ghim lên đầu</span></label
      >
      ${editing || this.#path.trim() ? nothing : folderSuggestions(state.suggestions, (path) => this.#onPath(path))}
      <div class="modal-actions">
        ${
          editing
            ? html`<button class="btn danger-ghost push-left" type="button" id="pf-remove" @click=${() => void this.#remove()}>
                ${this.#confirmRemove ? 'Bấm lần nữa để bỏ' : 'Bỏ khỏi danh sách'}
              </button>`
            : nothing
        }
        <button class="btn" type="button" id="pf-cancel" @click=${() => this.#close()}>Huỷ</button>
        <button class="btn primary" type="button" id="pf-save" ?disabled=${!canSave} @click=${() => void this.#save()}>
          ${this.#busy ? 'Đang lưu…' : editing ? 'Lưu' : 'Thêm'}
        </button>
      </div>
      ${editing ? html`<p class="pf-note">Bỏ khỏi danh sách chỉ xoá shortcut. Thư mục, file và conversation không bị đụng.</p>` : nothing}
    </dialog>`;
  }
}

customElements.define('project-form-dialog', ProjectFormDialog);
