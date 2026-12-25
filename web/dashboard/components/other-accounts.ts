// <other-accounts>: every saved account that is not the active one, as cards (with "+ Kết nối account").
// Cards follow the pointer like the home page's tiles.
import { html, nothing, type TemplateResult } from 'lit';
import type { DashboardState } from '../dashboard-store.ts';
import { accountCard, cardSkeletons } from './account-card.ts';
import type { AccountRowContext } from './account-row-context.ts';
import { AccountsView } from './accounts-view.ts';
import { followPointer } from '../../shared/pointer-follow.ts';
import { tr } from '../../shared/i18n.ts';

export class OtherAccounts extends AccountsView {
  #following = false;

  override connectedCallback(): void {
    super.connectedCallback();
    if (!this.#following) followPointer(this, '.acc-card');
    this.#following = true;
  }

  protected override renderAccounts(state: DashboardState, ctx: AccountRowContext): TemplateResult {
    const others = state.accounts?.filter((a) => a.state !== 'active');
    let cards: TemplateResult | typeof nothing = cardSkeletons;
    if (state.listError) cards = nothing;
    else if (others?.length) cards = html`${others.map((a, i) => accountCard(ctx, a, i))}`;
    else if (others)
      cards = html`<p class="empty glass">
        ${state.accounts?.length ? tr('No other account yet.', 'Chưa có account nào khác.') : tr('No account yet.', 'Chưa có account nào.')}
      </p>`;
    return html`<div class="section-head rise" style="--i:5">
        <h2>${tr('Other accounts', 'Account khác')}${others?.length ? html` <span class="count">${others.length}</span>` : nothing}</h2>
        <button id="connect" class="btn primary sm" type="button" @click=${() => this.deps.onConnect()}>
          ${tr('＋ Connect account', '＋ Kết nối account')}
        </button>
      </div>
      <div id="accounts" class="acc-grid" aria-live="polite">${cards}</div>`;
  }
}

customElements.define('other-accounts', OtherAccounts);
