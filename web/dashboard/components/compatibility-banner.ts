// <compatibility-banner>: shown only when the switch is LOCKED because Claude Code no longer stores
// tokens the way the switch assumes (it would lose them). Warnings that change nothing for the owner
// (e.g. a Claude Code version newer than the one verified) are not shown here: `claude-switch doctor`.
import { html, nothing, type TemplateResult } from 'lit';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import type { DashboardState, DashboardStore } from '../dashboard-store.ts';
import { tr } from '../../shared/i18n.ts';

export class CompatibilityBanner extends WiredElement<{ readonly store: DashboardStore }> {
  #view: StoreController<DashboardState> | null = null;

  protected override wire(deps: { readonly store: DashboardStore }): void {
    this.#view = new StoreController(this, deps.store);
  }

  protected override render(): TemplateResult | typeof nothing {
    const report = this.#view?.state.compatibility;
    const blocking = report?.issues.filter((i) => i.blocking) ?? [];
    if (!blocking.length) return nothing;
    return html`<div id="compat-banner" class="compat-banner glass rise is-blocked" style="--i:1" role="status">
      <span aria-hidden="true">⚠</span>
      <div>
        <strong>${tr('Switching is locked so that no token is lost', 'Switch đang bị khoá để tránh mất token')}</strong>
        <ul>
          ${blocking.map((i) => html`<li>${i.message}</li>`)}
        </ul>
      </div>
    </div>`;
  }
}

customElements.define('compatibility-banner', CompatibilityBanner);
