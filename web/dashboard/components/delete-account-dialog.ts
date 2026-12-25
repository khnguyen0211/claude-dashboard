// <delete-account-dialog>: shows the account's key details again, then requires a fresh Windows Hello
// assertion; the server verifies it was made for exactly "delete:<this account>" and is single-use.
import { html, nothing, type TemplateResult } from 'lit';
import { formatTokens, planLabel } from '../../shared/account-format.ts';
import type { ApiClient } from '../../shared/api-client.ts';
import type { AccountView } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { confirmWithPasskey, passkeyErrorMessage, WAITING_FOR_HELLO } from '../../shared/passkey-step-up.ts';
import type { Toast } from '../../shared/toast.ts';
import { stateText, type ProfileRow } from '../account-row-view.ts';
import type { TokenUsageState } from '../dashboard-store.ts';
import { accountProfile } from './account-profile.ts';
import { dialogStatus, type DialogStatus } from '../../shared/dialog-status.ts';
import { plural, tr } from '../../shared/i18n.ts';

export interface DeleteDialogDeps {
  readonly api: ApiClient;
  readonly toast: Toast;
  readonly onDone: (accountId: string) => void;
}

function infoRows(a: AccountView, usage: TokenUsageState | undefined): ProfileRow[] {
  const last30d = usage && !('error' in usage) ? usage.windows.last30d : null;
  const rows: Array<readonly [string, string | null | undefined]> = [
    [tr('Name', 'Tên'), a.displayName],
    ['Email', a.email],
    [tr('Plan', 'Gói'), planLabel(a)],
    [tr('Organization', 'Tổ chức'), a.organizationName],
    [tr('Token vault', 'Kho token'), a.vaultDir],
    [tr('State', 'Trạng thái'), stateText(a)],
    [
      tr('Usage, 30 days', 'Usage 30 ngày'),
      last30d
        ? `${formatTokens(last30d.excludingCacheRead)} tokens · ${tr(plural(last30d.sessions, 'session'), `${last30d.sessions} session`)}`
        : null,
    ],
  ];
  return rows.filter((r): r is ProfileRow => Boolean(r[1]));
}

const READY_STATUS: DialogStatus = { text: tr('This needs Windows Hello (PIN).', 'Thao tác này cần xác thực Windows Hello (PIN).') };

export class DeleteAccountDialog extends WiredElement<DeleteDialogDeps> {
  #account: AccountView | null = null;
  #usage: TokenUsageState | undefined;
  #deleteDir = false;
  #status: DialogStatus = READY_STATUS;
  #busy = false;

  isOpen(): boolean {
    return Boolean(this.querySelector('dialog')?.open);
  }

  async open(account: AccountView, usage: TokenUsageState | undefined): Promise<void> {
    this.#account = account;
    this.#usage = usage;
    this.#deleteDir = false;
    this.#status = READY_STATUS;
    this.requestUpdate();
    await this.updateComplete;
    this.querySelector('dialog')?.showModal();
    this.querySelector<HTMLButtonElement>('#sa-cancel')?.focus(); // default focus on the safe button
  }

  async #confirm(): Promise<void> {
    const account = this.#account;
    if (!account) return;
    const deleteDir = this.#deleteDir;
    this.#busy = true;
    this.#status = { text: WAITING_FOR_HELLO };
    this.requestUpdate();
    try {
      const assertion = await confirmWithPasskey(this.deps.api, 'delete', account.id);
      await this.deps.api.removeAccount(account.id, { deleteDir, assertion });
      this.querySelector('dialog')?.close();
      this.deps.toast(
        deleteDir
          ? tr('Removed the account and its token vault', 'Đã xóa account và kho token')
          : tr('Removed the account from the dashboard', 'Đã gỡ account khỏi dashboard'),
      );
      this.deps.onDone(account.id);
    } catch (err) {
      this.#status = { text: passkeyErrorMessage(err), kind: 'error' };
    } finally {
      this.#busy = false;
      this.requestUpdate();
    }
  }

  protected override render(): TemplateResult | typeof nothing {
    if (!this.wired) return nothing;
    const a = this.#account;
    const warning = this.#deleteDir
      ? tr(
          "Signs out and PERMANENTLY DELETES this account's token vault (its old history was merged into ~/.claude when you switched). This cannot be undone.",
          'Sẽ đăng xuất và XÓA VĨNH VIỄN kho token của account này (lịch sử cũ trong đó đã được gộp vào ~/.claude khi switch). Không thể hoàn tác.',
        )
      : tr(
          'Only removes it from the dashboard. The config folder and the login stay on this machine.',
          'Chỉ gỡ khỏi dashboard. Thư mục config và thông tin đăng nhập vẫn còn trên máy.',
        );
    return html`<dialog id="sensitive-dialog" class="modal is-danger" aria-labelledby="sa-title" @close=${() => (this.#account = null)}>
      <h2 id="sa-title">${tr('Remove account', 'Xóa account')}</h2>
      <p class="meta">${tr('Check that this is the account you want to remove:', 'Kiểm tra kỹ đây đúng là account bạn muốn xóa:')}</p>
      <div class="sa-info" id="sa-info">${a ? accountProfile(infoRows(a, this.#usage)) : nothing}</div>
      <label class="check-row">
        <input
          type="checkbox"
          id="sa-delete-dir"
          .checked=${this.#deleteDir}
          @change=${(e: Event) => {
            this.#deleteDir = (e.target as HTMLInputElement).checked;
            this.requestUpdate();
          }}
        />
        <span>${tr('Delete the token vault too', 'Xóa luôn kho token')} <code id="sa-dir-path">${a?.vaultDir ?? ''}</code></span>
      </label>
      <p class="sa-warning" id="sa-delete-warning">${warning}</p>
      ${dialogStatus('sa-status', this.#status)}
      <div class="modal-actions">
        <button class="btn" type="button" id="sa-cancel" @click=${() => this.querySelector('dialog')?.close()}>
          ${tr('Cancel', 'Hủy')}
        </button>
        <button class="btn danger" type="button" id="sa-confirm" ?disabled=${this.#busy} @click=${() => void this.#confirm()}>
          ${tr('Verify passkey & remove', 'Xác thực passkey & Xóa')}
        </button>
      </div>
    </dialog>`;
  }
}

customElements.define('delete-account-dialog', DeleteAccountDialog);
