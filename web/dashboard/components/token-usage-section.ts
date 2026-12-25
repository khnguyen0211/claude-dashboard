// <token-usage-section>: token usage of the account the machine uses (logs are machine-wide, so only
// the active account has it: `readTokenUsage` in its allowedActions). Nothing without an active account.
import { html, nothing, type TemplateResult } from 'lit';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import { can } from '../account-row-view.ts';
import { staleKey, type DashboardState, type DashboardStore } from '../dashboard-store.ts';
import { ghostTokenUsage } from './loading-ghosts.ts';
import { dataRange, tokenUsage } from './token-usage.ts';
import { tr } from '../../shared/i18n.ts';

const INFO = tr(
  "Tokens the API returned, read from Claude Code's logs on this machine (claude.ai not included). Big number = Input + Output + Cache write (without Cache read). Point at a cell or a bar for the details.",
  'Token API trả về, đọc từ log Claude Code trên máy này (không gồm claude.ai). Số lớn = Input + Output + Cache write (không tính Cache read). Di chuột vào từng ô / cột để xem chi tiết.',
);

export class TokenUsageSection extends WiredElement<{ readonly store: DashboardStore }> {
  #view: StoreController<DashboardState> | null = null;

  protected override wire(deps: { readonly store: DashboardStore }): void {
    this.#view = new StoreController(this, deps.store);
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    const active = state?.accounts?.find((a) => can(a, 'readTokenUsage'));
    if (!state || !active) return nothing;
    const usage = state.usage.get(active.id);
    const stale = state.stale.has(staleKey('usage', active.id));
    const range = usage && !('error' in usage) ? ` · ${dataRange(usage)}` : '';
    return html`<div class="section-head rise" style="--i:3">
        <h2>
          Token usage <span class="info muted" title="${INFO}${range}">ⓘ</span>
          ${stale ? html`<span class="updating"><span class="updating-dot"></span>${tr('updating…', 'đang cập nhật…')}</span>` : nothing}
        </h2>
      </div>
      <section class="usage glass rise ${stale ? 'is-stale' : ''}" style="--i:4" id=${`usage-${active.id}`}>
        ${usage ? tokenUsage(usage) : ghostTokenUsage}
      </section>`;
  }
}

customElements.define('token-usage-section', TokenUsageSection);
