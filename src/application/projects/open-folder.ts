// Use case: open Claude Code in a folder the owner chose ("Open Claude", "Resume a session"), with the machine's account or
// another connected one side by side (launch-account.ts, plans/16). There is no default folder on purpose: Claude Code runs
// without permission prompts, so it must never start in the home folder or on a whole drive by accident (decision 92). Same
// folder rules as a project (ProjectFolders.inspect), same account rules and same terminal app as opening a project.
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { AppSettings } from '../ports/app-settings.ts';
import type { LaunchLog } from '../ports/launch-log.ts';
import type { MachineLockPort } from '../ports/machine-lock.ts';
import type { ProjectFolders } from '../ports/project-folders.ts';
import type { ProjectRepository } from '../ports/project-repository.ts';
import type { ClaudeSessionSpec, TerminalLauncher } from '../ports/terminal-launcher.ts';
import type { LaunchAccounts } from './launch-account.ts';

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
  readonly accounts: Pick<LaunchAccounts, 'resolve' | 'prepare'>;
  readonly lock: Pick<MachineLockPort, 'holder'>;
  readonly launcher: Pick<TerminalLauncher, 'open'>;
  readonly launches: Pick<LaunchLog, 'record'>;
  readonly settings: Pick<AppSettings, 'all'>;
  readonly newSessionId?: () => string;
  readonly now?: () => Date;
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
    const account = d.accounts.resolve(accountId);
    if (d.lock.holder()) throw new DomainError('SWITCH_IN_PROGRESS');
    const sessionId = d.newSessionId?.() ?? globalThis.crypto.randomUUID();
    const session: ClaudeSessionSpec = mode === 'new' ? { kind: 'new', sessionId } : { kind: 'choose' };
    d.accounts.prepare(account);
    const name = d.projects.findByPathKey(folder.pathKey)?.name ?? folderName(folder.path);
    await d.launcher.open({
      target: account.target,
      session,
      cwd: folder.path,
      title: account.ownConfig ? `${name} · ${account.email}` : name,
      terminal: d.settings.all().terminal,
    });
    // Which conversation the owner picks in Claude Code's list is not known here: only a new one is recorded
    if (mode === 'new')
      d.launches.record({
        projectId: d.projects.findByPathKey(folder.pathKey)?.id ?? null,
        accountId: account.accountId,
        sessionId,
        mode: 'new',
        cwd: folder.path,
        launchedAt: (d.now?.() ?? new Date()).toISOString(),
      });
    return { cwd: folder.path, accountEmail: account.email };
  }
}
