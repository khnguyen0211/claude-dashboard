// State of a project's page (/manage/projects/detail/?id=), one store for the page (mockups/project-detail-v4.html):
// the open tab; Source (what the server listed, the folders the owner opened, the file being viewed — Harness shows
// the same files); Conversations (the list the server returned, filters, the chosen one and its turns, the "running
// elsewhere" question). Components render from it.
// The project itself, the account chip and launching use the Projects page's store (web/projects/projects-store.ts).
import type { ClaudeSetup, ConversationListView, ProjectFileView, Turn } from '../shared/api-types.ts';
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

/** The chosen conversation's turns (the latest page first, older pages prepended by "Xem cũ hơn"). */
export type TurnsLoad =
  | { readonly status: 'loading'; readonly sessionId: string }
  | { readonly status: 'error'; readonly sessionId: string; readonly message: string }
  | {
      readonly status: 'ok';
      readonly sessionId: string;
      readonly turns: readonly Turn[];
      readonly hasMore: boolean;
      /** An older page is on the way. */
      readonly older: boolean;
      /** What the list said when they were read: a change (Claude Code wrote more) reads them again. */
      readonly seen: string;
    };

/** "Tiếp tục" answered CONVERSATION_RUNNING (a terminal has it open) or CONVERSATION_RUNNING_BACKGROUND. */
export interface RunningQuestion {
  readonly sessionId: string;
  readonly background: boolean;
}

export interface ConversationsState {
  readonly load: ConversationsLoad;
  /** What the owner typed ("ẩn:" first = the hidden ones) and the ★ / ● toggles. */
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
    },
  });
