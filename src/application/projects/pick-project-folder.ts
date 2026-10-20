// Use case: the owner picks a project folder in the computer's own folder dialog. One dialog at a time (a
// second click while it is open is refused, not queued); it starts in the given folder when that exists. Why
// a failure is not shown in detail: the adapter logs it; the owner gets "paste the path instead".
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { FolderPicker } from '../ports/folder-picker.ts';
import type { ProjectFolders } from '../ports/project-folders.ts';

export interface PickProjectFolderDeps {
  readonly picker: FolderPicker;
  readonly folders: Pick<ProjectFolders, 'exists'>;
}

export class PickProjectFolder {
  readonly #deps: PickProjectFolderDeps;
  #open = false;

  constructor(deps: PickProjectFolderDeps) {
    this.#deps = deps;
  }

  /** → the chosen folder, or null when cancelled. */
  async execute(start: string | undefined): Promise<{ path: string | null }> {
    if (this.#open) throw new DomainError('FOLDER_PICKER_OPEN');
    this.#open = true;
    try {
      const from = start && this.#deps.folders.exists(start) ? start : null;
      return { path: await this.#deps.picker.pick(from) };
    } catch (err) {
      if (err instanceof DomainError) throw err;
      throw new DomainError('FOLDER_PICKER_FAILED');
    } finally {
      this.#open = false;
    }
  }
}
