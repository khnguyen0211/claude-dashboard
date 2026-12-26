// <conversation-pane>: right side of the Conversations tab (removed mockup project-detail-v4) — the chosen
// conversation: its title, one line of facts ("Running" · time · turns · branch · sub-folder · source; the
// dashboard's last launch in its tooltip), the buttons its allowedActions give (▶ Resume, ⑂ Copy, Hide, ★) and its
// latest turns (newest at the bottom, "Show earlier turns" on top). Nothing in the project yet: Claude Code never ran here,
// "▶ Open Claude" opens a first conversation.
import { html, nothing, type TemplateResult } from 'lit';
import type { ConversationView, ProjectView, TurnView } from '../../../shared/api-types.ts';
import { WiredElement } from '../../../shared/light-element.ts';
import { canProject } from '../../../shared/project-format.ts';
import { StoreController } from '../../../shared/store.ts';
import type { OpeningState, OpeningStore } from '../../../launching/launching.ts';
import type { ProjectsState, ProjectsStore } from '../../../projects/projects-store.ts';
import type { DetailState, DetailStore } from '../../detail-store.ts';
import type { ConversationsData } from '../conversations-data.ts';
import { MarkdownCache } from '../markdown/markdown-cache.ts';
import { conversationHead } from './conversation-head.ts';
import { conversationTurns } from './conversation-turns.ts';
import { tr } from '../../../shared/i18n.ts';

/** Closer than this to the bottom counts as reading the latest turn. */
const AT_BOTTOM_PX = 24;

export interface ConversationPaneDeps {
  readonly store: DetailStore;
  readonly data: ConversationsData;
  readonly projects: ProjectsStore;
  readonly openings: OpeningStore;
  readonly launchNew: (p: ProjectView) => void;
  /** ▶ Resume / ⑂ Copy of the chosen conversation. */
  readonly launch: (c: ConversationView, mode: 'resume' | 'fork') => void;
  /** "⑂ Branch from here" on a turn (the popup asks next). */
  readonly branch: (sessionId: string, t: TurnView) => void;
  readonly toast: (message: string) => void;
}

export class ConversationPane extends WiredElement<ConversationPaneDeps> {
  #view: StoreController<DetailState> | null = null;
  #projects: StoreController<ProjectsState> | null = null;
  #openings: StoreController<OpeningState> | null = null;
  /** Which turns are on screen (session + first turn): new ones scroll to the latest, an older page keeps its place. */
  #shown = '';
  #fromBottom: number | null = null;
  #atBottom = true;
  /** Claude's replies, parsed once each (this pane re-renders on every store change). */
  readonly #markdown = new MarkdownCache();

  protected override wire(deps: ConversationPaneDeps): void {
    this.#view = new StoreController(this, deps.store);
    this.#projects = new StoreController(this, deps.projects);
    this.#openings = new StoreController(this, deps.openings);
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
    else if (change.hidden !== undefined)
      this.deps.toast(
        change.hidden
          ? tr('Hidden (type hidden: in the search box to see it again)', 'Đã ẩn (gõ ẩn: trong ô tìm để xem lại)')
          : tr('Shown again', 'Đã bỏ ẩn'),
      );
  }

  #empty(): TemplateResult {
    const p = this.#projects?.state.projects?.find((x) => x.id === this.deps.store.state.projectId);
    return html`<div class="vbody">
      <b>${tr('No conversation yet', 'Chưa có conversation nào')}</b
      ><span>${tr('Claude Code has never run in this folder.', 'Claude Code chưa từng chạy trong thư mục này.')}</span>
      ${p && canProject(p, 'launch') ? html`<button class="btn primary sm" type="button" data-cmd="first" @click=${() => this.deps.launchNew(p)}>${tr('▶ Open Claude', '▶ Mở Claude')}</button>` : nothing}
    </div>`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const c = state.conversations;
    const load = c.load;
    let content: TemplateResult = html`<div class="vbody" aria-busy="true"><span class="sk ghost-line" style="width:40%"></span></div>`;
    if (load.status === 'error')
      content = html`<div class="vbody"><span>${tr('Could not load the conversation.', 'Không tải được conversation.')}</span></div>`;
    if (load.status === 'ok') {
      const chosen = load.items.find((x) => x.sessionId === c.selected);
      const nothingYet = !load.items.length && !load.indexing && !c.query.trim() && !c.starred && !c.running;
      const busy = chosen && (c.busy.has(chosen.sessionId) || this.#openings?.state.opening.has(chosen.sessionId) === true);
      if (chosen)
        content = html`${conversationHead(chosen, Boolean(busy), { launch: (mode) => this.deps.launch(chosen, mode), mark: (change) => void this.#mark(chosen, change) })}${conversationTurns(
          c.turns?.sessionId === chosen.sessionId ? c.turns : null,
          {
            older: () => this.#older(),
            md: this.#markdown,
            branch: chosen.allowedActions.includes('turnBranch') ? (t) => this.deps.branch(chosen.sessionId, t) : null,
            busy: Boolean(busy),
            origin: chosen.branchedFrom,
            showOrigin: () => chosen.branchedFrom && this.deps.data.select(chosen.branchedFrom.sessionId),
          },
        )}`;
      else if (nothingYet) content = this.#empty();
      else
        content = html`<div class="vbody">
          <span class="muted">${tr('Choose a conversation on the left.', 'Chọn một conversation bên trái.')}</span>
        </div>`;
    }
    return html`<section class="pd-conv" id="conversation-pane" aria-label="Conversation">${content}</section>`;
  }
}

customElements.define('conversation-pane', ConversationPane);
