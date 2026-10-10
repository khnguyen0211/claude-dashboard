// Web login per account: start `claude auth login` on the server, poll its status, forward a pasted
// code. The state lives in the store (not the DOM), so re-renders never lose a login in progress.
import type { ApiClient } from '../shared/api-client.ts';
import { withEntry, withoutEntry } from '../shared/store.ts';
import { errorMessage, type Toast } from '../shared/toast.ts';
import type { DashboardStore } from './dashboard-store.ts';

const POLL_MS = 2000;

export interface LoginFlowsDeps {
  readonly api: ApiClient;
  readonly store: DashboardStore;
  readonly toast: Toast;
  /** A login finished successfully. */
  readonly onDone: (accountId: string) => void | Promise<void>;
}

export class LoginFlows {
  readonly #d: LoginFlowsDeps;
  readonly #timers = new Map<string, ReturnType<typeof setInterval>>();

  constructor(deps: LoginFlowsDeps) {
    this.#d = deps;
  }

  /** True while a login waits for the browser (auto refresh must not disturb it). */
  hasActive(): boolean {
    return [...this.#d.store.state.logins.values()].some((s) => s.status === 'waiting');
  }

  async start(id: string, email: string | undefined): Promise<void> {
    const s = await this.#d.api.startLogin(id, email || undefined);
    this.#set(id, { status: 'waiting', url: s.url ?? null, error: null });
    this.#stopPolling(id);
    this.#timers.set(
      id,
      setInterval(() => void this.#poll(id), POLL_MS),
    );
  }

  async submitCode(id: string, code: string): Promise<void> {
    await this.#d.api.submitLoginCode(id, code);
    this.#d.toast('Đã gửi code, đang xác thực…');
  }

  async cancel(id: string): Promise<void> {
    try {
      await this.#d.api.cancelLogin(id);
    } finally {
      this.dismiss(id);
    }
  }

  /** Forget a finished or failed login (its panel disappears). */
  dismiss(id: string): void {
    this.#stopPolling(id);
    this.#d.store.update(({ logins }) => ({ logins: withoutEntry(logins, id) }));
  }

  async #poll(id: string): Promise<void> {
    try {
      const s = await this.#d.api.loginStatus(id);
      if (s.status === 'success') {
        this.dismiss(id);
        this.#d.toast('Đăng nhập thành công');
        void this.#d.onDone(id);
      } else if (s.status === 'waiting') {
        const url = s.url ?? null;
        if (this.#d.store.state.logins.get(id)?.url !== url) this.#set(id, { status: 'waiting', url, error: null });
      } else {
        this.#fail(id, s.error || s.status);
      }
    } catch (err) {
      this.#fail(id, errorMessage(err));
    }
  }

  #fail(id: string, error: string): void {
    this.#stopPolling(id);
    this.#set(id, { status: 'failed', url: null, error });
  }

  #set(id: string, panel: { status: 'waiting' | 'failed'; url: string | null; error: string | null }): void {
    this.#d.store.update(({ logins }) => ({ logins: withEntry(logins, id, panel) }));
  }

  #stopPolling(id: string): void {
    clearInterval(this.#timers.get(id));
    this.#timers.delete(id);
  }
}
