// Web login per account: start `claude auth login` on the server, poll its status, forward a pasted
// code. The state lives in the store (not the DOM), so re-renders never lose a login in progress.
import type { ApiClient } from '../shared/api-client.ts';
import { withEntry, withoutEntry } from '../shared/store.ts';
import { errorMessage, type Toast } from '../shared/toast.ts';
import type { DashboardStore } from './dashboard-store.ts';
import { tr } from '../shared/i18n.ts';

const POLL_MS = 2000;
/** Questions in a row that get no answer before the login is given up (a restart of the server takes a few seconds). */
const MAX_UNANSWERED = 3;

/** One login being followed: an answer counts only while it is still the one of its account. */
interface Watch {
  readonly timer: ReturnType<typeof setInterval>;
  unanswered: number;
}

export interface LoginFlowsDeps {
  readonly api: ApiClient;
  readonly store: DashboardStore;
  readonly toast: Toast;
  /** A login finished successfully. */
  readonly onDone: (accountId: string) => void | Promise<void>;
}

export class LoginFlows {
  readonly #deps: LoginFlowsDeps;
  readonly #watches = new Map<string, Watch>();

  constructor(deps: LoginFlowsDeps) {
    this.#deps = deps;
  }

  /** True while a login waits for the browser (auto refresh must not disturb it). */
  hasActive(): boolean {
    return [...this.#deps.store.state.logins.values()].some((s) => s.status === 'waiting');
  }

  async start(id: string, email: string | undefined): Promise<void> {
    const s = await this.#deps.api.startLogin(id, email || undefined);
    this.#set(id, { status: 'waiting', url: s.url ?? null, error: null });
    this.#stopPolling(id);
    this.#watches.set(id, { timer: setInterval(() => void this.#poll(id), POLL_MS), unanswered: 0 });
  }

  async submitCode(id: string, code: string): Promise<void> {
    await this.#deps.api.submitLoginCode(id, code);
    this.#deps.toast(tr('Code sent, verifying…', 'Đã gửi code, đang xác thực…'));
  }

  async cancel(id: string): Promise<void> {
    try {
      await this.#deps.api.cancelLogin(id);
    } finally {
      this.dismiss(id);
    }
  }

  /** Forget a finished or failed login (its panel disappears). */
  dismiss(id: string): void {
    this.#stopPolling(id);
    this.#deps.store.update(({ logins }) => ({ logins: withoutEntry(logins, id) }));
  }

  async #poll(id: string): Promise<void> {
    const watch = this.#watches.get(id);
    if (!watch) return;
    const isOver = () => this.#watches.get(id) !== watch; // cancelled, or another attempt began, while the answer was on its way
    try {
      const s = await this.#deps.api.loginStatus(id);
      if (isOver()) return;
      watch.unanswered = 0;
      if (s.status === 'success') {
        this.dismiss(id);
        this.#deps.toast(tr('Logged in', 'Đăng nhập thành công'));
        void this.#deps.onDone(id);
      } else if (s.status === 'waiting') {
        const url = s.url ?? null;
        if (this.#deps.store.state.logins.get(id)?.url !== url) this.#set(id, { status: 'waiting', url, error: null });
      } else {
        this.#fail(id, s.error || tr('The sign-in was interrupted. Try again.', 'Đăng nhập bị ngắt giữa chừng. Hãy thử lại.'));
      }
    } catch (err) {
      if (!isOver() && ++watch.unanswered >= MAX_UNANSWERED) this.#fail(id, errorMessage(err));
    }
  }

  #fail(id: string, error: string): void {
    this.#stopPolling(id);
    this.#set(id, { status: 'failed', url: null, error });
  }

  #set(id: string, panel: { status: 'waiting' | 'failed'; url: string | null; error: string | null }): void {
    this.#deps.store.update(({ logins }) => ({ logins: withEntry(logins, id, panel) }));
  }

  #stopPolling(id: string): void {
    clearInterval(this.#watches.get(id)?.timer);
    this.#watches.delete(id);
  }
}
