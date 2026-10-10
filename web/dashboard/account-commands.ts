// The account commands of the dashboard, registered in one ActionRegistry. Each maps a button to the
// API call (or popup) of one policy action; the server re-checks the policy in the use case.
import type { ApiClient } from '../shared/api-client.ts';
import { activationLabel } from '../shared/account-format.ts';
import type { AccountView } from '../shared/api-types.ts';
import type { Toast } from '../shared/toast.ts';
import { ActionRegistry } from './action-registry.ts';
import type { LoginFlows } from './login-flows.ts';

export interface AccountCommandDeps {
  readonly api: ApiClient;
  readonly toast: Toast;
  readonly logins: LoginFlows;
  /** The top bar's working folder ("" = home). */
  readonly workDir: () => string;
  readonly reload: () => Promise<void>;
  readonly openSwitch: (account: AccountView) => void;
  readonly openDelete: (account: AccountView) => void;
  readonly confirm: (question: string) => boolean;
}

export function createAccountCommands(d: AccountCommandDeps): ActionRegistry {
  return (
    new ActionRegistry()
      .register('switch', { requires: 'switch', run: async (a) => d.openSwitch(a) })
      .register('delete', { requires: 'remove', run: async (a) => d.openDelete(a) })
      .register('activate', {
        requires: 'startUsageWindow',
        busyLabel: 'Đang gửi…',
        async run(a) {
          d.toast(`Đang gửi "Hi" bằng ${a.email || 'account'}…`);
          const r = await d.api.startUsageWindow(a.id);
          d.toast(`Đã bắt đầu phiên usage của ${a.email || ''} lúc ${activationLabel(r)} · Claude: ${r.reply}`);
          await d.reload();
        },
      })
      .register('logout', {
        requires: 'logout',
        async run(a) {
          if (!d.confirm('Đăng xuất account này? Account vẫn ở trong dashboard với trạng thái "Mất kết nối".')) return;
          await d.api.logout(a.id);
          d.toast('Đã đăng xuất');
          await d.reload();
        },
      })
      .register('run', {
        requires: 'openTerminal',
        async run(a) {
          const r = await d.api.openTerminal(a.id, 'run', d.workDir());
          d.toast(`Đã mở terminal tại ${r.cwd}`);
        },
      })
      .register('continue', {
        requires: 'continueSession',
        async run(a) {
          const r = await d.api.openTerminal(a.id, 'continue', d.workDir());
          d.toast(`Đã mở terminal tại ${r.cwd}`);
        },
      })
      // Reconnect a previously connected account (credentials gone or another account in the vault)
      .register('login-web', { requires: 'login', run: (a) => d.logins.start(a.id, a.email ?? undefined) })
      .register('login-terminal', {
        requires: 'login',
        async run(a) {
          await d.api.openTerminal(a.id, 'login', d.workDir());
          d.toast('Đã mở terminal — gõ /login rồi bấm Làm mới');
        },
      })
  );
}
