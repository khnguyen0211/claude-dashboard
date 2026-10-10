// <compatibility-banner>: shown when Claude Code on this machine does not match what the switch
// assumes. Locked switch = warning style + "Switch đang bị khoá"; warnings only (e.g. a newer,
// unverified Claude Code version) = a quieter note. Nothing when all is well.
import { html, nothing, type TemplateResult } from 'lit';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import type { DashboardState, DashboardStore } from '../dashboard-store.ts';

export class CompatibilityBanner extends WiredElement<{ readonly store: DashboardStore }> {
  #view: StoreController<DashboardState> | null = null;

  protected override wire(deps: { readonly store: DashboardStore }): void {
    this.#view = new StoreController(this, deps.store);
  }

  protected override render(): TemplateResult | typeof nothing {
    const report = this.#view?.state.compatibility;
    if (!report?.issues.length) return nothing;
    const title = report.switchAllowed ? 'Lưu ý về Claude Code' : 'Switch đang bị khoá để tránh mất token';
    return html`<div id="compat-banner" class="compat-banner ${report.switchAllowed ? '' : 'is-blocked'}" role="status">
      <strong>${title}</strong>
      <ul>
        ${report.issues.map((i) => html`<li>${i.message}</li>`)}
      </ul>
    </div>`;
  }
}

customElements.define('compatibility-banner', CompatibilityBanner);
