// The account commands of the dashboard, registered in one ActionRegistry. Each maps a button to the
// API call (or popup) of one policy action; the server re-checks the policy in the use case.
import { ApiError, type ApiClient } from '../shared/api-client.ts';
import { activationLabel } from '../shared/account-format.ts';
import type { AccountView } from '../shared/api-types.ts';
import type { Toast } from '../shared/toast.ts';
import { ActionRegistry } from './action-registry.ts';
import type { LoginFlows } from './login-flows.ts';
import { tr } from '../shared/i18n.ts';

export interface AccountCommandDeps {
  readonly api: ApiClient;
  readonly toast: Toast;
  readonly logins: LoginFlows;
  /** "Open Claude" / "Resume a session": asks for the folder and the account, then opens the terminal (launch-dialog.ts). */
  readonly openFolder: (mode: 'new' | 'choose') => Promise<void>;
  readonly reload: () => Promise<void>;
  readonly openSwitch: (account: AccountView) => void;
  readonly openDelete: (account: AccountView) => void;
  readonly confirm: (question: string) => boolean;
}

/**
 * Signs out; false = the owner said no. The machine's account with sessions running: the server says how many, the owner answers
 * for that number, and is asked again when it grew meanwhile (decision 96).
 */
async function signOut({ api, confirm }: Pick<AccountCommandDeps, 'api' | 'confirm'>, id: string): Promise<boolean> {
  for (let accepted = 0; ;) {
    try {
      await api.logout(id, accepted);
      return true;
    } catch (err) {
      if (!(err instanceof ApiError) || err.body?.code !== 'ACTIVE_SESSIONS_RUNNING') throw err;
      if (!confirm(`${err.message}\n\n${tr('Sign out anyway?', 'Vẫn đăng xuất?')}`)) return false;
      accepted = Number(err.body['count']);
    }
  }
}

export function createAccountCommands(d: AccountCommandDeps): ActionRegistry {
  return (
    new ActionRegistry()
      .register('switch', { requires: 'switch', run: async (a) => d.openSwitch(a) })
      .register('delete', { requires: 'remove', run: async (a) => d.openDelete(a) })
      .register('activate', {
        requires: 'startUsageWindow',
        busyLabel: tr('Sending…', 'Đang gửi…'),
        async run(a) {
          d.toast(tr(`Sending "Hi" with ${a.email || 'account'}…`, `Đang gửi "Hi" bằng ${a.email || 'account'}…`));
          const r = await d.api.startUsageWindow(a.id);
          d.toast(
            tr(
              `Started a usage session for ${a.email || ''} at ${activationLabel(r)} · Claude: ${r.reply}`,
              `Đã bắt đầu phiên usage của ${a.email || ''} lúc ${activationLabel(r)} · Claude: ${r.reply}`,
            ),
          );
          await d.reload();
        },
      })
      .register('logout', {
        requires: 'logout',
        async run(a) {
          if (
            !d.confirm(
              tr(
                'Sign out of this account? It stays in the dashboard as "Signed out".',
                'Đăng xuất account này? Account vẫn ở trong dashboard với trạng thái "Mất kết nối".',
              ),
            )
          )
            return;
          if (!(await signOut(d, a.id))) return;
          d.toast(tr('Signed out', 'Đã đăng xuất'));
          await d.reload();
        },
      })
      .register('run', { requires: 'openProject', run: () => d.openFolder('new') })
      .register('continue', { requires: 'openProject', run: () => d.openFolder('choose') })
      // Reconnect a previously connected account (credentials gone or another account in the vault)
      .register('login-web', { requires: 'login', run: (a) => d.logins.start(a.id, a.email ?? undefined) })
      .register('login-terminal', {
        requires: 'login',
        async run(a) {
          await d.api.openLoginTerminal(a.id);
          d.toast(tr('Opened a terminal: type /login, then press Refresh', 'Đã mở terminal — gõ /login rồi bấm Làm mới'));
        },
      })
  );
}
