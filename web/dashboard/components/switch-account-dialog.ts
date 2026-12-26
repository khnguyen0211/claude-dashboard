// <switch-account-dialog>: "Use this account" shows every Claude Code process the switch will close
// (owner's decision: a switch closes all of them), then switches with exactly that confirmed list.
// If a new session appeared meanwhile the server answers 409 with the fresh list: shown again. A program called like Claude Code
// that is not recognised is listed apart with its place; it is closed only when the owner ticks it (decision 97).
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
  /** What the page adds under the title (the two accounts side by side). */
  readonly note?: (to: AccountView) => TemplateResult | typeof nothing;
}

/** What is not recognised: where it is, and whether to close it too. */
function strangerList(
  strangers: readonly ClaudeSession[],
  ticked: ReadonlySet<number>,
  tick: (pid: number, on: boolean) => void,
): TemplateResult {
  return html`<p class="sw-summary" id="sw-strangers-note">
      ${tr(
        'Not recognised as Claude Code. Tick what is: left open, it would go on with the old account.',
        'Không nhận ra là Claude Code. Tích vào cái nào đúng là Claude Code: để mở, nó sẽ chạy tiếp bằng account cũ.',
      )}
    </p>
    <div id="sw-strangers">
      ${strangers.map(
        (s) =>
          html`<label class="check-row"
            ><input
              type="checkbox"
              data-pid=${s.pid}
              .checked=${ticked.has(s.pid)}
              @change=${(e: Event) => tick(s.pid, (e.target as HTMLInputElement).checked)}
            /><span>${tr('Close it too', 'Đóng cùng')} <code>${s.commandLine}</code></span></label
          >`,
      )}
    </div>`;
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
  /** Pids of programs that are not recognised and that the owner wants closed. */
  #ticked: ReadonlySet<number> = new Set();

  isOpen(): boolean {
    return Boolean(this.querySelector('dialog')?.open);
  }

  async open(account: AccountView): Promise<void> {
    this.#account = account;
    this.#sessions = null;
    this.#ticked = new Set();
    this.#status = { text: '' };
    this.#busy = true;
    await this.#show();
    try {
      this.#sessions = [...(await this.deps.api.switchPreview(account.id)).sessions];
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

  #tick(pid: number, on: boolean): void {
    const ticked = new Set(this.#ticked);
    if (on) ticked.add(pid);
    else ticked.delete(pid);
    this.#ticked = ticked;
    this.requestUpdate();
  }

  async #confirm(): Promise<void> {
    const account = this.#account;
    if (!account || !this.#sessions) return;
    this.#busy = true;
    this.#status = { text: tr('Switching…', 'Đang chuyển…') };
    this.requestUpdate();
    try {
      const closes = (s: ClaudeSession) => s.recognised || this.#ticked.has(s.pid);
      const pids = (list: readonly ClaudeSession[]) => list.map((s) => s.pid);
      const r = await this.deps.api.switchTo(
        account.id,
        pids(this.#sessions.filter(closes)),
        pids(this.#sessions.filter((s) => !closes(s))),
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
    const sessions = this.#sessions?.filter((s) => s.recognised) ?? null;
    const strangers = this.#sessions?.filter((s) => !s.recognised) ?? [];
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
      ${strangers.length ? strangerList(strangers, this.#ticked, (pid, on) => this.#tick(pid, on)) : nothing}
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
