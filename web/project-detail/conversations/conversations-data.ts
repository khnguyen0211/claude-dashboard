// Loads the Conversations tab into the page store: the list with the owner's filters (search debounced 200 ms,
// ★ / ● toggles), polling while the server is still reading transcripts for the first time ("Reading…"), quiet
// refreshes (back to the browser tab, every 30 s) that keep the rows on screen, ★ / hidden marks; the chosen
// conversation's turns (read again quietly when Claude Code wrote more, older pages on demand); opening one in a
// terminal (resume / fork), where the server's "it runs elsewhere" answer becomes the owner's question.
import { ApiError, type ApiClient } from '../../shared/api-client.ts';
import type { ConversationListView, ConversationView, IfRunning, LaunchResult, MarkChange } from '../../shared/api-types.ts';
import { errorMessage } from '../../shared/toast.ts';
import type { ConversationsState, DetailStore } from '../detail-store.ts';

const SEARCH_DEBOUNCE_MS = 200;
const INDEXING_POLL_MS = 1500;

/** What the list says about a conversation's content: when it changes, its turns are read again. */
const seen = (c: ConversationView) => `${c.lastActivityAt}|${c.turns}`;

export class ConversationsData {
  readonly #api: ApiClient;
  readonly #store: DetailStore;
  #searchTimer: ReturnType<typeof setTimeout> | undefined;
  #pollTimer: ReturnType<typeof setTimeout> | undefined;
  #request = 0;
  #turnsRequest = 0;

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
    this.#syncTurns();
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
    this.#syncTurns();
  }

  /**
   * Reads the chosen conversation's latest turns unless what is on screen (or on the way, or failed) is of this very
   * content: a failure (e.g. an unknown format) is asked again only once Claude Code wrote more.
   */
  #syncTurns(): void {
    const { load, selected, turns } = this.#state;
    const chosen = load.status === 'ok' ? load.items.find((c) => c.sessionId === selected) : undefined;
    if (!chosen) {
      if (turns) this.#set({ turns: null });
    } else if (turns?.sessionId !== chosen.sessionId || turns.seen !== seen(chosen)) void this.#readTurns(chosen);
  }

  async #readTurns(c: ConversationView): Promise<void> {
    const request = ++this.#turnsRequest;
    const key = { sessionId: c.sessionId, seen: seen(c) };
    // The same conversation grew: its turns stay on screen until the new page arrives (marked as being read, so the
    // next refresh does not ask again meanwhile)
    const shown = this.#state.turns;
    if (shown?.sessionId === c.sessionId && shown.status === 'ok') this.#set({ turns: { ...shown, seen: key.seen } });
    else this.#set({ turns: { status: 'loading', ...key } });
    try {
      const page = await this.#api.projectConversation(this.#store.state.projectId, c.sessionId);
      if (request !== this.#turnsRequest) return;
      // Older pages the owner opened stay above the latest one (turn indexes are positions on the branch)
      const now = this.#state.turns;
      const first = page.turns[0]?.index ?? 0;
      const older = now?.sessionId === c.sessionId && now.status === 'ok' ? now.turns.filter((t) => t.index < first) : [];
      const hasMore = older.length && now?.status === 'ok' ? now.hasMore : page.hasMore;
      this.#set({ turns: { status: 'ok', ...key, turns: [...older, ...page.turns], hasMore, older: false } });
    } catch (err) {
      if (request === this.#turnsRequest) this.#set({ turns: { status: 'error', ...key, message: errorMessage(err) } });
    }
  }

  /** "Show earlier turns": the page before the oldest turn shown, put on top. */
  async older(): Promise<void> {
    const t = this.#state.turns;
    if (t?.status !== 'ok' || !t.hasMore || t.older) return;
    const request = this.#turnsRequest; // a newer read of the turns wins over this page
    this.#set({ turns: { ...t, older: true } });
    try {
      const page = await this.#api.projectConversation(this.#store.state.projectId, t.sessionId, t.turns[0]?.index ?? 0);
      // Put on top of what is on screen now (a newer page of the same read may have arrived meanwhile)
      const now = this.#state.turns;
      if (request !== this.#turnsRequest || now?.status !== 'ok' || now.sessionId !== t.sessionId) return;
      const top = now.turns[0]?.index ?? Number.POSITIVE_INFINITY;
      this.#set({
        turns: { ...now, turns: [...page.turns.filter((x) => x.index < top), ...now.turns], hasMore: page.hasMore, older: false },
      });
    } catch {
      const now = this.#state.turns;
      if (request === this.#turnsRequest && now?.status === 'ok') this.#set({ turns: { ...now, older: false } });
    }
  }

  /**
   * Opens the conversation in a terminal. Resolves with what was opened, or null when the server answered that it
   * runs elsewhere (the popup then asks the owner, who answers with `ifRunning`); rejects with other errors.
   */
  async launch(
    sessionId: string,
    mode: 'resume' | 'fork',
    { ifRunning, accountId }: { ifRunning: IfRunning | null; accountId: string | null },
  ): Promise<LaunchResult | null> {
    this.#set({ busy: new Set([...this.#state.busy, sessionId]), asking: null });
    try {
      return await this.#api.launchProject(this.#store.state.projectId, { mode, sessionId, ifRunning, accountId });
    } catch (err) {
      const code = err instanceof ApiError ? err.body?.code : undefined;
      if (code !== 'CONVERSATION_RUNNING' && code !== 'CONVERSATION_RUNNING_BACKGROUND') throw err;
      this.#set({ asking: { sessionId, background: code === 'CONVERSATION_RUNNING_BACKGROUND', accountId } });
      return null;
    } finally {
      this.#set({ busy: new Set([...this.#state.busy].filter((s) => s !== sessionId)) });
      void this.load(true); // "Last opened from the dashboard", running marks
    }
  }

  /** The popup closed without an answer. */
  dismiss(): void {
    this.#set({ asking: null });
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
