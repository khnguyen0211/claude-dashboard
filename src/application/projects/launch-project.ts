// Use case: open Claude Code in a project's folder, with the machine's account (single-active-account
// model), in the terminal the owner chose. Order (plan 04 §2.2):
//   policy (folder exists) -> an account is logged in to ~/.claude -> no switch running (rule 1)
//   -> which conversation: new = an id made here (--session-id), continue = the latest WITH a reply (else new)
//   -> open the terminal -> record the launch (project, account, conversation) -> ProjectLaunched
// Phase 2 adds resume / fork of a chosen conversation.
import { assertProjectAllowed, projectState } from '../../domain/project/project-policy.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { TerminalApp } from '../../domain/settings/app-settings.ts';
import type { AppSettings } from '../ports/app-settings.ts';
import type { ConversationPicker } from '../ports/conversation-picker.ts';
import type { EventPublisher } from '../ports/event-bus.ts';
import type { LaunchLog, LaunchMode } from '../ports/launch-log.ts';
import type { MachineLockPort } from '../ports/machine-lock.ts';
import type { ProjectFolders } from '../ports/project-folders.ts';
import type { ConfigOwner } from '../ports/project-memory.ts';
import type { ProjectRepository } from '../ports/project-repository.ts';
import type { ClaudeSessionSpec, TerminalLauncher } from '../ports/terminal-launcher.ts';

export type LaunchRequestMode = 'new' | 'continue';

export interface LaunchResult {
  readonly mode: LaunchMode;
  readonly sessionId: string;
  readonly cwd: string;
  readonly terminal: TerminalApp;
  readonly accountEmail: string;
}

export interface LaunchProjectDeps {
  readonly projects: Pick<ProjectRepository, 'findById'>;
  readonly folders: Pick<ProjectFolders, 'exists'>;
  /** Who ~/.claude belongs to (AccountReader.configOwner). */
  readonly owner: () => ConfigOwner;
  readonly lock: Pick<MachineLockPort, 'holder'>;
  readonly picker: ConversationPicker;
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

  async execute(id: string, requested: LaunchRequestMode): Promise<LaunchResult> {
    const d = this.#deps;
    const project = d.projects.findById(id);
    if (!project) throw new DomainError('PROJECT_NOT_FOUND');
    assertProjectAllowed(projectState(d.folders.exists(project.path)), 'launch', project.path);
    const owner = d.owner();
    if (!owner.email) throw new DomainError('NO_ACTIVE_ACCOUNT');
    if (d.lock.holder()) throw new DomainError('SWITCH_IN_PROGRESS');

    const latest = requested === 'continue' ? d.picker.latestWithReply(project.path) : null;
    const mode: LaunchMode = latest ? 'continue' : 'new';
    const session: ClaudeSessionSpec = latest
      ? { kind: 'resume', sessionId: latest, fork: false }
      : { kind: 'new', sessionId: (d.newSessionId ?? (() => globalThis.crypto.randomUUID()))() };
    const terminal = d.settings.all().terminal;
    await d.launcher.open({
      target: { id: owner.id, envConfigDir: null, profile: { email: owner.email } },
      session,
      cwd: project.path,
      title: project.name,
      terminal,
    });

    const at = (d.now?.() ?? new Date()).toISOString();
    const accountId = owner.id === 'live' ? null : owner.id; // logged in as an account not saved in the dashboard
    d.launches.record({ projectId: project.id, accountId, sessionId: session.sessionId, mode, cwd: project.path, launchedAt: at });
    d.events.publish({ type: 'ProjectLaunched', projectId: project.id, sessionId: session.sessionId, mode });
    return { mode, sessionId: session.sessionId, cwd: project.path, terminal, accountEmail: owner.email };
  }
}
