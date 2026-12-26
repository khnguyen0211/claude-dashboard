// Use case: open Claude Code in a folder the owner chose ("Open Claude", "Resume a session"), with the machine's account or
// another connected one side by side (terminal-opening.ts, plans/16). There is no default folder on purpose: Claude Code runs
// without permission prompts, so it must never start in the home folder or on a whole drive by accident (decision 92). Same
// folder rules as a project (ProjectFolders.inspect), and the same way to the terminal.
import type { ProjectFolders } from '../ports/project-folders.ts';
import type { ProjectRepository } from '../ports/project-repository.ts';
import type { TerminalOpening } from './terminal-opening.ts';

export interface OpenFolderRequest {
  readonly path: string;
  /** new = a new conversation; choose = Claude Code's own list of conversations (decision 53: nothing guesses "the latest"). */
  readonly mode: 'new' | 'choose';
  /** Absent / null = the machine's account. */
  readonly accountId?: string | null;
}

export interface OpenFolderResult {
  readonly cwd: string;
  readonly accountEmail: string;
}

export interface OpenFolderDeps {
  readonly folders: Pick<ProjectFolders, 'inspect'>;
  readonly projects: Pick<ProjectRepository, 'findByPathKey'>;
  readonly terminals: Pick<TerminalOpening, 'open'>;
  readonly newSessionId?: () => string;
}

const folderName = (path: string) => path.split(/[\\/]/).filter(Boolean).at(-1) ?? path;

export class OpenFolder {
  readonly #deps: OpenFolderDeps;

  constructor(deps: OpenFolderDeps) {
    this.#deps = deps;
  }

  async execute({ path, mode, accountId = null }: OpenFolderRequest): Promise<OpenFolderResult> {
    const d = this.#deps;
    const folder = d.folders.inspect(path);
    const project = d.projects.findByPathKey(folder.pathKey);
    const { accountEmail } = await d.terminals.open({
      accountId,
      projectId: project?.id ?? null,
      name: project?.name ?? folderName(folder.path),
      cwd: folder.path,
      session: mode === 'new' ? { kind: 'new', sessionId: d.newSessionId?.() ?? globalThis.crypto.randomUUID() } : { kind: 'choose' },
    });
    return { cwd: folder.path, accountEmail };
  }
}
