// <appearance-menu>: the "Giao diện" key at the top right of the home page and the popup under it (plan 08,
// mockups/theme-switch-home-v1.html): the same choices as the "Cài đặt" popup of the managed pages
// (web/shared/appearance-picker.ts). Saving needs the passkey session (POST /api/settings): while the page is locked the
// choices show but are disabled, and "Mở khoá" opens the Windows Hello gate, which comes back here.
import { html, nothing, type TemplateResult } from 'lit';
import type { ApiClient } from '../shared/api-client.ts';
import { appearancePicker, changeMode, changeUi } from '../shared/appearance-picker.ts';
import { WiredElement } from '../shared/light-element.ts';

const PALETTE = html`<svg
  viewBox="0 0 24 24"
  width="16"
  height="16"
  fill="none"
  stroke="currentColor"
  stroke-width="1.8"
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path
    d="M12 3a9 9 0 1 0 0 18c1.1 0 1.8-.8 1.8-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"
  />
  <circle cx="7.5" cy="11" r="1.1" />
  <circle cx="10" cy="7" r="1.1" />
  <circle cx="14.5" cy="7" r="1.1" />
</svg>`;

export interface AppearanceMenuDeps {
  readonly api: ApiClient;
  /** Opens the passkey gate; after Windows Hello the browser comes back to `target`. */
  readonly unlock: (target: string) => void;
}

export class AppearanceMenu extends WiredElement<AppearanceMenuDeps> {
  #open = false;
  /** null = not known yet (the choices stay disabled until the server answers). */
  #unlocked: boolean | null = null;
  #status = '';

  override connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener('click', this.#outside);
    document.addEventListener('keydown', this.#escape);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener('click', this.#outside);
    document.removeEventListener('keydown', this.#escape);
  }

  readonly #outside = (e: MouseEvent): void => {
    if (this.#open && !this.contains(e.target as Node)) this.#toggle(false);
  };

  readonly #escape = (e: KeyboardEvent): void => {
    if (this.#open && e.key === 'Escape') this.#toggle(false);
  };

  #toggle(open: boolean): void {
    this.#open = open;
    this.#status = '';
    this.requestUpdate();
    if (open) void this.#readLock();
  }

  async #readLock(): Promise<void> {
    const status = await this.deps.api.authStatus().catch(() => null);
    this.#unlocked = status?.authenticated ?? false;
    this.requestUpdate();
  }

  readonly #say = (message: string): void => {
    this.#status = message;
    this.requestUpdate();
  };

  protected override render(): TemplateResult | typeof nothing {
    if (!this.wired) return nothing;
    const { api, unlock } = this.deps;
    return html`<div class="ui-switch">
      <button
        class="uis-btn"
        id="appearance-open"
        type="button"
        aria-haspopup="dialog"
        aria-expanded=${String(this.#open)}
        aria-controls="appearance-pop"
        title="Giao diện"
        @click=${() => this.#toggle(!this.#open)}
      >
        ${PALETTE}<span class="uis-txt">Giao diện</span>
      </button>
      <div class="uis-pop" id="appearance-pop" role="dialog" aria-label="Chọn giao diện" ?hidden=${!this.#open}>
        ${appearancePicker({
          disabled: this.#unlocked !== true,
          onUi: (ui) => void changeUi(api, this.#say, ui),
          onMode: (mode) => {
            void changeMode(api, this.#say, mode).then(() => this.requestUpdate());
            this.requestUpdate();
          },
        })}
        ${
          this.#unlocked === false
            ? html`<p class="ap-locked">
                <span>Mở khoá để đổi giao diện</span
                ><button class="btn primary sm" id="appearance-unlock" type="button" @click=${() => unlock('/')}>Mở khoá</button>
              </p>`
            : html`<p class="ap-saved">${this.#status || 'Tự lưu · dùng cho mọi trang, mọi lần mở sau'}</p>`
        }
      </div>
    </div>`;
  }
}

customElements.define('appearance-menu', AppearanceMenu);
