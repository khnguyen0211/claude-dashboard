// <conversation-list>: left column of the Conversations tab (removed mockup project-detail-v4) — one quiet search field
// (no diacritics needed; "hidden:" lists the hidden ones) with the ★ / ● toggles at its end, then the conversations
// grouped by day: title, one line of facts, "Running" / ★ / source at the side. Rows that cannot be opened are
// faded. States: first load (faded rows, never fake titles), still reading transcripts, nothing, no match, error.
import { html, nothing, type TemplateResult } from 'lit';
import type { ConversationView } from '../../../shared/api-types.ts';
import { WiredElement } from '../../../shared/light-element.ts';
import { StoreController } from '../../../shared/store.ts';
import type { DetailState, DetailStore } from '../../detail-store.ts';
import type { ConversationsData } from '../conversations-data.ts';
import { conversationLabel, dayGroups, isFaded, rowMeta, sourceLabel } from '../conversation-row-view.ts';
import { tr } from '../../../shared/i18n.ts';

export interface ConversationListDeps {
  readonly store: DetailStore;
  readonly data: ConversationsData;
  /** After a row is chosen (phones scroll down to the pane). */
  readonly chosen: () => void;
}

const SEARCH_ICON = html`<svg
  viewBox="0 0 24 24"
  width="13"
  height="13"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  aria-hidden="true"
>
  <circle cx="11" cy="11" r="7" />
  <path d="m20 20-3.5-3.5" />
</svg>`;

export class ConversationList extends WiredElement<ConversationListDeps> {
  #view: StoreController<DetailState> | null = null;

  protected override wire(deps: ConversationListDeps): void {
    this.#view = new StoreController(this, deps.store);
  }

  #row(c: ConversationView, selected: string | null): TemplateResult {
    const label = conversationLabel(c);
    const source = sourceLabel(c);
    return html`<button
      class="conv ${isFaded(c) ? 'is-faded' : ''}"
      type="button"
      role="option"
      data-session=${c.sessionId}
      aria-selected=${String(c.sessionId === selected)}
      title=${label}
      @click=${() => (this.deps.data.select(c.sessionId), this.deps.chosen())}
    >
      <span class="ti one-line">${label}</span>
      <span class="me one-line">${rowMeta(c)}</span>
      <span class="side">
        ${c.running ? html`<span class="p-run">${tr('Running', 'Đang chạy')}</span>` : nothing}
        ${source ? html`<span class="tag">${source}</span>` : nothing}
        ${c.starred ? html`<span class="p-pin" title="${tr('Starred', 'Đã đánh dấu')}">★</span>` : nothing}
      </span>
    </button>`;
  }

  #body(state: DetailState): TemplateResult {
    const c = state.conversations;
    const load = c.load;
    if (load.status === 'loading')
      return html`${[62, 48, 70, 55, 40].map((w) => html`<span class="sk ghost-line conv-ghost" style="width:${w}%"></span>`)}`;
    if (load.status === 'error') return html`<div class="conv-note is-error" role="alert">${load.message}</div>`;
    const filtered = Boolean(c.query.trim()) || c.starred || c.running;
    const reading = load.indexing
      ? html`<div class="conv-note">
          ${tr('Reading conversations (', 'Đang đọc conversation (')}${load.indexing.done}/${load.indexing.total})…
        </div>`
      : nothing;
    // No conversation at all: the pane says it (with "▶ Open Claude"); the list stays empty
    if (!load.items.length)
      return html`${reading}${filtered ? html`<div class="conv-note">${tr('No conversation matches.', 'Không có conversation nào khớp.')}</div>` : nothing}`;
    return html`${dayGroups(load.items).map(
      (g) =>
        html`<div class="day">${g.label}</div>
          ${g.items.map((x) => this.#row(x, c.selected))}`,
    )}${reading}`;
  }

  protected override render(): TemplateResult | typeof nothing {
    const state = this.#view?.state;
    if (!state) return nothing;
    const c = state.conversations;
    const toggle = (filter: 'starred' | 'running', mark: string, title: string) =>
      html`<button
        class="tog"
        type="button"
        data-filter=${filter}
        aria-pressed=${String(c[filter])}
        title=${title}
        @click=${() => this.deps.data.toggle(filter)}
      >
        ${mark}
      </button>`;
    return html`<div class="conv-tools">
        <label class="search">
          ${SEARCH_ICON}
          <input
            type="search"
            placeholder="${tr('Search conversations', 'Tìm conversation')}"
            autocomplete="off"
            aria-label="${tr('Search conversations (type hidden: to see the hidden ones)', 'Tìm conversation (gõ ẩn: để xem conversation đã ẩn)')}"
            .value=${c.query}
            @input=${(e: Event) => this.deps.data.search((e.target as HTMLInputElement).value)}
          />
          ${toggle('starred', '★', tr('Only starred conversations', 'Chỉ conversation đã đánh dấu'))}
          ${toggle('running', '●', tr('Only running conversations', 'Chỉ conversation đang chạy'))}
        </label>
      </div>
      <div class="conv-list thin-scroll" role="listbox" aria-label="Conversations" aria-busy=${String(c.load.status === 'loading')}>
        ${this.#body(state)}
      </div>`;
  }
}

customElements.define('conversation-list', ConversationList);
