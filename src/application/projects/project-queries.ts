// Read side of projects (plan 04 §1.6). Every figure is a real fact (plans/03 §4.1):
//   lastUsedAt = newest of: Claude Code's last conversation write in the folder (also launches outside the
//                dashboard), the dashboard's last launch.  branch = .git/HEAD.  running = OS processes' cwd.
// The number of conversations is NOT shown before Phase 2: counting files would count empty sessions.
import { owningProjectKey } from '../../domain/project/project-ownership.ts';
import { allowedProjectActions, projectState, type ProjectAction, type ProjectState } from '../../domain/project/project-policy.ts';
import { suggestedProjectName, type Project } from '../../domain/project/project.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { AccountRepository } from '../ports/account-repository.ts';
import type { ClaudeSessionManager } from '../ports/claude-session-manager.ts';
import type { LaunchLog, LaunchMode } from '../ports/launch-log.ts';
import type { ProjectFolders } from '../ports/project-folders.ts';
import type { ProjectRepository } from '../ports/project-repository.ts';

export interface ProjectView {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly color: string;
  readonly pinned: boolean;
  readonly state: ProjectState;
  readonly allowedActions: readonly ProjectAction[];
  readonly branch: string | null;
  /** ISO; null when Claude Code was never used there. */
  readonly lastUsedAt: string | null;
  readonly lastLaunch: { readonly at: string; readonly mode: LaunchMode; readonly accountEmail: string | null } | null;
}

export interface FolderSuggestion {
  readonly path: string;
  readonly lastUsedAt: string | null;
}

export interface PathInspection {
  readonly path: string;
  readonly suggestedName: string;
  readonly gitRoot: string | null;
  readonly alreadyAdded: { readonly id: string; readonly name: string } | null;
}

export interface ProjectQueriesDeps {
  readonly projects: ProjectRepository;
  readonly folders: ProjectFolders;
  readonly launches: LaunchLog;
  readonly accounts: Pick<AccountRepository, 'findById'>;
  readonly sessions: Pick<ClaudeSessionManager, 'list'>;
}

const MAX_SUGGESTIONS = 8;
const newest = (a: string | null, b: string | null) => (!a ? b : !b ? a : a > b ? a : b);

export class ProjectQueries {
  readonly #deps: ProjectQueriesDeps;

  constructor(deps: ProjectQueriesDeps) {
    this.#deps = deps;
  }

  /** Pinned first, then most recently used, then by name. */
  async list(): Promise<ProjectView[]> {
    const last = this.#deps.launches.lastByProject();
    const views = await Promise.all(this.#deps.projects.findAll().map((p) => this.#view(p, last)));
    return views.sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) || (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? '') || a.name.localeCompare(b.name),
    );
  }

  async get(id: string): Promise<ProjectView> {
    const project = this.#deps.projects.findById(id);
    if (!project) throw new DomainError('PROJECT_NOT_FOUND');
    return this.#view(project, this.#deps.launches.lastByProject());
  }

  /** Folders Claude Code was opened in that are not projects yet (still existing), most recent first. */
  async suggestions(): Promise<FolderSuggestion[]> {
    const { folders, projects } = this.#deps;
    const taken = new Set(projects.findAll().map((p) => folders.keyOf(p.path)));
    const seen = new Set<string>();
    const found: string[] = [];
    for (const raw of folders.launchedFolders()) {
      let info;
      try {
        info = folders.inspect(raw); // skips missing folders, home, drive roots
      } catch {
        continue;
      }
      if (taken.has(info.pathKey) || seen.has(info.pathKey)) continue;
      seen.add(info.pathKey);
      found.push(info.path);
    }
    const out = await Promise.all(found.map(async (path) => ({ path, lastUsedAt: await folders.lastConversationAt(path) })));
    return out.sort((a, b) => (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? '')).slice(0, MAX_SUGGESTIONS);
  }

  /** What the add form shows while the owner types a folder; PROJECT_DIR_* errors when unusable. */
  inspectPath(path: string): PathInspection {
    const { folders, projects } = this.#deps;
    const info = folders.inspect(path);
    const existing = projects.findByPathKey(info.pathKey);
    const gitRoot = folders.gitInfo(info.path).root;
    return {
      path: info.path,
      suggestedName: suggestedProjectName(info.path),
      gitRoot: gitRoot && folders.keyOf(gitRoot) !== info.pathKey ? gitRoot : null,
      alreadyAdded: existing ? { id: existing.id, name: existing.name } : null,
    };
  }

  /** Claude Code processes running in each project's folder (or below it; nested projects: the deepest). */
  async running(): Promise<Record<string, number>> {
    const { folders, projects, sessions } = this.#deps;
    const byKey = new Map(projects.findAll().map((p) => [folders.keyOf(p.path), p.id]));
    const keys = [...byKey.keys()];
    const counts: Record<string, number> = {};
    for (const s of (await sessions.list()).sessions) {
      const owner = s.cwd ? owningProjectKey(folders.keyOf(s.cwd), keys) : null;
      const id = owner ? byKey.get(owner) : undefined;
      if (id) counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  }

  async #view(p: Project, last: ReturnType<LaunchLog['lastByProject']>): Promise<ProjectView> {
    const { folders, accounts } = this.#deps;
    const state = projectState(folders.exists(p.path));
    const launch = last.get(p.id) ?? null;
    const ready = state === 'ready';
    return {
      id: p.id,
      name: p.name,
      path: p.path,
      color: p.color,
      pinned: p.pinned,
      state,
      allowedActions: allowedProjectActions(state),
      branch: ready ? folders.gitInfo(p.path).branch : null,
      lastUsedAt: newest(ready ? await folders.lastConversationAt(p.path) : null, launch?.launchedAt ?? null),
      lastLaunch: launch
        ? {
            at: launch.launchedAt,
            mode: launch.mode,
            accountEmail: launch.accountId ? (accounts.findById(launch.accountId)?.profile?.email ?? null) : null,
          }
        : null,
    };
  }
}
