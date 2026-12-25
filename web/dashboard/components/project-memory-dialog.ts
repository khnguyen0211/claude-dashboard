// <project-memory-dialog>: turn project-shared memory on or off for one project.
// Step 1: choose a folder -> server preview (project root, memory per account, trust).
// Step 2: confirm with Windows Hello -> server applies (purpose "memory-<action>:<projectId>").
import { html, nothing, type TemplateResult } from 'lit';
import type { ApiClient } from '../../shared/api-client.ts';
import type { ProjectMemoryStatus } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { confirmWithPasskey, passkeyErrorMessage, WAITING_FOR_HELLO } from '../../shared/passkey-step-up.ts';
import { StoreController } from '../../shared/store.ts';
import { errorMessage, type Toast } from '../../shared/toast.ts';
import type { DashboardState, DashboardStore } from '../dashboard-store.ts';
import { dialogStatus, type DialogStatus } from '../../shared/dialog-status.ts';
import { trustChips } from './project-memory-section.ts';
import { tr } from '../../shared/i18n.ts';

export interface ProjectMemoryDialogDeps {
  readonly api: ApiClient;
  readonly store: DashboardStore;
  readonly toast: Toast;
  readonly onDone: () => void;
}

type Mode = 'enable' | 'disable';

function preview(s: ProjectMemoryStatus, mode: Mode): TemplateResult {
  const notes =
    mode === 'enable'
      ? [
          html`${tr('Writes', 'Ghi')} <code>autoMemoryDirectory</code> ${tr('into', 'vào')}
            <code>${s.settingsFile}</code> ${tr('(the other settings stay as they are).', '(giữ nguyên các setting khác).')}`,
          s.isGitRepo
            ? html`${tr('Adds', 'Thêm')} <code>.claude/memory/</code> ${tr('into', 'vào')}
                <code>.git/info/exclude</code> ${tr('(.gitignore is not changed).', '(không sửa .gitignore).')}`
            : null,
          html`${tr("Each account's own old memory stays as a backup.", 'Memory riêng cũ của từng account được giữ nguyên làm bản dự phòng.')}`,
        ]
      : [
          html`${tr('Only removes', 'Chỉ xoá')}
            <code>autoMemoryDirectory</code>
            ${tr('from the settings. The memory files in the project folder stay.', 'khỏi settings. Các file memory trong thư mục dự án vẫn giữ nguyên.')}`,
          html`${tr('From the next start, each account uses its own memory again.', 'Từ lần mở sau, mỗi account quay lại dùng memory riêng.')}`,
        ];
  return html`<dl class="profile">
      <dt>${tr('Project', 'Dự án')}</dt>
      <dd>${s.root}${s.isGitRepo ? ' (git repo)' : ''}</dd>
      <dt>${tr('Shared memory', 'Memory chung')}</dt>
      <dd>${s.sharedMemoryDir} · ${s.sharedMemoryFiles} file</dd>
      ${s.accounts.map(
        (a) =>
          html`<dt>${a.email || a.id}</dt>
            <dd>
              ${
                mode === 'enable' && a.privateMemoryFiles
                  ? tr(
                      `${a.privateMemoryFiles} own memory files → will be merged into the shared memory`,
                      `${a.privateMemoryFiles} memory riêng → sẽ gộp vào memory chung`,
                    )
                  : tr(`${a.privateMemoryFiles} own memory files`, `${a.privateMemoryFiles} memory riêng`)
              }
            </dd>`,
      )}
    </dl>
    <div class="chips">${trustChips(s.accounts)}</div>
    ${
      s.otherDirConfigured
        ? html`<p class="sa-warning">
            ${tr('The project already points its memory to another folder:', 'Dự án đang trỏ memory tới thư mục khác:')}
            ${s.otherDirConfigured} ${tr('(will be replaced).', '— sẽ bị thay.')}
          </p>`
        : nothing
    }
    <ul class="pm-notes">
      ${notes.filter(Boolean).map((n) => html`<li>${n}</li>`)}
    </ul>`;
}

export class ProjectMemoryDialog extends WiredElement<ProjectMemoryDialogDeps> {
  #view: StoreController<DashboardState> | null = null;
  #mode: Mode = 'enable';
  #preview: ProjectMemoryStatus | null = null;
  #status: DialogStatus = { text: '' };
  #busy = false;

