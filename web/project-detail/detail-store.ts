// State of the "Cấu trúc" tab of a project's page (/manage/projects/detail/?id=): what the server listed, which
// folders the owner opened, the file being viewed. Components render from it. The project itself, the account
// chip and the launch buttons use the Projects page's store (web/projects/projects-store.ts).
import type { ClaudeSetup, ProjectFileView } from '../shared/api-types.ts';
import { Store } from '../shared/store.ts';
import type { DirLoad } from './tree-rows.ts';

export type FileLoad =
  | { readonly status: 'loading'; readonly path: string }
  | { readonly status: 'error'; readonly path: string; readonly message: string }
  | { readonly status: 'ok'; readonly path: string; readonly view: ProjectFileView };

export interface DetailState {
  readonly projectId: string;
  /** Listing of each folder asked for ('' = the project root). */
  readonly dirs: ReadonlyMap<string, DirLoad>;
  readonly expanded: ReadonlySet<string>;
  /** What Claude Code reads in this project (from the root listing); null until listed. */
  readonly claude: ClaudeSetup | null;
  /** The file in the viewer; null = none chosen yet. */
  readonly file: FileLoad | null;
}

export type DetailStore = Store<DetailState>;

export const createDetailStore = (projectId: string): DetailStore =>
  new Store<DetailState>({ projectId, dirs: new Map(), expanded: new Set(), claude: null, file: null });
