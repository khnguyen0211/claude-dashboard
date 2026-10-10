// <account-list>: the accounts section (which account the machine uses, "+ Kết nối account", one row
// per connected account). Renders from the dashboard store; button clicks go to the ActionRegistry.
import { html, nothing, type TemplateResult } from 'lit';
import type { AccountView } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import { errorMessage, type Toast } from '../../shared/toast.ts';
import { activeSummary } from '../account-row-view.ts';
import type { AccountCommandId, ActionRegistry } from '../action-registry.ts';
import { setOpen, type DashboardState, type DashboardStore } from '../dashboard-store.ts';
import { accountRow, type AccountRowContext } from './account-row.ts';
import type { LoginPanelActions } from './login-panel.ts';

export interface AccountListDeps {
  readonly store: DashboardStore;
  readonly commands: ActionRegistry;
  readonly login: LoginPanelActions;
  readonly toast: Toast;
  readonly onConnect: () => void;
}

function countLine(accounts: readonly AccountView[]): TemplateResult {
  const { active, total } = activeSummary(accounts);
  if (active) return html`Đang dùng: <b class="active-email">${active.email || active.id}</b> · ${total}`;
  if (!accounts.length) return html`${total}`;
  return html`<span class="warn-text">⚠ Chưa có account nào đang dùng (~/.claude chưa đăng nhập)</span> · ${total}`;
}

export class AccountList extends WiredElement<AccountListDeps> {
  #view: StoreController<DashboardState> | null = null;

  protected override wire(deps: AccountListDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  async #run(id: AccountCommandId, account: AccountView, event: Event): Promise<void> {
    const d = this.deps;
    const button = event.currentTarget as HTMLElement;
    if (button.closest('summary')) event.preventDefault(); // row buttons must not expand/collapse it
    const key = `${id}:${account.id}`;
    if (d.store.state.busy.has(key)) return;
    d.store.update(({ busy }) => ({ busy: new Set(busy).add(key) }));
    try {
      await d.commands.run(id, account);
    } catch (err) {
      d.toast(`Lỗi: ${errorMessage(err)}`);
    } finally {
      d.store.update(({ busy }) => {
        const next = new Set(busy);
        next.delete(key);
        return { busy: next };
      });
    }
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const d = this.deps;
    const ctx: AccountRowContext = {
      state,
      commands: d.commands,
      login: d.login,
      run: (id, account, event) => void this.#run(id, account, event),
      toggled: (id, open) => setOpen(d.store, id, open),
    };
    let list: TemplateResult | typeof nothing = nothing;
    if (state.listError) list = html`<p class="empty list-empty">Không kết nối được server: ${state.listError}</p>`;
    else if (state.accounts && !state.accounts.length)
      list = html`<p class="empty list-empty">Chưa có account nào. Bấm “Kết nối account”.</p>`;
    else if (state.accounts) list = html`${state.accounts.map((a) => accountRow(ctx, a))}`;
    return html`<div class="list-head">
        <span class="muted" id="count">${state.accounts && !state.listError ? countLine(state.accounts) : nothing}</span>
        <button id="connect" class="btn primary" @click=${() => d.onConnect()}>+ Kết nối account</button>
      </div>
      <div id="accounts" class="acc-list" aria-live="polite">${list}</div>`;
  }
}

customElements.define('account-list', AccountList);
