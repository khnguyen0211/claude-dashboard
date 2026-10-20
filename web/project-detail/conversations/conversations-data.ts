// Loads the Conversations tab into the page store: the list with the owner's filters (search debounced 200 ms,
// ★ / ● toggles), polling while the server is still reading transcripts for the first time ("Đang đọc…"), quiet
// refreshes (back to the browser tab, every 30 s) that keep the rows on screen, and ★ / hidden marks.
import type { ApiClient } from '../../shared/api-client.ts';
import type { ConversationListView, MarkChange } from '../../shared/api-types.ts';
import { errorMessage } from '../../shared/toast.ts';
import type { ConversationsState, DetailStore } from '../detail-store.ts';

const SEARCH_DEBOUNCE_MS = 200;
const INDEXING_POLL_MS = 1500;

export class ConversationsData {
  readonly #api: ApiClient;
  readonly #store: DetailStore;
  #searchTimer: ReturnType<typeof setTimeout> | undefined;
  #pollTimer: ReturnType<typeof setTimeout> | undefined;
  #request = 0;

  constructor(api: ApiClient, store: DetailStore) {
    this.#api = api;
    this.#store = store;
  }

  get #state(): ConversationsState {
    return this.#store.state.conversations;
  }

  #set(patch: Partial<ConversationsState>): void {
    this.#store.update((s) => ({ conversations: { ...s.conversations, ...patch } }));
  }

  /** `quiet`: keep the rows on screen until the new list arrives. Only the latest request is applied. */
  async load(quiet = false): Promise<void> {
    const request = ++this.#request;
    const { query, starred, running } = this.#state;
    if (!quiet && this.#state.load.status !== 'ok') this.#set({ load: { status: 'loading' } });
    try {
      const list = await this.#api.projectConversations(this.#store.state.projectId, { q: query, starred, running });
      if (request === this.#request) this.#apply(list);
    } catch (err) {
      if (request === this.#request && this.#state.load.status !== 'ok')
        this.#set({ load: { status: 'error', message: errorMessage(err) } });
    }
  }

  #apply(list: ConversationListView): void {
    const { selected, query, starred, running } = this.#state;
    const keep = list.items.some((c) => c.sessionId === selected);
    const unfiltered = !query.trim() && !starred && !running;
    this.#set({
      load: { status: 'ok', ...list },
      selected: keep ? selected : (list.items[0]?.sessionId ?? null),
      // The number on the tab only once every transcript was read: a partial count would read as the real one
      ...(unfiltered ? { total: list.indexing ? null : list.items.length } : {}),
    });
    clearTimeout(this.#pollTimer);
    if (list.indexing) this.#pollTimer = setTimeout(() => void this.load(true), INDEXING_POLL_MS);
  }

  search(query: string): void {
    this.#set({ query });
    clearTimeout(this.#searchTimer);
    this.#searchTimer = setTimeout(() => void this.load(true), SEARCH_DEBOUNCE_MS);
  }

  toggle(filter: 'starred' | 'running'): void {
    this.#set({ [filter]: !this.#state[filter] });
    void this.load(true);
  }

  select(sessionId: string): void {
    this.#set({ selected: sessionId });
  }

  /** ★ / hidden; resolves with an error message for the toast, or null. */
  async mark(sessionId: string, change: MarkChange): Promise<string | null> {
    this.#set({ busy: new Set([...this.#state.busy, sessionId]) });
    try {
      await this.#api.markConversation(this.#store.state.projectId, sessionId, change);
      await this.load(true);
      return null;
    } catch (err) {
      return errorMessage(err);
    } finally {
      this.#set({ busy: new Set([...this.#state.busy].filter((s) => s !== sessionId)) });
    }
  }
}
