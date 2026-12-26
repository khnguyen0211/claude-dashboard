// One panel of a page of "Lighthouse" (plan 11): a head (title, a short note, something at the right) and a body. `i` = its turn
// when the page opens (panels come in one after another).
import { html, nothing, type TemplateResult } from 'lit';

export interface PanelOptions {
  readonly i: number;
  readonly note?: string;
  readonly right?: TemplateResult | typeof nothing;
  readonly cls?: string;
  readonly name?: string;
}

export const panel = (title: string, body: unknown, { i, note, right = nothing, cls = '', name }: PanelOptions): TemplateResult =>
  html`<section class="ad-panel ${cls}" data-in style="--i:${i}" data-panel=${name ?? nothing} aria-label=${title}>
    <header class="ph">
      <h2>${title}</h2>
      ${note ? html`<small>${note}</small>` : nothing}<span class="sp"></span>${right}
    </header>
    <div class="pb">${body}</div>
  </section>`;
