// <switch-account-dialog>: "Dùng account này" shows every Claude Code process the switch will close
// (owner's decision: a switch closes all of them), then switches with exactly that confirmed list.
// If a new session appeared meanwhile the server answers 409 with the fresh list: shown again.
import { html, nothing, type TemplateResult } from 'lit';
import { ApiError, type ApiClient } from '../../shared/api-client.ts';
import type { AccountView, ClaudeSession } from '../../shared/api-types.ts';
import { WiredElement } from '../../shared/light-element.ts';
import { errorMessage, type Toast } from '../../shared/toast.ts';
import { sessionRows } from '../session-list-view.ts';
import { dialogStatus, type DialogStatus } from '../../shared/dialog-status.ts';
import { tr } from '../../shared/i18n.ts';

export interface SwitchDialogDeps {
  readonly api: ApiClient;
  readonly toast: Toast;
  readonly onDone: () => void;
  /** What the page adds under the title ("Hải đăng": the two accounts side by side). */
  readonly note?: (to: AccountView) => TemplateResult | typeof nothing;
}

function sessionList(sessions: readonly ClaudeSession[]): TemplateResult {
  if (!sessions.length)
    return html`<p class="meta">${tr('No Claude Code session is running.', 'Không có session Claude Code nào đang chạy.')}</p>`;
  return html`<ul class="session-list">
    ${sessionRows(sessions).map(
      (s) =>
        html`<li>
          <span class="session-title"
            >${s.title}${s.isAncestor ? html` <span class="badge warn">${tr('runs this dashboard', 'chứa dashboard này')}</span>` : nothing}</span
          ><code class="session-where">${s.where}</code>
        </li>`,
    )}
  </ul>`;
}

export class SwitchAccountDialog extends WiredElement<SwitchDialogDeps> {
  #account: AccountView | null = null;
  /** null while the preview loads. */
  #sessions: ClaudeSession[] | null = null;
  #status: DialogStatus = { text: '' };
  #busy = false;

  isOpen(): boolean {
    return Boolean(this.querySelector('dialog')?.open);
  }

  async open(account: AccountView): Promise<void> {
    this.#account = account;
    this.#sessions = null;
    this.#status = { text: '' };
    this.#busy = true;
    await this.#show();
    try {
      this.#sessions = (await this.deps.api.switchPreview(account.id)).sessions;
      this.#busy = false;
    } catch (err) {
      this.#status = { text: errorMessage(err), kind: 'error' };
    }
    this.requestUpdate();
  }

  async #show(): Promise<void> {
    this.requestUpdate();
    await this.updateComplete;
    this.querySelector('dialog')?.showModal();
  }

  async #confirm(): Promise<void> {
    const account = this.#account;
    if (!account || !this.#sessions) return;
    this.#busy = true;
    this.#status = { text: tr('Switching…', 'Đang chuyển…') };
    this.requestUpdate();
    try {
      const r = await this.deps.api.switchTo(
        account.id,
        this.#sessions.map((s) => s.pid),
      );
      this.querySelector('dialog')?.close();
      this.deps.toast(
        tr(
          `Switched to ${account.email || ''}${r.stopped ? tr(` · closed ${r.stopped} processes`, ` · đóng ${r.stopped} tiến trình`) : ''}`,
          `Đã chuyển sang ${account.email || ''}${r.stopped ? tr(` · closed ${r.stopped} processes`, ` · đóng ${r.stopped} tiến trình`) : ''}`,
        ),
      );
      this.deps.onDone();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.sessions) this.#sessions = err.sessions;
      this.#status = { text: errorMessage(err), kind: 'error' };
    } finally {
      this.#busy = false;
      this.requestUpdate();
    }
  }

  protected override render(): TemplateResult | typeof nothing {
    if (!this.wired) return nothing;
    const sessions = this.#sessions;
    const summary = !sessions
      ? tr('Checking which Claude Code sessions are running…', 'Đang kiểm tra session Claude Code đang chạy…')
      : sessions.length
        ? html`${tr('Will close', 'Sẽ đóng')} ${sessions.length}
            ${tr('Claude Code processes (open a conversation again with', 'tiến trình Claude Code (mở lại conversation bằng')}
            <code>claude --continue</code>):`
        : tr('Nothing to close.', 'Không có gì cần đóng.');
    return html`<dialog id="switch-dialog" class="modal" aria-labelledby="sw-title" @close=${() => (this.#account = null)}>
      <h2 id="sw-title">
        ${tr('Switch the machine to', 'Chuyển cả máy sang')} <span id="sw-email">${this.#account?.email || this.#account?.id || ''}</span>?
      </h2>
      <p class="meta">
        ${tr('Every terminal, VS Code and new session will use this account until the next switch.', 'Mọi terminal, VS Code và session mới sẽ dùng account này tới lần chuyển sau.')}
      </p>
      ${this.#account ? (this.deps.note?.(this.#account) ?? nothing) : nothing}
      <p class="sw-summary" id="sw-summary">${summary}</p>
      <div id="sw-sessions">${sessions ? sessionList(sessions) : nothing}</div>
      ${dialogStatus('sw-status', this.#status)}
      <div class="modal-actions">
        <button class="btn" type="button" id="sw-cancel" @click=${() => this.querySelector('dialog')?.close()}>
          ${tr('Cancel', 'Hủy')}
        </button>
        <button class="btn primary" type="button" id="sw-confirm" ?disabled=${this.#busy || !sessions} @click=${() => void this.#confirm()}>
          ${tr('Close them and switch', 'Đóng hết & chuyển')}
        </button>
      </div>
    </dialog>`;
  }
}

customElements.define('switch-account-dialog', SwitchAccountDialog);
