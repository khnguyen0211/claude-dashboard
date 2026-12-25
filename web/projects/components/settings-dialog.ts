// <settings-dialog>: the "Settings" popup of every managed page (top bar key #settings): which terminal opens Claude Code
// (decision 39: a PowerShell window, the default, or a new tab in Windows Terminal), saved at once (POST /api/settings).
// The appearance has its own top bar key, "Appearance" (web/shared/appearance-menu.ts, decision 63).
import { html, nothing, type TemplateResult } from 'lit';
import type { ApiClient } from '../../shared/api-client.ts';
import type { TerminalApp } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import { errorMessage, type Toast } from '../../shared/toast.ts';
import type { ProjectsState, ProjectsStore } from '../projects-store.ts';
import { tr } from '../../shared/i18n.ts';

const CHOICES: ReadonlyArray<{ readonly value: TerminalApp; readonly name: string; readonly note: string }> = [
  { value: 'powershell', name: 'PowerShell', note: tr('A new window each time', 'Mỗi lần mở một cửa sổ mới') },
  { value: 'windows-terminal', name: 'Windows Terminal', note: tr('A new tab in the open window', 'Mở thêm tab trong cửa sổ đang có') },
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
      this.deps.toast(
        tr(
          `Claude Code opens in ${CHOICES.find((c) => c.value === terminal)?.name}`,
          `Mở Claude Code bằng ${CHOICES.find((c) => c.value === terminal)?.name}`,
        ),
      );
    } catch (err) {
      this.deps.toast(errorMessage(err));
    }
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const current = state.settings?.terminal ?? 'powershell';
    return html`<dialog class="modal settings-modal" id="settings-dialog" aria-labelledby="sd-title">
      <h2 id="sd-title">${tr('Settings', 'Cài đặt')}</h2>
      <div class="ap-label" id="ts-title">${tr('Open Claude Code in', 'Mở Claude Code bằng')}</div>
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
      <p class="ap-saved">${tr('Saved · for every page, from now on', 'Tự lưu · dùng cho mọi trang, mọi lần mở sau')}</p>
      <div class="modal-actions">
        <button class="btn" type="button" id="settings-close" @click=${() => this.querySelector('dialog')?.close()}>
          ${tr('Close', 'Đóng')}
        </button>
      </div>
    </dialog>`;
  }
}

customElements.define('settings-dialog', SettingsDialog);
