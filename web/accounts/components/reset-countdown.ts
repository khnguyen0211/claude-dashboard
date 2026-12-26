// <reset-countdown at="ISO">: time left until a reset Claude reported, ticking every second. Only this
// element re-renders each second (not the hero around it). Shows the reset time once it is reached.
import { html, type TemplateResult } from 'lit';
import { countdownLabel, resetLabel } from '../../shared/account-format.ts';
import { tr } from '../../shared/i18n.ts';
import { LightElement } from '../../shared/light-element.ts';

export class ResetCountdown extends LightElement {
  static override properties = { at: { type: String } };
  declare at: string;
  #timer: ReturnType<typeof setInterval> | undefined;

  override connectedCallback(): void {
    super.connectedCallback();
    this.#timer = setInterval(() => this.requestUpdate(), 1000);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearInterval(this.#timer);
  }

  protected override render(): TemplateResult {
    const left = countdownLabel(this.at);
    return left ? html`${tr('resets in', 'reset sau')} <b>${left}</b>` : html`${tr('resets', 'reset')} <b>${resetLabel(this.at)}</b>`;
  }
}

customElements.define('reset-countdown', ResetCountdown);
