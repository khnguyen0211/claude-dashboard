// <appearance-menu>: the "Giao diện" key and the popup under it, the SAME on every page and at the SAME place (decision 63):
// fixed in the top right corner of the screen (removed mockup theme-switch-home-v1; wired on the managed pages by
// web/shared/page-topbar.ts). The choices: web/shared/appearance-picker.ts.
// Saving needs the passkey session (POST /api/settings): while the page is locked the choices show but are disabled, and
// "Mở khoá" opens the Windows Hello gate, which comes back here.
import { html, nothing, type TemplateResult } from 'lit';
import type { ApiClient } from './api-client.ts';
import { APPEARANCE_CHANGED } from './appearance.ts';
import { appearancePicker, changeLanguage, changeMode, changeUi } from './appearance-picker.ts';
import { WiredElement } from './light-element.ts';
import { tr } from './i18n.ts';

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

/** The `beforetoggle` / `toggle` events of a popover. */
type PopoverToggle = Event & { readonly newState?: string };

export class AppearanceMenu extends WiredElement<AppearanceMenuDeps> {
  #open = false;
  /** null = not known yet (the choices stay disabled until the server answers). */
  #unlocked: boolean | null = null;
  #status = '';

  override connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener(APPEARANCE_CHANGED, this.#changed); // another tab chose a colour mode
    window.addEventListener('resize', this.#place);
    window.addEventListener('scroll', this.#place, { passive: true });
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener(APPEARANCE_CHANGED, this.#changed);
    window.removeEventListener('resize', this.#place);
    window.removeEventListener('scroll', this.#place);
  }

  readonly #changed = (): void => this.requestUpdate();

  /**
   * The popup is a popover: the browser puts it in the top layer (never covered or cut off by the page, whatever its
   * stacking or animations) and closes it on Esc or a click elsewhere. It is placed under its key, right edges aligned.
   */
  readonly #place = (): void => {
    const key = this.querySelector('#appearance-open');
    const pop = this.querySelector<HTMLElement>('#appearance-pop');
    if (!this.#open || !key || !pop) return;
    const r = key.getBoundingClientRect();
    pop.style.top = `${Math.round(r.bottom + 10)}px`;
    pop.style.right = `${Math.max(12, Math.round(document.documentElement.clientWidth - r.right))}px`;
  };

  readonly #beforeToggle = (e: PopoverToggle): void => {
    this.#open = e.newState === 'open';
    this.#place(); // before it shows: never a frame at the browser's default place
  };

  readonly #toggled = (e: PopoverToggle): void => {
    this.#open = e.newState === 'open';
    this.#status = '';
    this.requestUpdate();
    if (this.#open) void this.#readLock();
  };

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
        popovertarget="appearance-pop"
        aria-haspopup="dialog"
        aria-expanded=${String(this.#open)}
        aria-controls="appearance-pop"
        title="${tr('Appearance: interface, light / dark, language', 'Giao diện: Hải đăng / Bầu trời / Bàn điều khiển, sáng / tối, ngôn ngữ')}"
        aria-label="${tr('Appearance', 'Giao diện')}"
      >
        ${PALETTE}<span class="uis-txt">${tr('Appearance', 'Giao diện')}</span>
      </button>
      <div
        class="uis-pop"
        id="appearance-pop"
        popover="auto"
        role="dialog"
        aria-label="${tr('Choose the appearance', 'Chọn giao diện')}"
        @beforetoggle=${this.#beforeToggle}
        @toggle=${this.#toggled}
      >
        ${appearancePicker({
          disabled: this.#unlocked !== true,
          onUi: (ui) => void changeUi(api, this.#say, ui),
          onLanguage: (language) => void changeLanguage(api, this.#say, language),
          onMode: (mode) => {
            void changeMode(api, this.#say, mode).then(() => this.requestUpdate());
            this.requestUpdate();
          },
        })}
        ${
          this.#unlocked === false
            ? html`<p class="ap-locked">
                <span>${tr('Unlock to change the appearance', 'Mở khoá để đổi giao diện')}</span
                ><button class="btn primary sm" id="appearance-unlock" type="button" @click=${() => unlock('/')}>
                  ${tr('Unlock', 'Mở khoá')}
                </button>
              </p>`
            : html`<p class="ap-saved">
                ${this.#status || tr('Saved · for every page, from now on', 'Tự lưu · dùng cho mọi trang, mọi lần mở sau')}
              </p>`
        }
      </div>
    </div>`;
  }
}

customElements.define('appearance-menu', AppearanceMenu);
