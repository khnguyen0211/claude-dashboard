// The account commands and their popups (connect, delete, switch), created and wired together ONCE for every UI that shows
// accounts: the Accounts page of "Bầu trời" / "Bàn điều khiển" (web/dashboard/main.ts) and the pages of "Hải đăng"
// (web/admin/main.ts). The page says what to reload and what to do after a switch; the rules stay on the server.
import type { ApiClient } from '../shared/api-client.ts';
import type { AccountView } from '../shared/api-types.ts';
import type { Toast } from '../shared/toast.ts';
import { createAccountCommands } from './account-commands.ts';
import type { AccountsViewDeps } from './components/accounts-view.ts';
import { ConnectAccountDialog } from './components/connect-account-dialog.ts';
import { DeleteAccountDialog } from './components/delete-account-dialog.ts';
import { SwitchAccountDialog, type SwitchDialogDeps } from './components/switch-account-dialog.ts';
import { setOpen, workDir, type DashboardStore } from './dashboard-store.ts';
import { LoginFlows } from './login-flows.ts';
import { tr } from '../shared/i18n.ts';

export interface AccountActionsPage {
  readonly api: ApiClient;
  readonly store: DashboardStore;
  readonly toast: Toast;
  readonly reload: (options?: { fresh?: boolean }) => Promise<void>;
  readonly refreshFigures: (account: AccountView) => Promise<void>;
  readonly onSwitched: () => void;
  /** After "Lưu" in the connect popup (e.g. choose the new account). */
  readonly onConnected?: (id: string) => void;
  /** Shown under the title of the switch popup. */
  readonly switchNote?: SwitchDialogDeps['note'];
}

export interface AccountActions {
  /** What every accounts component needs (accounts-view.ts). */
  readonly view: AccountsViewDeps;
  /** A popup is open or a login waits for the browser: auto refresh must not disturb it. */
  busy(): boolean;
}

function popup<T extends Element>(tag: string, type: abstract new () => T): T {
  const el = document.querySelector(tag);
  if (!(el instanceof type)) throw new Error(`page is missing <${tag}>`);
  return el;
}

export function wireAccountActions(page: AccountActionsPage): AccountActions {
  const { api, store, toast, reload } = page;
  const connectDialog = popup('connect-account-dialog', ConnectAccountDialog);
  const deleteDialog = popup('delete-account-dialog', DeleteAccountDialog);
  const switchDialog = popup('switch-account-dialog', SwitchAccountDialog);
  const failed = (err: Error) => toast(tr(`Error: ${err.message}`, `Lỗi: ${err.message}`));

  const logins = new LoginFlows({
    api,
    store,
    toast,
    onDone: async (id) => {
      if (!(await connectDialog.onLoginDone(id))) await reload(); // the connect popup takes its own draft over
    },
  });
  const commands = createAccountCommands({
    api,
    toast,
    logins,
    workDir: () => workDir.load(), // the field in the active account's panel
    reload,
    openSwitch: (a) => void switchDialog.open(a),
    openDelete: (a) => void deleteDialog.open(a, store.state.usage.get(a.id)),
    confirm: (question) => window.confirm(question),
  });
  connectDialog.init({
    api,
    store,
    toast,
    logins,
    onSaved: (id) => {
      setOpen(store, id, true); // show the new account expanded
      page.onConnected?.(id);
      void reload();
    },
  });
  deleteDialog.init({
    api,
    toast,
    onDone: (id) => {
      setOpen(store, id, false);
      void reload();
    },
  });
  switchDialog.init({
    api,
    toast,
    ...(page.switchNote ? { note: page.switchNote } : {}),
    onDone: () => {
      void reload({ fresh: true });
      page.onSwitched();
    },
  });

  return {
    view: {
      store,
      commands,
      toast,
      login: {
        submitCode: (id, code) => void logins.submitCode(id, code).catch(failed),
        cancel: (id) => void logins.cancel(id).catch(failed),
        dismiss: (id) => logins.dismiss(id),
      },
      onConnect: () => void connectDialog.open(),
      refreshFigures: page.refreshFigures,
    },
    busy: () => logins.hasActive() || [connectDialog, deleteDialog, switchDialog].some((d) => d.isOpen()),
  };
}
