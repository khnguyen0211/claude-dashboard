// <turn-branch-dialog>: "⑂ Rẽ nhánh từ đây" asks first (plans/09 §4.6): which turns the new conversation keeps and which
// it leaves out, that the original stays as it is, and what a branch does NOT do (the code on disk does not go back, the
// project's memory is shared, its first prompt re-reads the context). Opens from the page store's `branching`.
import { html, type TemplateResult } from 'lit';
import { WiredElement } from '../../../shared/light-element.ts';
import { StoreController } from '../../../shared/store.ts';
import type { DetailState, DetailStore, TurnBranchQuestion } from '../../detail-store.ts';
import { turnBranchSummary } from '../turn-view.ts';

export interface TurnBranchDialogDeps {
  readonly store: DetailStore;
  readonly confirm: (question: TurnBranchQuestion) => void;
  readonly dismiss: () => void;
}

export class TurnBranchDialog extends WiredElement<TurnBranchDialogDeps> {
  #view: StoreController<DetailState> | null = null;

  protected override wire(deps: TurnBranchDialogDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  isOpen(): boolean {
    return Boolean(this.querySelector('dialog')?.open);
  }

  protected override updated(): void {
    const dialog = this.querySelector('dialog');
    const q = this.#view?.state.conversations.branching;
    if (dialog && q && !dialog.open) dialog.showModal();
    if (dialog && !q && dialog.open) dialog.close();
  }

  protected override render(): TemplateResult {
    const q = this.#view?.state.conversations.branching;
    const s = q ? turnBranchSummary(q) : null;
    return html`<dialog class="modal" id="turn-branch-dialog" aria-labelledby="tb-title" @close=${() => this.deps.dismiss()}>
      <h2 id="tb-title">${s?.title ?? ''}</h2>
      <p>${s?.keeps ?? ''}</p>
      <ul class="muted tb-notes">
        <li>Code trên máy <b>không</b> quay lại lượt này; memory của project dùng chung.</li>
        <li>
          Prompt đầu trong nhánh phải đọc lại context${q?.compacted ? ' (bản tóm tắt của Claude Code)' : ''}: cache guard có thể chặn một
          lần.
        </li>
      </ul>
      <div class="modal-actions">
        <button class="btn ghost" type="button" data-cmd="cancel" @click=${() => this.deps.dismiss()}>Huỷ</button>
        <button class="btn primary" type="button" data-cmd="turn-branch-confirm" @click=${() => q && this.deps.confirm(q)}>
          ⑂ Rẽ nhánh và mở
        </button>
      </div>
    </dialog>`;
  }
}

customElements.define('turn-branch-dialog', TurnBranchDialog);
