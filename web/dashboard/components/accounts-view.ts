// Base of the two account components (<active-account>, <other-accounts>): same store, same commands,
// same button handling (busy state, error toast), so the page can place them apart (token usage sits
// between them). Each subclass only says what it renders.
import { nothing, type TemplateResult } from 'lit';
import type { AccountView } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import { errorMessage, type Toast } from '../../shared/toast.ts';
import type { AccountCommandId, ActionRegistry } from '../action-registry.ts';
import { setOpen, type DashboardState, type DashboardStore } from '../dashboard-store.ts';
import type { AccountRowContext } from './account-row-context.ts';
import type { LoginPanelActions } from './login-panel.ts';

export interface AccountsViewDeps {
  readonly store: DashboardStore;
  readonly commands: ActionRegistry;
  readonly login: LoginPanelActions;
  readonly toast: Toast;
  readonly onConnect: () => void;
}

export abstract class AccountsView extends WiredElement<AccountsViewDeps> {
  #view: StoreController<DashboardState> | null = null;

  protected override wire(deps: AccountsViewDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  /** What this component shows, from the current state. */
  protected abstract renderAccounts(state: DashboardState, ctx: AccountRowContext): TemplateResult | typeof nothing;

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const d = this.deps;
    return this.renderAccounts(state, {
      state,
      commands: d.commands,
      login: d.login,
      run: (id, account) => void this.#run(id, account),
      toggled: (id, open) => setOpen(d.store, id, open),
      copy: (text) => void this.#copy(text),
    });
  }

  async #run(id: AccountCommandId, account: AccountView): Promise<void> {
    const d = this.deps;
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

  async #copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.deps.toast('Đã copy đường dẫn');
    } catch {
      this.deps.toast(`Không copy được, đường dẫn: ${text}`);
    }
  }
}
