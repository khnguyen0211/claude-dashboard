// <conversation-pane>: right side of the Conversations tab (mockups/project-detail-v4.html) — the chosen
// conversation: its title, one line of facts ("Đang chạy" · time · turns · branch · sub-folder · source), and the
// owner's marks (★, hide) from allowedActions only. Reading its turns and Tiếp tục / Bản sao come with plan 05
// Phase 2. Nothing in the project yet: Claude Code never ran here, "▶ Mở Claude" opens a first conversation.
import { html, nothing, type TemplateResult } from 'lit';
import type { ConversationView, ProjectView } from '../../../shared/api-types.ts';
import { WiredElement } from '../../../shared/light-element.ts';
import { canProject, lastUsedLabel } from '../../../shared/project-format.ts';
import { StoreController } from '../../../shared/store.ts';
import type { ProjectsState, ProjectsStore } from '../../../projects/projects-store.ts';
import type { DetailState, DetailStore } from '../../detail-store.ts';
import type { ConversationsData } from '../conversations-data.ts';
import { conversationLabel, rowMeta, sourceLabel } from '../conversation-row-view.ts';

export interface ConversationPaneDeps {
  readonly store: DetailStore;
  readonly data: ConversationsData;
  readonly projects: ProjectsStore;
  readonly launchNew: (p: ProjectView) => void;
  readonly toast: (message: string) => void;
}

export class ConversationPane extends WiredElement<ConversationPaneDeps> {
  #view: StoreController<DetailState> | null = null;
  #projects: StoreController<ProjectsState> | null = null;

  protected override wire(deps: ConversationPaneDeps): void {
    this.#view = new StoreController(this, deps.store);
    this.#projects = new StoreController(this, deps.projects);
  }

  async #mark(c: ConversationView, change: { starred?: boolean; hidden?: boolean }): Promise<void> {
    const error = await this.deps.data.mark(c.sessionId, change);
    if (error) this.deps.toast(error);
    else if (change.hidden !== undefined) this.deps.toast(change.hidden ? 'Đã ẩn (gõ ẩn: trong ô tìm để xem lại)' : 'Đã bỏ ẩn');
  }

  #head(c: ConversationView, busy: boolean): TemplateResult {
    const can = (a: 'star' | 'hide') => c.allowedActions.includes(a);
    const source = sourceLabel(c);
    return html`<div class="vhead">
      <div class="vtitle">
        <span class="t one-line" title=${conversationLabel(c)}>${conversationLabel(c)}</span>
        <span class="s one-line"
          >${c.running ? html`<span class="p-run">Đang chạy</span> · ` : nothing}${rowMeta(c)}${source ? ` · ${source}` : ''}</span
        >
      </div>
      <div class="acts">
        ${
          can('hide')
            ? html`<button
                class="btn sm"
                type="button"
                data-cmd="hide"
                ?disabled=${busy}
                @click=${() => void this.#mark(c, { hidden: !c.hidden })}
              >
                ${c.hidden ? 'Bỏ ẩn' : 'Ẩn'}
              </button>`
            : nothing
        }
        ${
          can('star')
            ? html`<button
                class="btn icon star-btn"
                type="button"
                data-cmd="star"
                aria-pressed=${String(c.starred)}
                title=${c.starred ? 'Bỏ đánh dấu' : 'Đánh dấu'}
                aria-label=${c.starred ? 'Bỏ đánh dấu' : 'Đánh dấu'}
                ?disabled=${busy}
                @click=${() => void this.#mark(c, { starred: !c.starred })}
              >
                ${c.starred ? '★' : '☆'}
              </button>`
            : nothing
        }
      </div>
    </div>`;
  }

  #body(c: ConversationView): TemplateResult {
    const launched = c.lastLaunch
      ? `Mở từ dashboard lần cuối ${lastUsedLabel(c.lastLaunch.at)}${c.lastLaunch.accountEmail ? ` · ${c.lastLaunch.accountEmail}` : ''}`
      : null;
    return html`<div class="vbody">
      ${launched ? html`<span>${launched}</span>` : nothing}
      <span class="muted">Đọc lại các lượt và Tiếp tục / Bản sao: plan 05, Phase 2.</span>
    </div>`;
  }

  #empty(): TemplateResult {
    const p = this.#projects?.state.projects?.find((x) => x.id === this.deps.store.state.projectId);
    return html`<div class="vbody">
      <b>Chưa có conversation nào</b><span>Claude Code chưa từng chạy trong thư mục này.</span>
      ${p && canProject(p, 'launch') ? html`<button class="btn primary sm" type="button" data-cmd="first" @click=${() => this.deps.launchNew(p)}>▶ Mở Claude</button>` : nothing}
    </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const c = state.conversations;
    const load = c.load;
    let content: TemplateResult = html`<div class="vbody" aria-busy="true"><span class="sk ghost-line" style="width:40%"></span></div>`;
    if (load.status === 'error') content = html`<div class="vbody"><span>Không tải được conversation.</span></div>`;
    if (load.status === 'ok') {
      const chosen = load.items.find((x) => x.sessionId === c.selected);
      const nothingYet = !load.items.length && !load.indexing && !c.query.trim() && !c.starred && !c.running;
      if (chosen) content = html`${this.#head(chosen, c.busy.has(chosen.sessionId))}${this.#body(chosen)}`;
      else if (nothingYet) content = this.#empty();
      else content = html`<div class="vbody"><span class="muted">Chọn một conversation bên trái.</span></div>`;
    }
    return html`<section class="pd-conv glass" id="conversation-pane" aria-label="Conversation">${content}</section>`;
  }
}

customElements.define('conversation-pane', ConversationPane);
