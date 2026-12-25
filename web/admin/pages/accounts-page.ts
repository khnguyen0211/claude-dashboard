// <admin-accounts>: the Accounts page of "Lighthouse" (plan 11), read like a settings page — the list at the left, the chosen account
// at the right in titled sections, the dangerous ones last. ?id=<account> chooses one (links from the overview).
import { html, nothing, type TemplateResult } from 'lit';
import type { AccountView } from '../../shared/api-types.ts';
import { StoreController } from '../../shared/store.ts';
import { can, displayName } from '../../dashboard/account-row-view.ts';
import type { AccountRowContext } from '../../dashboard/components/account-row-context.ts';
import { AccountsView, type AccountsViewDeps } from '../../dashboard/components/accounts-view.ts';
import { mainLimits } from '../../dashboard/components/limit-views.ts';
import type { DashboardState } from '../../dashboard/dashboard-store.ts';
import { icon } from '../admin-icons.ts';
import type { AdminState, AdminStore } from '../admin-store.ts';
import { accountUrl } from '../admin-urls.ts';
import { accountDetail, stateMark, type HistoryView } from '../components/account-detail.ts';
import { plural, tr } from '../../shared/i18n.ts';

export interface AdminAccountsDeps extends AccountsViewDeps {
  readonly admin: AdminStore;
  readonly loadHistory: (accountId: string) => void;
}

export class AdminAccounts extends AccountsView<AdminAccountsDeps> {
  #admin: StoreController<AdminState> | null = null;
  /** The account whose history was asked for. */
  #asked = '';

  protected override wire(deps: AdminAccountsDeps): void {
    super.wire(deps);
    this.#admin = new StoreController(this, deps.admin);
  }

  #chosen(accounts: readonly AccountView[]): AccountView | undefined {
    const picked = this.#admin?.state.picked;
    return accounts.find((a) => a.id === picked) ?? accounts.find((a) => a.state === 'active') ?? accounts[0];
  }

  #pick(e: MouseEvent, a: AccountView): void {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return; // a new browser tab: let it go
    e.preventDefault();
    history.replaceState(null, '', accountUrl(a.id));
    this.deps.admin.update({ picked: a.id });
  }

  protected override updated(): void {
    const { accounts, busy } = this.deps.store.state;
    if (busy.size) return; // e.g. being logged out: asked once the command is over and the list is up to date
    const a = accounts ? this.#chosen(accounts) : undefined;
    // Its readings: when chosen, and again when `/usage` was read
    const key = a && can(a, 'readLimits') ? `${a.id}|${this.deps.store.state.limits.get(a.id)?.fetchedAt ?? ''}` : '';
    if (!a || !key || key === this.#asked) return;
    this.#asked = key;
    this.deps.loadHistory(a.id);
  }

  #item(a: AccountView, chosen: AccountView | undefined, s: DashboardState): TemplateResult {
    const report = s.limits.get(a.id);
    const { session, week } = report ? mainLimits(report) : {};
    const figures = [
      session && tr(`Session ${session.percent}%`, `Phiên ${session.percent}%`),
      week && tr(`Week ${week.percent}%`, `Tuần ${week.percent}%`),
    ]
      .filter(Boolean)
      .join(' · ');
    return html`<li>
      <a
        class="ad-row-link"
        href=${accountUrl(a.id)}
        data-pick=${a.id}
        aria-current=${a === chosen ? 'true' : nothing}
        @click=${(e: MouseEvent) => this.#pick(e, a)}
      >
        <b>${displayName(a)}</b>${stateMark(a)}<small>${can(a, 'readLimits') ? figures || a.email : a.email}</small>
      </a>
    </li>`;
  }

  #history(a: AccountView): HistoryView {
    const admin = this.#admin?.state;
    return { load: admin?.history.get(a.id), range: admin?.range ?? 'week', choose: (range) => this.deps.admin.update({ range }) };
  }

  #list(s: DashboardState, chosen: AccountView | undefined): TemplateResult {
    if (s.listError && !s.accounts)
      return html`<p class="empty" role="alert">${tr('Could not load:', 'Không tải được:')} ${s.listError}</p>`;
    if (!s.accounts)
      return html`<ul>
        ${[0, 1, 2].map(() => html`<li class="is-ghost"><span class="sk ghost-line"></span></li>`)}
      </ul>`;
    if (!s.accounts.length)
      return html`<p class="empty">${tr('No account yet. Connect the first one.', 'Chưa có account nào. Kết nối account đầu tiên.')}</p>`;
    return html`<ul>
      ${s.accounts.map((a) => this.#item(a, chosen, s))}
    </ul>`;
  }

  protected override renderAccounts(s: DashboardState, ctx: AccountRowContext): TemplateResult {
    const chosen = s.accounts ? this.#chosen(s.accounts) : undefined;
    return html`<div class="ad-md">
      <section class="ad-panel lst" data-in style="--i:0" aria-label="${tr('Accounts', 'Danh sách account')}">
        <header class="ph" data-ledges="8">
          <h2>${s.accounts ? tr(plural(s.accounts.length, 'account'), `${s.accounts.length} account`) : 'Accounts'}</h2>
          <span class="sp"></span
          ><button id="connect" class="btn sm primary" type="button" @click=${() => this.deps.onConnect()}>
            ${icon('plus')}${tr('Connect', 'Kết nối')}
          </button>
        </header>
        <div class="pb thin-scroll">${this.#list(s, chosen)}</div>
      </section>
      ${
        chosen
          ? html`<section
              class="ad-panel sets ${chosen.state === 'active' ? 'use' : ''}"
              data-in
              style="--i:1"
              data-account=${chosen.id}
              aria-label=${displayName(chosen)}
            >
              ${accountDetail(ctx, chosen, this.#history(chosen))}
            </section>`
          : nothing
      }
    </div>`;
  }
}

customElements.define('admin-accounts', AdminAccounts);
