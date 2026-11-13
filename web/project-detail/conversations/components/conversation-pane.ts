// <conversation-pane>: right side of the Conversations tab (mockups/project-detail-v4.html) — the chosen
// conversation: its title, one line of facts ("Đang chạy" · time · turns · branch · sub-folder · source; the
// dashboard's last launch in its tooltip), the buttons its allowedActions give (▶ Tiếp tục, ⑂ Bản sao, Ẩn, ★) and its
// latest turns (newest at the bottom, "Xem cũ hơn" on top). Nothing in the project yet: Claude Code never ran here,
// "▶ Mở Claude" opens a first conversation.
import { html, nothing, type TemplateResult } from 'lit';
import type { ConversationAction, ConversationView, ProjectView, TurnView } from '../../../shared/api-types.ts';
import { WiredElement } from '../../../shared/light-element.ts';
import { canProject, lastUsedLabel } from '../../../shared/project-format.ts';
import { StoreController } from '../../../shared/store.ts';
import type { ProjectsState, ProjectsStore } from '../../../projects/projects-store.ts';
import type { DetailState, DetailStore } from '../../detail-store.ts';
import type { ConversationsData } from '../conversations-data.ts';
import { conversationLabel, rowMeta, sourceLabel } from '../conversation-row-view.ts';
import { MarkdownCache } from '../markdown/markdown-cache.ts';
import { conversationTurns } from './conversation-turns.ts';

/** Closer than this to the bottom counts as reading the latest turn. */
const AT_BOTTOM_PX = 24;

export interface ConversationPaneDeps {
  readonly store: DetailStore;
  readonly data: ConversationsData;
  readonly projects: ProjectsStore;
  readonly launchNew: (p: ProjectView) => void;
  /** ▶ Tiếp tục / ⑂ Bản sao of the chosen conversation. */
  readonly launch: (c: ConversationView, mode: 'resume' | 'fork') => void;
  /** "⑂ Rẽ nhánh từ đây" on a turn (the popup asks next). */
  readonly branch: (sessionId: string, t: TurnView) => void;
  readonly toast: (message: string) => void;
}

export class ConversationPane extends WiredElement<ConversationPaneDeps> {
  #view: StoreController<DetailState> | null = null;
  #projects: StoreController<ProjectsState> | null = null;
  /** Which turns are on screen (session + first turn): new ones scroll to the latest, an older page keeps its place. */
  #shown = '';
  #fromBottom: number | null = null;
  #atBottom = true;
  /** Claude's replies, parsed once each (this pane re-renders on every store change). */
  readonly #markdown = new MarkdownCache();

  protected override wire(deps: ConversationPaneDeps): void {
    this.#view = new StoreController(this, deps.store);
    this.#projects = new StoreController(this, deps.projects);
  }

  /** Before the turns change: was the owner reading the latest one (scrolled to the bottom)? */
  protected override willUpdate(): void {
    const box = this.querySelector<HTMLElement>('.turns');
    this.#atBottom = !box || box.scrollHeight - box.scrollTop - box.clientHeight < AT_BOTTOM_PX;
  }

  /** Another conversation, or new turns while at the bottom: the latest; an older page or reading above: same place. */
  protected override updated(): void {
    const box = this.querySelector<HTMLElement>('.turns');
    const t = this.#view?.state.conversations.turns;
    if (!box || t?.status !== 'ok') return;
    const shown = `${t.sessionId}|${t.turns[0]?.index ?? ''}|${t.turns.length}`;
    if (shown === this.#shown) return;
    const sameConversation = this.#shown.startsWith(`${t.sessionId}|`);
    if (!sameConversation || (this.#fromBottom === null && this.#atBottom)) box.scrollTop = box.scrollHeight;
    else if (this.#fromBottom !== null) box.scrollTop = box.scrollHeight - this.#fromBottom;
    this.#shown = shown;
    this.#fromBottom = null;
  }

  #older(): void {
    const box = this.querySelector<HTMLElement>('.turns');
    this.#fromBottom = box ? box.scrollHeight - box.scrollTop : null;
    void this.deps.data.older();
  }

  async #mark(c: ConversationView, change: { starred?: boolean; hidden?: boolean }): Promise<void> {
    const error = await this.deps.data.mark(c.sessionId, change);
    if (error) this.deps.toast(error);
    else if (change.hidden !== undefined) this.deps.toast(change.hidden ? 'Đã ẩn (gõ ẩn: trong ô tìm để xem lại)' : 'Đã bỏ ẩn');
  }

  #head(c: ConversationView, busy: boolean): TemplateResult {
    const can = (a: ConversationAction) => c.allowedActions.includes(a);
    const source = sourceLabel(c);
    const launched = c.lastLaunch
      ? `Mở từ dashboard lần cuối ${lastUsedLabel(c.lastLaunch.at)}${c.lastLaunch.accountEmail ? ` · ${c.lastLaunch.accountEmail}` : ''}`
      : '';
    return html`<div class="vhead">
      <div class="vtitle">
        <span class="t one-line" title=${conversationLabel(c)}>${conversationLabel(c)}</span>
        <span class="s one-line" title=${launched}
          >${c.running ? html`<span class="p-run">Đang chạy</span> · ` : nothing}${rowMeta(c)}${source ? ` · ${source}` : ''}</span
        >
      </div>
      <div class="acts">
        ${
          can('resume')
            ? html`<button
                class="btn primary sm"
                type="button"
                data-cmd="resume"
                ?disabled=${busy}
                @click=${() => this.deps.launch(c, 'resume')}
              >
                ▶ Tiếp tục
              </button>`
            : nothing
        }
        ${
          can('fork')
            ? html`<button
                class="btn sm"
                type="button"
                data-cmd="fork"
                title="Mở bản sao: làm tiếp hướng khác, giữ nguyên bản gốc"
                ?disabled=${busy}
                @click=${() => this.deps.launch(c, 'fork')}
              >
                ⑂ Bản sao
              </button>`
            : nothing
        }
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
      if (chosen)
        content = html`${this.#head(chosen, c.busy.has(chosen.sessionId))}${conversationTurns(
          c.turns?.sessionId === chosen.sessionId ? c.turns : null,
          {
            older: () => this.#older(),
            md: this.#markdown,
            branch: chosen.allowedActions.includes('turnBranch') ? (t) => this.deps.branch(chosen.sessionId, t) : null,
            busy: c.busy.has(chosen.sessionId),
            origin: chosen.branchedFrom,
            showOrigin: () => chosen.branchedFrom && this.deps.data.select(chosen.branchedFrom.sessionId),
          },
        )}`;
      else if (nothingYet) content = this.#empty();
      else content = html`<div class="vbody"><span class="muted">Chọn một conversation bên trái.</span></div>`;
    }
    return html`<section class="pd-conv glass" id="conversation-pane" aria-label="Conversation">${content}</section>`;
  }
}

customElements.define('conversation-pane', ConversationPane);
