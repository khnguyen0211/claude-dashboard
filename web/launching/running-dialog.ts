// <running-dialog>: "Resume" a conversation that Claude Code is already running (the server answered
// CONVERSATION_RUNNING / CONVERSATION_RUNNING_BACKGROUND; decision 38). In a terminal: Cancel / Open anyway / ⑂ Open a copy
// (two windows writing one conversation interleave their messages). In the background: Cancel / ⑂ Open a copy only (Claude
// Code refuses to resume a running background session). `ask` resolves with the owner's answer.
import { html, nothing, type TemplateResult } from 'lit';
import type { IfRunning } from '../shared/api-types.ts';
import { tr } from '../shared/i18n.ts';
import { LightElement } from '../shared/light-element.ts';

export class RunningDialog extends LightElement {
  #background = false;
  #answer: ((answer: IfRunning | null) => void) | null = null;

  isOpen(): boolean {
    return Boolean(this.querySelector('dialog')?.open);
  }

  /** null = cancelled. The `close` event of an older question comes when the next one is open already: it says nothing about that one. */
  async ask(where: 'terminal' | 'background'): Promise<IfRunning | null> {
    this.#close(null); // one question at a time: the older one counts as cancelled
    this.#background = where === 'background';
    const answered = new Promise<IfRunning | null>((resolve) => (this.#answer = resolve));
    this.requestUpdate();
    await this.updateComplete;
    this.querySelector('dialog')?.showModal();
    return answered;
  }

  #close(answer: IfRunning | null): void {
    const resolve = this.#answer;
    this.#answer = null; // before close(): its event must not answer "cancelled"
    this.querySelector('dialog')?.close();
    resolve?.(answer);
  }

  protected override render(): TemplateResult {
    const background = this.#background;
    return html`<dialog class="modal" id="running-dialog" aria-labelledby="rd-title" @close=${() => !this.isOpen() && this.#close(null)}>
      <h2 id="rd-title">
        ${background ? tr('The conversation is running in the background', 'Conversation đang chạy nền') : tr('The conversation is running in another terminal', 'Conversation đang chạy ở terminal khác')}
      </h2>
      <p class="muted">
        ${
          background
            ? tr(
                'Claude Code cannot reopen a session that runs in the background. Open a copy to go on without touching the running one.',
                'Claude Code không mở lại được session đang chạy nền. Mở bản sao để làm tiếp mà không đụng bản đang chạy.',
              )
            : tr(
                'Opening it again makes two windows write into one conversation. Open a copy to go on without touching the running one.',
                'Mở thêm thì hai cửa sổ cùng ghi vào một conversation. Mở bản sao để làm tiếp mà không đụng bản đang chạy.',
              )
        }
      </p>
      <div class="modal-actions">
        <button class="btn ghost" type="button" data-cmd="cancel" @click=${() => this.#close(null)}>${tr('Cancel', 'Huỷ')}</button>
        ${background ? nothing : html`<button class="btn" type="button" data-cmd="open" @click=${() => this.#close('open')}>${tr('Open anyway', 'Vẫn mở')}</button>`}
        <button class="btn primary" type="button" data-cmd="fork" @click=${() => this.#close('fork')}>
          ${tr('⑂ Open a copy', '⑂ Mở bản sao')}
        </button>
      </div>
    </dialog>`;
  }
}

customElements.define('running-dialog', RunningDialog);
