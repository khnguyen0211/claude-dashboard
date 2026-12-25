// State of a project's page (/manage/projects/detail/?id=), one store for the page (removed mockup project-detail-v4):
// the open tab; Source (what the server listed, the folders the owner opened, the file being viewed — Harness shows
// the same files); Conversations (the list the server returned, filters, the chosen one and its turns, the "running
// elsewhere" question). Components render from it.
// The project itself, the account chip and launching use the Projects page's store (web/projects/projects-store.ts).
import type { ClaudeSetup, ConversationListView, ProjectFileView, TurnView } from '../shared/api-types.ts';
import { Store } from '../shared/store.ts';
import type { PageTab } from './page-tabs.ts';
import type { DirLoad } from './tree-rows.ts';

export type FileLoad =
  | { readonly status: 'loading'; readonly path: string }
  | { readonly status: 'error'; readonly path: string; readonly message: string }
  | { readonly status: 'ok'; readonly path: string; readonly view: ProjectFileView };

export type ConversationsLoad =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }
  | ({ readonly status: 'ok' } & ConversationListView);

/**
 * The chosen conversation's turns (the latest page first, older pages prepended by "Show earlier turns"). `seen` = what the
 * list said about its content when they were asked for: when it changes (Claude Code wrote more), they are read again.
 */
export type TurnsLoad = { readonly sessionId: string; readonly seen: string } & (
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string }
  | {
      readonly status: 'ok';
      readonly turns: readonly TurnView[];
      readonly hasMore: boolean;
      /** An older page is on the way. */
      readonly older: boolean;
    }
);

/** "⑂ Branch from here" asks first (plans/09 §4.6): which conversation, after which turn (0 = the first) of how many. */
export interface TurnBranchQuestion {
  readonly sessionId: string;
  readonly point: string;
  readonly turn: number;
  readonly total: number;
  /** A compaction happened after this turn: the branch carries its summary, not the full text. */
  readonly compacted: boolean;
}

/** "Resume" answered CONVERSATION_RUNNING (a terminal has it open) or CONVERSATION_RUNNING_BACKGROUND. */
export interface RunningQuestion {
  readonly sessionId: string;
  readonly background: boolean;
  /** The account already chosen for this launch (null = the machine's): the answer keeps it. */
  readonly accountId: string | null;
}

export interface ConversationsState {
  readonly load: ConversationsLoad;
  /** What the owner typed ("hidden:" first = the hidden ones) and the ★ / ● toggles. */
  readonly query: string;
  readonly starred: boolean;
  readonly running: boolean;
  /** Session id of the conversation in the right pane. */
  readonly selected: string | null;
  /** Conversations of the project without any filter (the number on the tab); null until known. */
  readonly total: number | null;
  /** Session ids with a mark change or a launch on the way. */
  readonly busy: ReadonlySet<string>;
  /** Turns of the chosen conversation; null = none chosen. */
  readonly turns: TurnsLoad | null;
  /** The question of the "running elsewhere" popup; null = closed. */
  readonly asking: RunningQuestion | null;
  /** The question of the "turn branch" popup; null = closed. */
  readonly branching: TurnBranchQuestion | null;
}

export interface DetailState {
  readonly projectId: string;
  readonly tab: PageTab;
  /** Listing of each folder asked for ('' = the project root). */
  readonly dirs: ReadonlyMap<string, DirLoad>;
  readonly expanded: ReadonlySet<string>;
  /** The file in the viewer; null = none chosen yet. */
  readonly file: FileLoad | null;
  /** What Claude Code reads at the root (with the root listing); null until listed. */
  readonly claude: ClaudeSetup | null;
  readonly conversations: ConversationsState;
}

export type DetailStore = Store<DetailState>;

export const createDetailStore = (projectId: string, tab: PageTab): DetailStore =>
  new Store<DetailState>({
    projectId,
    tab,
    dirs: new Map(),
    expanded: new Set(),
    file: null,
    claude: null,
    conversations: {
      load: { status: 'loading' },
      query: '',
      starred: false,
      running: false,
      selected: null,
      total: null,
      busy: new Set(),
      turns: null,
      asking: null,
      branching: null,
    },
  });
