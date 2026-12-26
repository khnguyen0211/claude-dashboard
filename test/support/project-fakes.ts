// In-memory ports of the project use cases (implement the real ports, so tests catch contract drift).
import type { Launch, LaunchLog } from '../../src/application/ports/launch-log.ts';
import type { FolderInfo, GitInfo, ProjectFolders } from '../../src/application/ports/project-folders.ts';
import type { ProjectRepository } from '../../src/application/ports/project-repository.ts';
import type { ConfigOwner } from '../../src/application/ports/config-owner.ts';
import { LaunchAccounts } from '../../src/application/projects/launch-account.ts';
import { LaunchProject, type LaunchProjectDeps } from '../../src/application/projects/launch-project.ts';
import { TerminalOpening, type TerminalOpeningDeps } from '../../src/application/projects/terminal-opening.ts';
import type { OpenRequest } from '../../src/application/ports/terminal-launcher.ts';
import type { Project } from '../../src/domain/project/project.ts';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

const key = (p: string) => p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

export class MemoryProjects implements ProjectRepository {
  readonly items: Project[] = [];
  findAll() {
    return [...this.items];
  }
  findById(id: string) {
    return this.items.find((p) => p.id === id) ?? null;
  }
  findByPathKey(k: string) {
    return this.items.find((p) => key(p.path) === k) ?? null;
  }
  save(p: Project) {
    const i = this.items.findIndex((x) => x.id === p.id);
    if (i >= 0) this.items[i] = p;
    else this.items.push(p);
  }
  remove(id: string) {
    const i = this.items.findIndex((x) => x.id === id);
    if (i >= 0) this.items.splice(i, 1);
  }
}

/** Folders that "exist" are the ones listed; C:\ and C:\Users\me are refused like the real adapter. */
export class FakeFolders implements ProjectFolders {
  readonly existing = new Set<string>();
  readonly lastConversation = new Map<string, string>();
  readonly git = new Map<string, GitInfo>();
  launched: string[] = [];

  constructor(...folders: string[]) {
    for (const f of folders) this.existing.add(key(f));
  }
  inspect(path: string): FolderInfo {
    if (!/^[a-z]:[\\/]/i.test(path)) throw new DomainError('PROJECT_PATH_NOT_ABSOLUTE');
    if (key(path) === 'c:/users/me') throw new DomainError('PROJECT_DIR_IS_HOME');
    if (!this.existing.has(key(path))) throw new DomainError('PROJECT_DIR_NOT_FOUND', { dir: path });
    return { path: path.replace(/[\\/]+$/, ''), pathKey: key(path) };
  }
  keyOf(path: string) {
    return key(path);
  }
  exists(path: string) {
    return this.existing.has(key(path));
  }
  gitInfo(path: string): GitInfo {
    return this.git.get(key(path)) ?? { root: null, branch: null };
  }
  launchedFolders() {
    return this.launched;
  }
  async lastConversationAt(path: string) {
    return this.lastConversation.get(key(path)) ?? null;
  }
}

export class MemoryLaunches implements LaunchLog {
  readonly items: Launch[] = [];
  record(l: Launch) {
    this.items.push(l);
  }
  lastByProject() {
    const last = new Map<string, Launch>();
    for (const l of this.items) if (l.projectId) last.set(l.projectId, l);
    return last;
  }
  lastBySession(sessionIds: readonly string[]) {
    const last = new Map<string, Launch>();
    for (const l of this.items) if (sessionIds.includes(l.sessionId)) last.set(l.sessionId, l);
    return last;
  }
}

/** LaunchAccounts of a test that only opens projects with the machine's account: anything else is a mistake. */
export function machineAccountOnly(owner: () => ConfigOwner): LaunchAccounts {
  const unexpected = () => {
    throw new Error('only the machine account here');
  };
  return new LaunchAccounts({
    owner,
    reader: { entry: unexpected },
    legacy: { hasUnmergedData: unexpected, settleEmpty: () => {} },
    workspaces: { prepare: unexpected },
    lock: { acquire: unexpected },
  });
}

export class RecordingLauncher {
  readonly opened: OpenRequest[] = [];
  async open(request: OpenRequest) {
    this.opened.push(request);
  }
}

/** LaunchProject with the real chain that opens terminals (terminal-opening.ts) over the given doubles. */
export const launchProjectOver = (d: Omit<LaunchProjectDeps, 'terminals'> & TerminalOpeningDeps) =>
  new LaunchProject({ ...d, terminals: new TerminalOpening(d) });
