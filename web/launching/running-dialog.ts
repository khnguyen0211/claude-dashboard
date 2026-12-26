// <running-dialog>: "Resume" a conversation that Claude Code is already running (the server answered
// CONVERSATION_RUNNING / CONVERSATION_RUNNING_BACKGROUND; decision 38). In a terminal: Cancel / Open anyway / ⑂ Open a copy
// (two windows writing one conversation interleave their messages). In the background: Cancel / ⑂ Open a copy only (Claude
// Code refuses to resume a running background session). Opens from the page store's `asking`, closes when it clears.
import { html, nothing, type TemplateResult } from 'lit';
import type { IfRunning } from '../../../shared/api-types.ts';
import { WiredElement } from '../../../shared/light-element.ts';
import { StoreController } from '../../../shared/store.ts';
import type { DetailState, DetailStore, RunningQuestion } from '../../detail-store.ts';
import { tr } from '../../../shared/i18n.ts';

export interface RunningDialogDeps {
  readonly store: DetailStore;
  readonly answer: (question: RunningQuestion, ifRunning: IfRunning) => void;
  readonly dismiss: () => void;
}

export class RunningDialog extends WiredElement<RunningDialogDeps> {
  #view: StoreController<DetailState> | null = null;

  protected override wire(deps: RunningDialogDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  isOpen(): boolean {
    return Boolean(this.querySelector('dialog')?.open);
  }

  protected override updated(): void {
    const dialog = this.querySelector('dialog');
    const asking = this.#view?.state.conversations.asking;
    if (dialog && asking && !dialog.open) dialog.showModal();
    if (dialog && !asking && dialog.open) dialog.close();
  }

  protected override render(): TemplateResult | typeof nothing {
    const q = this.#view?.state.conversations.asking;
    const answer = (ifRunning: IfRunning) => q && this.deps.answer(q, ifRunning);
    return html`<dialog class="modal" id="running-dialog" aria-labelledby="rd-title" @close=${() => this.deps.dismiss()}>
      <h2 id="rd-title">
        ${q?.background ? tr('The conversation is running in the background', 'Conversation đang chạy nền') : tr('The conversation is running in another terminal', 'Conversation đang chạy ở terminal khác')}
      </h2>
      <p class="muted">
        ${
          q?.background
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
        <button class="btn ghost" type="button" data-cmd="cancel" @click=${() => this.deps.dismiss()}>${tr('Cancel', 'Huỷ')}</button>
        ${q?.background ? nothing : html`<button class="btn" type="button" data-cmd="open" @click=${() => answer('open')}>${tr('Open anyway', 'Vẫn mở')}</button>`}
        <button class="btn primary" type="button" data-cmd="fork" @click=${() => answer('fork')}>
          ${tr('⑂ Open a copy', '⑂ Mở bản sao')}
        </button>
      </div>
    </dialog>`;
  }
}

customElements.define('running-dialog', RunningDialog);