  protected override wire(deps: ProjectMemoryDialogDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  isOpen(): boolean {
    return Boolean(this.querySelector('dialog')?.open);
  }

  async open(mode: Mode, root = ''): Promise<void> {
    this.#mode = mode;
    this.#preview = null;
    this.#status = {
      text: mode === 'enable' ? tr('Choose the project folder, then press Check.', 'Chọn thư mục dự án rồi bấm Kiểm tra.') : '',
    };
    this.requestUpdate();
    await this.updateComplete;
    this.#pathInput().value = root;
    this.querySelector('dialog')?.showModal();
    if (mode === 'enable') this.#pathInput().focus();
    else await this.#check();
  }

  #pathInput(): HTMLInputElement {
    return this.querySelector<HTMLInputElement>('#pm-path')!;
  }

  async #check(): Promise<void> {
    this.#preview = null;
    this.requestUpdate();
    try {
      const s = await this.deps.api.memoryShareStatus(this.#pathInput().value.trim());
      this.#preview = s;
      const already = this.#mode === 'enable' && s.enabled;
      this.#status = {
        text: already
          ? tr('This project already shares its memory.', 'Dự án này đã bật memory dùng chung.')
          : tr('Check the details, then verify with Windows Hello (PIN).', 'Kiểm tra thông tin rồi xác thực Windows Hello (PIN).'),
      };
    } catch (err) {
      this.#status = { text: errorMessage(err), kind: 'error' };
    }
    this.requestUpdate();
  }

  async #confirm(): Promise<void> {
    const p = this.#preview;
    if (!p) return;
    const mode = this.#mode;
    this.#busy = true;
    this.#status = { text: WAITING_FOR_HELLO };
    this.requestUpdate();
    try {
      const assertion = await confirmWithPasskey(this.deps.api, `memory-${mode}`, p.id);
      if (mode === 'enable') {
        const r = await this.deps.api.enableProjectMemory(p.root, assertion);
        const kept = r.merge.keptBoth.length
          ? tr(`, ${r.merge.keptBoth.length} files with the same name to look at`, `, ${r.merge.keptBoth.length} bản trùng tên cần xem lại`)
          : '';
        this.deps.toast(
          tr(`On · merged ${r.merge.copied.length} memory files${kept}`, `Đã bật · gộp ${r.merge.copied.length} memory${kept}`),
        );
      } else {
        await this.deps.api.disableProjectMemory(p.root, assertion);
        this.deps.toast(tr('Shared memory is off for the project', 'Đã tắt memory dùng chung cho dự án'));
      }
      this.querySelector('dialog')?.close();
      this.deps.onDone();
    } catch (err) {
      this.#status = { text: passkeyErrorMessage(err), kind: 'error' };
    } finally {
      this.#busy = false;
      this.requestUpdate();
    }
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const enable = this.#mode === 'enable';
    const p = this.#preview;
    const canConfirm = Boolean(p) && !this.#busy && !(enable && p?.enabled);
    return html`<dialog id="pm-dialog" class="modal" aria-labelledby="pm-title">
      <h2 id="pm-title">
        ${enable ? tr('Share memory for a project', 'Bật memory dùng chung cho dự án') : tr('Stop sharing memory', 'Tắt memory dùng chung')}
      </h2>
      <div class="field" id="pm-path-row" ?hidden=${!enable}>
        <label for="pm-path">${tr('Project folder', 'Thư mục dự án')}</label>
        <div class="login-form">
          <input
            id="pm-path"
            type="text"
            list="pm-suggestions"
            placeholder="C:\\Users\\...\\my-project"
            spellcheck="false"
            autocomplete="off"
            @keydown=${(e: KeyboardEvent) => e.key === 'Enter' && void this.#check()}
          />
          <button class="btn" type="button" id="pm-check" @click=${() => void this.#check()}>${tr('Check', 'Kiểm tra')}</button>
        </div>
        <datalist id="pm-suggestions">${(state.projects?.suggestions ?? []).map((r) => html`<option value=${r}></option>`)}</datalist>
      </div>
      <div class="sa-info" id="pm-preview">${p ? preview(p, this.#mode) : nothing}</div>
      ${dialogStatus('pm-status', this.#status)}
      <div class="modal-actions">
        <button class="btn" type="button" id="pm-cancel" @click=${() => this.querySelector('dialog')?.close()}>
          ${tr('Cancel', 'Hủy')}
        </button>
        <button class="btn primary" type="button" id="pm-confirm" ?disabled=${!canConfirm} @click=${() => void this.#confirm()}>
          ${enable ? tr('Verify passkey & turn on', 'Xác thực passkey & Bật') : tr('Verify passkey & turn off', 'Xác thực passkey & Tắt')}
        </button>
      </div>
    </dialog>`;
  }
}

customElements.define('project-memory-dialog', ProjectMemoryDialog);
