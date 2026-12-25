// <look-keys>: EN | VI and the sun / moon in the bar of "Hải đăng" (plan 12), on every page of it and on its home page: the two
// choices changed most often, one click away. Every choice ("Theo máy", the other UIs) stays in the "Giao diện" popup
// (web/shared/appearance-menu.ts); what a click does is the page's (saved, or kept in the address while the home page is locked).
import { html, nothing, type TemplateResult } from 'lit';
import type { ColorMode, Language } from './appearance-modes.ts';
import { WiredElement } from './light-element.ts';
import { language, tr } from './i18n.ts';

export interface LookKeysDeps {
  readonly setLanguage: (language: Language) => void;
  readonly setMode: (mode: ColorMode) => void;
}

const SHORT: ReadonlyArray<readonly [Language, string, string]> = [
  ['en', 'EN', 'English'],
  ['vi', 'VI', 'Tiếng Việt'],
];

export class LookKeys extends WiredElement<LookKeysDeps> {
  /** The other one of what is on screen now (Windows may have chosen it). */
  #flip(): void {
    this.deps.setMode(document.documentElement.dataset['theme'] === 'dark' ? 'light' : 'dark');
  }

  protected override render(): TemplateResult | typeof nothing {
    if (!this.wired) return nothing;
    const flip = tr('Light / dark', 'Sáng / tối');
    return html`<div class="seg lk-lang" role="group" aria-label="${tr('Language', 'Ngôn ngữ')}">
        ${SHORT.map(
          ([value, short, name]) =>
            html`<button
              type="button"
              lang=${value}
              title=${name}
              data-lang-key=${value}
              aria-pressed=${String(value === language)}
              @click=${() => value !== language && this.deps.setLanguage(value)}
            >
              ${short}
            </button>`,
        )}
      </div>
      <button class="icon-btn" id="theme-key" type="button" title=${flip} aria-label=${flip} @click=${() => this.#flip()}>
        <svg class="ic sun" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
        </svg>
        <svg class="ic moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" /></svg>
      </button>`;
  }
}

customElements.define('look-keys', LookKeys);
