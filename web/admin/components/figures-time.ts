// <figures-time>: in the bar of the pages of "Lighthouse" that show limits (plan 11) — when Claude reported the figures of the
// account in use, and ↻ to read them again past the server's short cache.
import { html, nothing, type TemplateResult } from 'lit';
import { clockTime } from '../../shared/account-format.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import { staleKey, type DashboardState, type DashboardStore } from '../../dashboard/dashboard-store.ts';
import { icon } from '../admin-icons.ts';
import { tr } from '../../shared/i18n.ts';

export interface FiguresTimeDeps {
  readonly store: DashboardStore;
  readonly refresh: () => Promise<void>;
}

export class FiguresTime extends WiredElement<FiguresTimeDeps> {
  #view: StoreController<DashboardState> | null = null;
  #busy = false;

  protected override wire(deps: FiguresTimeDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  async #refresh(): Promise<void> {
    this.#busy = true;
    this.requestUpdate();
    try {
      await this.deps.refresh();
    } finally {
      this.#busy = false;
      this.requestUpdate();
    }
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const active = state.accounts?.find((a) => a.state === 'active');
    const report = active && state.limits.get(active.id);
    const stale = this.#busy || (active && state.stale.has(staleKey('limits', active.id)));
    const at = report ? clockTime(new Date(report.fetchedAt)) : '';
    return html`${at ? html`<span class="ad-read" title="${tr("From Claude Code's /usage command", 'Số liệu từ lệnh /usage của Claude Code')}">${stale ? tr(`Read ${at}, updating…`, `Số liệu lúc ${at}, đang cập nhật…`) : tr(`Limits read ${at}`, `Hạn mức lúc ${at}`)}</span>` : nothing}
      <button
        class="icon-btn ${this.#busy ? 'spin' : ''}"
        type="button"
        id="refresh"
        title="${tr('Read limits and usage again', 'Đọc lại hạn mức và usage')}"
        aria-label="${tr('Read limits and usage again', 'Đọc lại hạn mức và usage')}"
        ?disabled=${this.#busy}
        @click=${() => void this.#refresh()}
      >
        ${icon('refresh')}
      </button>`;
  }
}

customElements.define('figures-time', FiguresTime);
