// <season-key>: the season of the home page's scenery (plan 13) — a key with the season's sign; under it "Tự động" (by today's date),
// the four seasons, and none. The popup is a popover: on top of everything, closed by Esc or a click elsewhere.
import { html, nothing, svg, type SVGTemplateResult, type TemplateResult } from 'lit';
import { currentSeasonChoice } from './appearance.ts';
import { WiredElement } from './light-element.ts';
import { tr } from './i18n.ts';
import { SEASON_CHOICES, seasonOf, type SeasonChoice } from './season.ts';

const SIGNS: Readonly<Record<Exclude<SeasonChoice, 'auto'>, SVGTemplateResult>> = {
  spring: svg`<path d="M12 12c-3-2-3.6-5.600-1.400-8l1.400 1.300 1.400-1.300c2.200 2.400 1.600 6-1.400 8zM12 12c.9-3.500 4.100-5.200 7.100-3.900l-.8 1.700 1.700.9c-1.600 2.800-5.200 3.300-8 1.300zM12 12c3.600-.2 6.200 2.300 5.900 5.600l-1.900-.2-.3 1.900c-3.100-.7-4.700-4-3.700-7.300zM12 12c1.300 3.400-.3 6.600-3.500 7.400l-.4-1.900-1.900.3c-.3-3.200 2.300-5.700 5.800-5.800zM12 12c-2.800 2.200-6.400 1.800-8.100-.9l1.600-1-.8-1.700C7.700 7 11 8.600 12 12z"/>`,
  summer: svg`<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400"/>`,
  autumn: svg`<path d="M5 19c0-8 4-13.500 14-14 .5 9-4.500 14.500-12 13"/><path d="M4 21c2.500-5.500 6-9 10.500-11.500"/>`,
  winter: svg`<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9"/><path d="M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500M4.300 11l3.300-.9-.9-3.300M19.700 13l-3.300.9.9 3.300M19.700 11l-3.300-.9.9-3.300M4.300 13l3.300.9-.9 3.300"/>`,
  off: svg`<circle cx="12" cy="12" r="8.500"/><path d="m6 6 12 12"/>`,
};

const NAMES: Readonly<Record<SeasonChoice, string>> = {
  auto: tr('Auto', 'Tự động'),
  spring: tr('Spring', 'Mùa xuân'),
  summer: tr('Summer', 'Mùa hè'),
  autumn: tr('Autumn', 'Mùa thu'),
  winter: tr('Winter', 'Mùa đông'),
  off: tr('None', 'Không'),
};

const sign = (choice: SeasonChoice): TemplateResult =>
  html`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${SIGNS[(choice === 'auto' ? seasonOf('auto') : choice) ?? 'off']}</svg>`;

export interface SeasonKeyDeps {
  readonly choose: (season: SeasonChoice) => void;
}

export class SeasonKey extends WiredElement<SeasonKeyDeps> {
  readonly #watch = new MutationObserver(() => this.requestUpdate()); // another tab may have chosen

  override connectedCallback(): void {
    super.connectedCallback();
    this.#watch.observe(document.documentElement, { attributeFilter: ['data-season'] });
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#watch.disconnect();
  }

  /** Under its key, right edges aligned, before it shows. */
  readonly #place = (): void => {
    const [key, pop] = [this.querySelector('#season-key'), this.querySelector<HTMLElement>('#season-pop')];
    if (!key || !pop) return;
    const box = key.getBoundingClientRect();
    pop.style.top = `${Math.round(box.bottom + 8)}px`;
    pop.style.right = `${Math.max(10, Math.round(document.documentElement.clientWidth - box.right))}px`;
  };

  protected override render(): TemplateResult | typeof nothing {
    if (!this.wired) return nothing;
    const now = currentSeasonChoice();
    const title = tr('Season', 'Mùa');
    return html`<button
        class="icon-btn"
        id="season-key"
        type="button"
        popovertarget="season-pop"
        title="${title}: ${NAMES[now]}"
        aria-label="${title}: ${NAMES[now]}"
      >
        ${sign(now)}
      </button>
      <div class="season-pop" id="season-pop" popover="auto" role="radiogroup" aria-label=${title} @beforetoggle=${this.#place}>
        ${SEASON_CHOICES.map(
          (c) =>
            html`<button
              type="button"
              role="radio"
              data-season-choice=${c}
              aria-checked=${String(c === now)}
              @click=${() => c !== now && this.deps.choose(c)}
            >
              ${sign(c)}<span>${NAMES[c]}</span>${c === 'auto' ? html`<small>${NAMES[seasonOf('auto') ?? 'off']}</small>` : nothing}
            </button>`,
        )}
      </div>`;
  }
}

customElements.define('season-key', SeasonKey);
