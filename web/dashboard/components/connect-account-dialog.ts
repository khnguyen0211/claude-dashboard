// <connect-account-dialog>: an account only enters the dashboard after it has connected to Claude AND
// the owner presses "Lưu". Login needs a config dir, so a hidden *draft* is created when login starts;
// closing the popup discards it (the server deletes the draft dir), "Lưu" commits it.
import { html, nothing, type TemplateResult } from 'lit';
import { planLabel } from '../../shared/account-format.ts';
import type { ApiClient } from '../../shared/api-client.ts';
import type { AccountView } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { StoreController } from '../../shared/store.ts';
import { errorMessage, type Toast } from '../../shared/toast.ts';
import type { DashboardState, DashboardStore } from '../dashboard-store.ts';
import type { LoginFlows } from '../login-flows.ts';
import { accountProfile } from './account-profile.ts';
import { dialogStatus, type DialogStatus } from '../../shared/dialog-status.ts';
import { loginPanel, type LoginPanelActions } from './login-panel.ts';

export interface ConnectDialogDeps {
  readonly api: ApiClient;
  readonly store: DashboardStore;
  readonly toast: Toast;
  readonly logins: LoginFlows;
  readonly onSaved: (accountId: string) => void;
}

const START_STATUS: DialogStatus = { text: 'Đăng nhập Claude để kết nối. Nút Lưu chỉ mở khi kết nối thành công.' };

export class ConnectAccountDialog extends WiredElement<ConnectDialogDeps> {
  #view: StoreController<DashboardState> | null = null;
  #draftId: string | null = null;
  #profile: AccountView | null = null;
  #status: DialogStatus = START_STATUS;
  #loginButton: string | null = 'Đăng nhập Claude'; // null = hidden
  #canSave = false;
  #busy = false;

  protected override wire(deps: ConnectDialogDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  isOpen(): boolean {
    return Boolean(this.querySelector('dialog')?.open);
  }

  async open(): Promise<void> {
    this.#draftId = null;
    this.#profile = null;
    this.#status = START_STATUS;
    this.#loginButton = 'Đăng nhập Claude';
    this.#canSave = false;
    this.requestUpdate();
    await this.updateComplete;
    this.querySelector<HTMLInputElement>('#connect-email')!.value = '';
    this.querySelector('dialog')?.showModal();
    this.querySelector<HTMLInputElement>('#connect-email')?.focus();
  }

  /** A login finished: true when it was this popup's draft (the popup takes over). */
  async onLoginDone(id: string): Promise<boolean> {
    if (id !== this.#draftId) return false;
    await this.#guarded(async () => {
      const s = await this.deps.api.accountStatus(id);
      if (!s.connected) {
        this.#show({ text: 'Đăng nhập xong nhưng chưa đọc được hồ sơ Claude. Thử lại.', kind: 'error' }, 'Đăng nhập Claude');
        return;
      }
      this.#profile = s;
      const duplicate = (this.deps.store.state.accounts ?? []).find((a) => a.accountUuid === s.accountUuid);
      if (duplicate) {
        const text = html`Account <b>${s.email}</b> đã có trong dashboard — không thể thêm trùng.`;
        this.#show({ text, kind: 'error' }, 'Đăng nhập account khác');
        return;
      }
      this.#canSave = true;
      this.#show({ text: '✓ Kết nối thành công. Kiểm tra thông tin rồi bấm Lưu.', kind: 'ok' }, null);
    });
    return true;
  }

  #show(status: DialogStatus, loginButton: string | null): void {
    this.#status = status;
    this.#loginButton = loginButton;
    this.requestUpdate();
  }

  async #guarded(work: () => Promise<void>): Promise<void> {
    if (this.#busy) return;
    this.#busy = true;
    try {
      await work();
    } catch (err) {
      this.#show({ text: errorMessage(err), kind: 'error' }, this.#loginButton);
    } finally {
      this.#busy = false;
    }
  }

  async #startLogin(): Promise<void> {
    this.#draftId ??= (await this.deps.api.startDraft()).id;
    this.#show({ text: '' }, null);
    const email = this.querySelector<HTMLInputElement>('#connect-email')?.value.trim();
    await this.deps.logins.start(this.#draftId, email);
  }

  async #save(): Promise<void> {
    if (!this.#draftId) return;
    const s = await this.deps.api.commitDraft(this.#draftId);
    this.#draftId = null; // committed: closing must not discard it
    this.querySelector('dialog')?.close();
    this.deps.toast(`Đã thêm ${s.email}`);
    this.deps.onSaved(s.id);
  }

  /** Esc, Hủy, or close after saving: a draft still here is discarded. */
  async #discard(): Promise<void> {
    const id = this.#draftId;
    if (!id) return;
    this.#draftId = null;
    await this.deps.logins.cancel(id).catch(() => {});
    await this.deps.api.discardDraft(id).catch(() => {});
  }

  /** The login box's buttons inside the popup: same actions, then allow a retry. */
  #loginActions(): LoginPanelActions {
    const retry = () => this.#show(this.#status, this.#loginButton ?? 'Đăng nhập Claude');
    const logins = this.deps.logins;
    return {
      submitCode: (id, code) => void this.#guarded(() => logins.submitCode(id, code)),
      cancel: (id) => void this.#guarded(async () => (await logins.cancel(id), retry())),
      dismiss: (id) => (logins.dismiss(id), retry()),
    };
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const p = this.#profile;
    const draft = this.#draftId;
    const rows: Array<readonly [string, string]> = p
      ? [
          ['Tên', p.displayName || '—'],
          ['Email', p.email ?? ''],
          ['Gói', planLabel(p) || '—'],
          ...(p.organizationName ? [['Tổ chức', p.organizationName] as const] : []),
        ]
      : [];
    return html`<dialog id="connect-dialog" class="modal" aria-labelledby="connect-title" @close=${() => void this.#discard()}>
      <h2 id="connect-title">Kết nối account Claude</h2>
      <p class="meta">
        Tên, email, gói được lấy từ hồ sơ Claude sau khi đăng nhập. Account chỉ xuất hiện trong dashboard khi đã kết nối và bấm Lưu.
      </p>
      <label class="field"
        >Email <span class="muted">(không bắt buộc — điền sẵn ở trang đăng nhập Claude)</span>
        <input id="connect-email" type="email" placeholder="you@example.com" autocomplete="email" />
      </label>
      <div class="connect-login" id="connect-login-area">
        <div class="connect-login-head">
          <strong>Kết nối</strong>
          <button
            class="btn primary"
            type="button"
            id="connect-login-btn"
            ?hidden=${this.#loginButton === null}
            @click=${() => void this.#guarded(() => this.#startLogin())}
          >
            ${this.#loginButton ?? ''}
          </button>
        </div>
        ${dialogStatus('connect-status', this.#status)}
        <div class="slot" id=${draft ? `login-${draft}` : nothing}>
          ${draft ? loginPanel(draft, state.logins.get(draft), this.#loginActions()) : nothing}
        </div>
        <div class="sa-info connect-profile" id="connect-profile" ?hidden=${!p}>${p ? accountProfile(rows) : nothing}</div>
      </div>
      <div class="modal-actions">
        <button class="btn" type="button" id="connect-cancel" @click=${() => this.querySelector('dialog')?.close()}>Hủy</button>
        <button
          class="btn primary"
          type="button"
          id="connect-save"
          ?disabled=${!this.#canSave}
          @click=${() => void this.#guarded(() => this.#save())}
        >
          Lưu
        </button>
      </div>
    </dialog>`;
  }
}

customElements.define('connect-account-dialog', ConnectAccountDialog);
