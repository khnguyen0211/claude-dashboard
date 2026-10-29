// <settings-dialog>: the "Cài đặt" popup of every managed page (top bar key #settings): the appearance (plan 08: UI and
// colour mode, web/shared/appearance-picker.ts) and which terminal opens Claude Code (decision 39: a PowerShell window,
// the default, or a new tab in Windows Terminal). Every choice is saved at once (POST /api/settings).
import { html, nothing, type TemplateResult } from 'lit';
import type { ApiClient } from '../../shared/api-client.ts';
import type { TerminalApp } from '../../shared/api-types.ts';
import { appearancePicker, changeMode, changeUi } from '../../shared/appearance-picker.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import { errorMessage, type Toast } from '../../shared/toast.ts';
import type { ProjectsState, ProjectsStore } from '../projects-store.ts';

const CHOICES: ReadonlyArray<{ readonly value: TerminalApp; readonly name: string; readonly note: string }> = [
  { value: 'powershell', name: 'PowerShell', note: 'Mỗi lần mở một cửa sổ mới' },
  { value: 'windows-terminal', name: 'Windows Terminal', note: 'Mở thêm tab trong cửa sổ đang có' },
];

export interface SettingsDialogDeps {
  readonly api: ApiClient;
  readonly store: ProjectsStore;
  readonly toast: Toast;
}

export class SettingsDialog extends WiredElement<SettingsDialogDeps> {
  #view: StoreController<ProjectsState> | null = null;

  protected override wire(deps: SettingsDialogDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  isOpen(): boolean {
    return Boolean(this.querySelector('dialog')?.open);
  }

  open(): void {
    this.querySelector('dialog')?.showModal();
  }

  async #choose(terminal: TerminalApp): Promise<void> {
    try {
      this.deps.store.update({ settings: await this.deps.api.updateSettings({ terminal }) });
      this.deps.toast(`Mở Claude Code bằng ${CHOICES.find((c) => c.value === terminal)?.name}`);
    } catch (err) {
      this.deps.toast(errorMessage(err));
    }
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const { api, toast } = this.deps;
    const current = state.settings?.terminal ?? 'powershell';
    return html`<dialog class="modal settings-modal" id="settings-dialog" aria-labelledby="sd-title">
      <h2 id="sd-title">Cài đặt</h2>
      ${appearancePicker({
        onUi: (ui) => void changeUi(api, toast, ui),
        onMode: (mode) => {
          void changeMode(api, toast, mode).then(() => this.requestUpdate()); // again: a refused save put the old mode back
          this.requestUpdate(); // the new mode is already on screen
        },
      })}
      <div class="ap-label" id="ts-title">Mở Claude Code bằng</div>
      <div class="ts-choices" role="radiogroup" aria-labelledby="ts-title">
        ${CHOICES.map(
          (c) =>
            html`<button
              type="button"
              class="ts-choice"
              role="radio"
              aria-checked=${String(c.value === current)}
              @click=${() => void this.#choose(c.value)}
            >
              <b>${c.name}</b><span class="muted">${c.note}</span>
            </button>`,
        )}
      </div>
      <p class="ap-saved">Tự lưu · dùng cho mọi trang, mọi lần mở sau</p>
      <div class="modal-actions">
        <button class="btn" type="button" id="settings-close" @click=${() => this.querySelector('dialog')?.close()}>Đóng</button>
      </div>
    </dialog>`;
  }
}

customElements.define('settings-dialog', SettingsDialog);
