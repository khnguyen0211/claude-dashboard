// "⑂ Branch from here" (plans/09 §4.6) in the page store: the owner's choice of a turn becomes the popup's question; the
// answer opens a NEW conversation cut after that turn (POST …/launch mode 'turn-branch'), which is then chosen in the list.
// The conversation changed meanwhile (TURN_BRANCH_POINT_NOT_FOUND): its turns are read again for a new choice.
import { ApiError, type ApiClient } from '../../shared/api-client.ts';
import type { LaunchResult, TurnView } from '../../shared/api-types.ts';
import type { ConversationsState, DetailStore, TurnBranchQuestion } from '../detail-store.ts';
import type { ConversationsData } from './conversations-data.ts';

/** The list catches up with a new branch within a scan: asked again this often, this many times. */
const LIST_RETRY_MS = 700;
const LIST_RETRIES = 4;

export class TurnBranchData {
  readonly #api: ApiClient;
  readonly #store: DetailStore;
  readonly #conversations: Pick<ConversationsData, 'select' | 'load'>;

  constructor(api: ApiClient, store: DetailStore, conversations: Pick<ConversationsData, 'select' | 'load'>) {
    this.#api = api;
    this.#store = store;
    this.#conversations = conversations;
  }

  #set(patch: Partial<ConversationsState>): void {
    this.#store.update((s) => ({ conversations: { ...s.conversations, ...patch } }));
  }

  /** The owner chose turn `t` of conversation `sessionId`: the popup asks. */
  ask(sessionId: string, t: TurnView): void {
    const turns = this.#store.state.conversations.turns;
    const total = turns?.status === 'ok' && turns.sessionId === sessionId ? (turns.turns.at(-1)?.index ?? t.index) + 1 : t.index + 1;
    if (t.branchPoint) this.#set({ branching: { sessionId, point: t.branchPoint, turn: t.index, total, compacted: t.compacted } });
  }

  dismiss(): void {
    this.#set({ branching: null });
  }

  /** Makes and opens the branch; resolves with what was opened, rejects with the server's error (popup closed either way). */
  async confirm(q: TurnBranchQuestion, accountId: string | null): Promise<LaunchResult> {
    this.#set({ branching: null, busy: new Set([...this.#store.state.conversations.busy, q.sessionId]) });
    try {
      const r = await this.#api.launchProject(this.#store.state.projectId, {
        mode: 'turn-branch',
        sessionId: q.sessionId,
        branchPoint: q.point,
        accountId,
      });
      void this.#choose(r.sessionId);
      return r;
    } catch (err) {
      if (err instanceof ApiError && err.body?.code === 'TURN_BRANCH_POINT_NOT_FOUND') this.#set({ turns: null }); // read again
      throw err;
    } finally {
      this.#set({ busy: new Set([...this.#store.state.conversations.busy].filter((s) => s !== q.sessionId)) });
      void this.#conversations.load(true);
    }
  }

  /** Chooses the new branch once the list has it (the server lists it after its next scan of the folder). */
  async #choose(sessionId: string): Promise<void> {
    for (let i = 0; i < LIST_RETRIES; i++) {
      await this.#conversations.load(true);
      const load = this.#store.state.conversations.load;
      if (load.status === 'ok' && load.items.some((c) => c.sessionId === sessionId)) return this.#conversations.select(sessionId);
      await new Promise((r) => setTimeout(r, LIST_RETRY_MS));
    }
  }
}
