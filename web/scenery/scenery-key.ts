// <scenery-key>: the scenery of the pages (plan 13) — a key with the sign of the one on screen; under it "Auto" (by today's date), the
// seasons, the festivals, and none, straight from registry.ts. The popup is a popover: on top of everything, closed by Esc or a
// click elsewhere. What a click does is the page's (saved, or kept in the address while the home page is locked).
import { html, nothing, type TemplateResult } from 'lit';
import { WiredElement } from '../shared/light-element.ts';
import { tr } from '../shared/i18n.ts';
import { currentSceneryChoice, SCENERY_ATTRIBUTE } from './current.ts';
import { AUTO, FESTIVALS, OFF, SEASONS, sceneryOf, type SceneryChoice } from './registry.ts';

const NO_SIGN = 'M3.5 12a8.5 8.5 0 1 0 17 0a8.5 8.5 0 1 0-17 0M6 6l12 12';
const GROUPS: ReadonlyArray<readonly SceneryChoice[]> = [[AUTO], SEASONS.map((s) => s.id), FESTIVALS.map((s) => s.id), [OFF]];

function nameOf(choice: SceneryChoice): string {
  if (choice === AUTO) return tr('Auto', 'Tự động');
  return sceneryOf(choice)?.name ?? tr('None', 'Không');
}

const sign = (choice: SceneryChoice): TemplateResult =>
  html`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d=${sceneryOf(choice)?.sign ?? NO_SIGN} /></svg>`;

export interface SceneryKeyDeps {
  readonly choose: (scenery: SceneryChoice) => void;
}

export class SceneryKey extends WiredElement<SceneryKeyDeps> {
  readonly #watch = new MutationObserver(() => this.requestUpdate()); // another tab may have chosen

  override connectedCallback(): void {
    super.connectedCallback();
    this.#watch.observe(document.documentElement, { attributeFilter: [SCENERY_ATTRIBUTE] });
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.#watch.disconnect();
  }

  /** Under its key, right edges aligned, before it shows. */
  readonly #place = (): void => {
    const [key, pop] = [this.querySelector('#scenery-key'), this.querySelector<HTMLElement>('#scenery-pop')];
    if (!key || !pop) return;
    const box = key.getBoundingClientRect();
    pop.style.top = `${Math.round(box.bottom + 8)}px`;
    pop.style.right = `${Math.max(10, Math.round(document.documentElement.clientWidth - box.right))}px`;
  };

  #choice(c: SceneryChoice, now: SceneryChoice): TemplateResult {
    return html`<button
      type="button"
      role="radio"
      data-scenery-choice=${c}
      aria-checked=${String(c === now)}
      @click=${() => c !== now && this.deps.choose(c)}
    >
      ${sign(c)}<span>${nameOf(c)}</span>${c === AUTO ? html`<small>${sceneryOf(AUTO)?.name}</small>` : nothing}
    </button>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    if (!this.wired) return nothing;
    const now = currentSceneryChoice();
    const title = tr('Scenery', 'Cảnh theo mùa');
    const label = `${title}: ${nameOf(now)}`;
    return html`<button class="icon-btn" id="scenery-key" type="button" popovertarget="scenery-pop" title=${label} aria-label=${label}>
        ${sign(now)}
      </button>
      <div class="scenery-pop" id="scenery-pop" popover="auto" role="radiogroup" aria-label=${title} @beforetoggle=${this.#place}>
        ${GROUPS.map((group) => html`<div>${group.map((c) => this.#choice(c, now))}</div>`)}
      </div>`;
  }
}

customElements.define('scenery-key', SceneryKey);
