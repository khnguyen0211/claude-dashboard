// <active-account>: the account the whole machine uses (hero), or why there is none: loading,
// server unreachable, ~/.claude logged out.
import { html, type TemplateResult } from 'lit';
import type { DashboardState } from '../dashboard-store.ts';
import { accountHero, emptyHero, heroSkeleton } from './account-hero.ts';
import type { AccountRowContext } from './account-row-context.ts';
import { AccountsView } from './accounts-view.ts';
import { tr } from '../../shared/i18n.ts';

export class ActiveAccount extends AccountsView {
  protected override renderAccounts(state: DashboardState, ctx: AccountRowContext): TemplateResult {
    if (state.listError)
      return html`<section class="hero glass is-empty">
        <p class="empty">${tr('Could not reach the server:', 'Không kết nối được server:')} ${state.listError}</p>
      </section>`;
    if (!state.accounts) return heroSkeleton;
    const active = state.accounts.find((a) => a.state === 'active');
    return active ? accountHero(ctx, active) : emptyHero(state.accounts.length > 0);
  }
}

customElements.define('active-account', ActiveAccount);
