// <project-form-dialog>: add / edit a project. The folder is CHOSEN (computer's folder dialog, or a folder Claude Code
// opened; pasting is the fallback), then checked (/inspect); the owner only types the alias. Remove asks twice.
import { html, nothing, type TemplateResult } from 'lit';
import type { ApiClient } from '../../shared/api-client.ts';
import type { PathInspection, ProjectView } from '../../shared/api-types.ts';
import { dialogStatus, type DialogStatus } from '../../shared/dialog-status.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { splitFolder } from '../../shared/project-format.ts';
import { StoreController } from '../../shared/store.ts';
import { errorMessage, type Toast } from '../../shared/toast.ts';
import type { ProjectsState, ProjectsStore } from '../projects-store.ts';
import { folderSuggestionList } from './folder-suggestion-list.ts';
import { PROJECT_COLORS, detailsFields, folderField, formActions, gitHint, inspectionStatus } from './project-form-parts.ts';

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
  #browsing = false;
  #typing = false;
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
    this.#typing = !project && matchMedia('(max-width: 760px)').matches; // phone: the dialog would open on the computer
    this.#confirmRemove = false;
    this.#status = { text: project?.state === 'missing' ? 'Thư mục đã bị dời hoặc xoá: chọn thư mục mới.' : '' };
    this.requestUpdate();
    await this.updateComplete;
    this.querySelector('dialog')?.showModal();
    this.querySelector<HTMLElement>(project ? '#pf-name' : '#pf-browse')?.focus();
    if (this.#path && !project) void this.#inspect();
  }

  #close(): void {
    clearTimeout(this.#timer);
    this.querySelector('dialog')?.close();
  }

  /** A folder chosen (dialog, suggestion, git root): checked at once. */
  #choose(path: string): void {
    this.#path = path;
    this.#typing = false;
    this.#inspection = null;
    void this.#inspect();
  }

  #onTyped(value: string): void {
    this.#path = value;
    this.#inspection = null;
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => void this.#inspect(), 350); // once typing pauses
    this.requestUpdate();
  }

  /** The computer's folder dialog; it starts at the current folder, else next to the latest one Claude Code opened. */
  async #browse(): Promise<void> {
    const start = this.#path.trim() || splitFolder(this.#view?.state.suggestions[0]?.path ?? '').parent;
    this.#browsing = true;
    this.requestUpdate();
    try {
      const { path } = await this.deps.api.pickProjectFolder(start || undefined);
      if (path) this.#choose(path);
    } catch (err) {
      this.#status = { text: errorMessage(err), kind: 'error' };
      this.#typing = true;
    } finally {
      this.#browsing = false;
      this.requestUpdate();
    }
  }

  async #inspect(): Promise<void> {
    const path = this.#path.trim();
    if (!path) {
      this.#status = { text: '' };
      return this.requestUpdate();
    }
    try {
      const r = await this.deps.api.inspectProjectPath(path);
      if (path !== this.#path.trim()) return; // changed meanwhile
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
    const chosen = Boolean(this.#path.trim());
    const canSave = !this.#busy && chosen && Boolean(this.#name.trim()) && this.#status.kind !== 'error';
    return html`<dialog class="modal" id="project-form" aria-labelledby="pf-title" @close=${() => clearTimeout(this.#timer)}>
      <h2 id="pf-title">${editing ? 'Sửa project' : 'Thêm project'}</h2>
      ${folderField({
        path: this.#path,
        browsing: this.#browsing,
        typing: this.#typing,
        browse: () => void this.#browse(),
        startTyping: () => ((this.#typing = true), this.requestUpdate()),
        input: (value) => this.#onTyped(value),
      })}
      ${dialogStatus('pf-status', this.#status)} ${gitHint(this.#inspection?.gitRoot, (root) => this.#choose(root))}
      ${
        chosen || editing
          ? detailsFields({
              name: this.#name,
              color: this.#color,
              pinned: this.#pinned,
              rename: (name) => ((this.#name = name), (this.#nameTyped = true), this.requestUpdate()),
              recolor: (color) => ((this.#color = color), this.requestUpdate()),
              pin: (pinned) => (this.#pinned = pinned),
            })
          : folderSuggestionList(state.suggestions, { action: 'Chọn', choose: (p) => this.#choose(p) })
      }
      ${formActions({
        editing: Boolean(editing),
        confirmRemove: this.#confirmRemove,
        busy: this.#busy,
        canSave,
        remove: () => void this.#remove(),
        cancel: () => this.#close(),
        save: () => void this.#save(),
      })}
    </dialog>`;
  }
}

customElements.define('project-form-dialog', ProjectFormDialog);
