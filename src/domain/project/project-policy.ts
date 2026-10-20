// What may be done with a project in its state (like AccountPolicy): the API returns `allowedActions` with
// every project, the UI renders from them, and every use case asserts its action here. browseFiles = the
// "Cấu trúc" tab (folder tree, read-only file view, open in VS Code / Explorer).
//   ready   = its folder exists
//   missing = the folder was moved or deleted: only fixing the path or removing the shortcut make sense
import { DomainError } from '../shared/domain-error.ts';

export type ProjectState = 'ready' | 'missing';
export type ProjectAction = 'launch' | 'edit' | 'remove' | 'viewConversations' | 'browseFiles';

const ALLOWED: { readonly [S in ProjectState]: readonly ProjectAction[] } = {
  ready: ['launch', 'viewConversations', 'browseFiles', 'edit', 'remove'],
  missing: ['edit', 'remove'],
};

export const projectState = (folderExists: boolean): ProjectState => (folderExists ? 'ready' : 'missing');

export const allowedProjectActions = (state: ProjectState): readonly ProjectAction[] => ALLOWED[state];

/** A missing folder cannot be opened: WORK_DIR_NOT_FOUND names it; anything else is ACTION_NOT_ALLOWED. */
export function assertProjectAllowed(state: ProjectState, action: ProjectAction, path: string): void {
  if (ALLOWED[state].includes(action)) return;
  if (state === 'missing') throw new DomainError('WORK_DIR_NOT_FOUND', { dir: path });
  throw new DomainError('ACTION_NOT_ALLOWED', { action, state });
}
