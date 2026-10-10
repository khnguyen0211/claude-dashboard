// <token-usage-section>: token usage of the account the machine uses (logs are machine-wide, so only
// the active account has it: `readTokenUsage` in its allowedActions). Nothing without an active account.
import { html, nothing, type TemplateResult } from 'lit';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import { can } from '../account-row-view.ts';
import type { DashboardState, DashboardStore } from '../dashboard-store.ts';
import { dataRange, tokenUsage } from './token-usage.ts';

const INFO =
  'Token API trả về, đọc từ log Claude Code trên máy này (không gồm claude.ai). Số lớn = Input + Output + Cache write (không tính Cache read). Di chuột vào từng ô / cột để xem chi tiết.';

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
    const range = usage && !('error' in usage) ? ` · ${dataRange(usage)}` : '';
    return html`<div class="section-head rise" style="--i:3">
        <h2>Token usage <span class="info muted" title="${INFO}${range}">ⓘ</span></h2>
      </div>
      <section class="usage glass rise" style="--i:4" id=${`usage-${active.id}`}>${tokenUsage(usage)}</section>`;
  }
}

customElements.define('token-usage-section', TokenUsageSection);
