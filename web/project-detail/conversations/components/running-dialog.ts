// <running-dialog>: "Tiếp tục" a conversation that Claude Code is already running (the server answered
// CONVERSATION_RUNNING / CONVERSATION_RUNNING_BACKGROUND; decision 38). In a terminal: Huỷ / Vẫn mở / ⑂ Mở bản sao
// (two windows writing one conversation interleave their messages). In the background: Huỷ / ⑂ Mở bản sao only (Claude
// Code refuses to resume a running background session). Opens from the page store's `asking`, closes when it clears.
import { html, nothing, type TemplateResult } from 'lit';
import type { IfRunning } from '../../../shared/api-types.ts';
import { WiredElement } from '../../../shared/light-element.ts';
import { StoreController } from '../../../shared/store.ts';
import type { DetailState, DetailStore, RunningQuestion } from '../../detail-store.ts';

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
      <h2 id="rd-title">${q?.background ? 'Conversation đang chạy nền' : 'Conversation đang chạy ở terminal khác'}</h2>
      <p class="muted">
        ${
          q?.background
            ? 'Claude Code không mở lại được session đang chạy nền. Mở bản sao để làm tiếp mà không đụng bản đang chạy.'
            : 'Mở thêm thì hai cửa sổ cùng ghi vào một conversation. Mở bản sao để làm tiếp mà không đụng bản đang chạy.'
        }
      </p>
      <div class="modal-actions">
        <button class="btn ghost" type="button" data-cmd="cancel" @click=${() => this.deps.dismiss()}>Huỷ</button>
        ${q?.background ? nothing : html`<button class="btn" type="button" data-cmd="open" @click=${() => answer('open')}>Vẫn mở</button>`}
        <button class="btn primary" type="button" data-cmd="fork" @click=${() => answer('fork')}>⑂ Mở bản sao</button>
      </div>
    </dialog>`;
  }
}

customElements.define('running-dialog', RunningDialog);
