// Use case: open Claude Code in a project's folder, with the machine's account (single-active-account
// model), in the terminal the owner chose. Order (plan 04 §2.2, plan 05 §5.9):
//   policy (folder exists) -> an account is logged in to ~/.claude -> no switch running (rule 1)
//   -> which conversation: new = an id made here (--session-id); resume / fork = the one the owner chose in the list
//      (decision 53: nothing guesses "the latest"), allowed by its state (conversation-policy: a running one asks
//      first, a background one only copies) -> where: the folder Claude Code keeps it under, else the project folder
//      (Claude Code finds a session by id in any project since 2.1.223)
//   -> open the terminal -> record the launch (project, account, conversation) -> ProjectLaunched
import { openAs, type IfRunning } from '../../domain/conversation/conversation-policy.ts';
import { assertProjectAllowed, projectState } from '../../domain/project/project-policy.ts';
import type { Project } from '../../domain/project/project.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { TerminalApp } from '../../domain/settings/app-settings.ts';
import type { ConversationQueries } from '../conversations/conversation-queries.ts';
import type { AppSettings } from '../ports/app-settings.ts';
import type { ConversationIndex } from '../ports/conversation-index.ts';
import type { EventPublisher } from '../ports/event-bus.ts';
import type { LaunchLog, LaunchMode } from '../ports/launch-log.ts';
import type { MachineLockPort } from '../ports/machine-lock.ts';
import type { ProjectFolders } from '../ports/project-folders.ts';
import type { ConfigOwner } from '../ports/project-memory.ts';
import type { ProjectRepository } from '../ports/project-repository.ts';
import type { ClaudeSessionSpec, TerminalLauncher } from '../ports/terminal-launcher.ts';

export type LaunchRequest =
  { readonly mode: 'new' } | { readonly mode: 'resume' | 'fork'; readonly sessionId: string; readonly ifRunning?: IfRunning | null };

export interface LaunchResult {
  readonly mode: LaunchMode;
  /** The conversation opened (for a copy: the copy's id). */
  readonly sessionId: string;
  readonly cwd: string;
  readonly terminal: TerminalApp;
  readonly accountEmail: string;
  /** A copy was opened: the conversation it copies. */
  readonly forkedFrom: string | null;
}

export interface LaunchProjectDeps {
  readonly projects: Pick<ProjectRepository, 'findById'>;
  readonly folders: Pick<ProjectFolders, 'exists'>;
  /** Who ~/.claude belongs to (AccountReader.configOwner). */
  readonly owner: () => ConfigOwner;
  readonly lock: Pick<MachineLockPort, 'holder'>;
  readonly conversations: Pick<ConversationQueries, 'get'>;
  readonly index: Pick<ConversationIndex, 'get'>;
  readonly launcher: Pick<TerminalLauncher, 'open'>;
  readonly launches: Pick<LaunchLog, 'record'>;
  readonly settings: Pick<AppSettings, 'all'>;
  readonly events: EventPublisher;
  readonly newSessionId?: () => string;
  readonly now?: () => Date;
}

export class LaunchProject {
  readonly #deps: LaunchProjectDeps;

  constructor(deps: LaunchProjectDeps) {
    this.#deps = deps;
  }

  async execute(id: string, request: LaunchRequest): Promise<LaunchResult> {
    const d = this.#deps;
    const project = d.projects.findById(id);
    if (!project) throw new DomainError('PROJECT_NOT_FOUND');
    assertProjectAllowed(projectState(d.folders.exists(project.path)), 'launch', project.path);
    const owner = d.owner();
    if (!owner.email) throw new DomainError('NO_ACTIVE_ACCOUNT');
    if (d.lock.holder()) throw new DomainError('SWITCH_IN_PROGRESS');

    const { session, cwd } = await this.#what(project, request);
    const terminal = d.settings.all().terminal;
    await d.launcher.open({
      target: { id: owner.id, envConfigDir: null, profile: { email: owner.email } },
      session,
      cwd,
      title: project.name,
      terminal,
    });

    const mode: LaunchMode = session.kind;
    const opened = session.kind === 'fork' ? session.copyId : session.sessionId;
    const at = (d.now?.() ?? new Date()).toISOString();
    const accountId = owner.id === 'live' ? null : owner.id; // logged in as an account not saved in the dashboard
    d.launches.record({ projectId: project.id, accountId, sessionId: opened, mode, cwd, launchedAt: at });
    d.events.publish({ type: 'ProjectLaunched', projectId: project.id, sessionId: opened, mode });
    const forkedFrom = session.kind === 'fork' ? session.sessionId : null;
    return { mode, sessionId: opened, cwd, terminal, accountEmail: owner.email, forkedFrom };
  }

  /** Which conversation Claude Code opens and where: a new one in the project, or the chosen one where it lives. */
  async #what(project: Project, request: LaunchRequest): Promise<{ session: ClaudeSessionSpec; cwd: string }> {
    const d = this.#deps;
    const newId = d.newSessionId ?? (() => globalThis.crypto.randomUUID());
    if (request.mode === 'new') return { session: { kind: 'new', sessionId: newId() }, cwd: project.path };
    const chosen = await d.conversations.get(project.id, request.sessionId);
    const kind = openAs(chosen.state, request.mode, request.ifRunning ?? null);
    const session: ClaudeSessionSpec =
      kind === 'fork' ? { kind, sessionId: chosen.sessionId, copyId: newId() } : { kind, sessionId: chosen.sessionId };
    // Where Claude Code keeps it; gone (a deleted worktree…) -> the project folder, Claude Code finds it by id
    const home = d.index.get(chosen.sessionId)?.summary.homeCwd;
    return { session, cwd: home && d.folders.exists(home) ? home : project.path };
  }
}
