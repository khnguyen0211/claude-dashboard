// <home-time>: the clock on the sky of the home page (plan 12) — hours and minutes, small seconds, the date and a greeting. The
// digits roll as on the other home page (web/home/home-clock.ts); the text's colour follows the sky behind it
// (data-on-sky, web/admin/scene/lighthouse-scene.ts).
import { html, type TemplateResult } from 'lit';
import { LightElement } from '../shared/light-element.ts';
import { locale, tr } from '../shared/i18n.ts';
import { periodOf } from '../shared/time-of-day.ts';
import { digitGroup } from '../home/home-clock.ts';

const pad = (n: number): string => String(n).padStart(2, '0');

export class HomeTime extends LightElement {
  #groups: ReadonlyArray<(value: string, animate: boolean) => void> = [];
  #timer: ReturnType<typeof setTimeout> | undefined;
  readonly #still = matchMedia('(prefers-reduced-motion: reduce)');

  protected override firstUpdated(): void {
    this.#groups = [...this.querySelectorAll<HTMLElement>('.clock-group')].map(digitGroup);
    this.#tick(false);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.#timer);
  }

  /** Each tick waits for the start of the next second, so the digits change exactly on time. */
  #tick(animate: boolean): void {
    const now = new Date();
    [now.getHours(), now.getMinutes(), now.getSeconds()].forEach((n, i) => this.#groups[i]?.(pad(n), animate && !this.#still.matches));
    if (now.getSeconds() === 0) this.requestUpdate(); // the date and the greeting
    this.#timer = setTimeout(() => this.#tick(true), 1000 - (Date.now() % 1000));
  }

  protected override render(): TemplateResult {
    const now = new Date();
    const date = now.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return html`<div class="time" data-on-sky>
      <div class="clock" id="clock" role="timer" aria-live="off" aria-label="${tr('Current time', 'Giờ hiện tại')}">
        <span class="clock-group"></span><span class="colon">:</span><span class="clock-group"></span
        ><span class="clock-group seconds"></span>
      </div>
      <p class="date" id="date">
        <b>${date.charAt(0).toUpperCase()}${date.slice(1)}</b><span id="greeting">${periodOf(now.getHours()).greeting}</span>
      </p>
    </div>`;
  }
}

customElements.define('home-time', HomeTime);
