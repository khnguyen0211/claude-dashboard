// Use case: open Claude Code in a project's folder, with the machine's account or another connected one in a terminal of its
// own (launch-account.ts, plans/16), in the terminal app the owner chose. Order (plan 04 §2.2, plan 05 §5.9, plan 09 §3.1):
//   policy (folder exists) -> the account may open a project -> no switch running (rule 1)
//   -> which conversation: new = an id made here (--session-id); resume / fork = the one the owner chose in the list
//      (decision 53: nothing guesses "the latest"), allowed by its state (conversation-policy: a running one asks
//      first, a background one only copies); turn-branch = a NEW conversation cut after a chosen turn of it
//      (launch-turn-branch.ts), then resumed -> where: the folder Claude Code keeps it under, else the project folder
//      (Claude Code finds a session by id in any project since 2.1.223)
//   -> still no switch (finding the conversation or branching it takes seconds) and the account as it is NOW
//   -> another account: its config folder shares the owner's setup -> open the terminal -> record the launch (project, account, conversation) -> ProjectLaunched
import { assertConversationAllowed, openAs, type IfRunning } from '../../domain/conversation/conversation-policy.ts';
import { assertProjectAllowed, projectState } from '../../domain/project/project-policy.ts';
import type { Project } from '../../domain/project/project.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { TerminalApp } from '../../domain/settings/app-settings.ts';
import type { ConversationIndexer } from '../conversations/conversation-indexer.ts';
import type { ConversationQueries } from '../conversations/conversation-queries.ts';
import type { AppSettings } from '../ports/app-settings.ts';
import type { ConversationIndex } from '../ports/conversation-index.ts';
import type { EventPublisher } from '../ports/event-bus.ts';
import type { LaunchLog, LaunchMode } from '../ports/launch-log.ts';
import type { MachineLockPort } from '../ports/machine-lock.ts';
import type { ProjectFolders } from '../ports/project-folders.ts';
import type { ProjectRepository } from '../ports/project-repository.ts';
import type { KnownSessionSpec, TerminalLauncher } from '../ports/terminal-launcher.ts';
import type { LaunchAccounts } from './launch-account.ts';
import { makeTurnBranch, type MadeTurnBranch, type TurnBranchDeps } from './launch-turn-branch.ts';

/** `accountId`: the account of this terminal; absent / null = the machine's. */
export type LaunchRequest = { readonly accountId?: string | null } & (
  | { readonly mode: 'new' }
  | { readonly mode: 'resume' | 'fork'; readonly sessionId: string; readonly ifRunning?: IfRunning | null }
  | { readonly mode: 'turn-branch'; readonly sessionId: string; readonly branchPoint: string }
);

export interface LaunchResult {
  readonly mode: LaunchMode;
  /** The conversation opened (for a copy: the copy's id; for a turn branch: the branch's id). */
  readonly sessionId: string;
  readonly cwd: string;
  readonly terminal: TerminalApp;
  readonly accountEmail: string;
  /** A copy was opened: the conversation it copies. */
  readonly forkedFrom: string | null;
  /** A turn branch was opened: the conversation and the turn (0 = the first) it was cut after. */
  readonly branchedFrom: { readonly sessionId: string; readonly turn: number } | null;
}

export interface LaunchProjectDeps {
  readonly projects: Pick<ProjectRepository, 'findById'>;
  readonly folders: Pick<ProjectFolders, 'exists'>;
  readonly accounts: Pick<LaunchAccounts, 'resolve' | 'prepare'>;
  readonly lock: Pick<MachineLockPort, 'holder'>;
  readonly conversations: Pick<ConversationQueries, 'get'>;
  readonly index: Pick<ConversationIndex, 'get'>;
  readonly launcher: Pick<TerminalLauncher, 'open'>;
  readonly launches: Pick<LaunchLog, 'record'>;
  readonly settings: Pick<AppSettings, 'all'>;
  readonly events: EventPublisher;
  /** Turn branches (plan 09): making them, and the index refresh that lists a new one right away. */
  readonly turnBranches: Omit<TurnBranchDeps, 'events' | 'now'>;
  readonly indexer: Pick<ConversationIndexer, 'refresh'>;
  readonly newSessionId?: () => string;
  readonly now?: () => Date;
}

interface Opening {
  readonly session: KnownSessionSpec;
  readonly cwd: string;
  readonly branch: MadeTurnBranch | null;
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
    let account = d.accounts.resolve(request.accountId ?? null);
    if (d.lock.holder()) throw new DomainError('SWITCH_IN_PROGRESS');

    const { session, cwd, branch } = await this.#what(project, request, account.accountId);
    const terminal = d.settings.all().terminal;
    try {
      if (d.lock.holder()) throw new DomainError('SWITCH_IN_PROGRESS');
      account = d.accounts.resolve(request.accountId ?? null);
      d.accounts.prepare(account);
      await d.launcher.open({
        target: account.target,
        session,
        cwd,
        title: account.ownConfig ? `${project.name} · ${account.email}` : project.name, // which tab is which account
        terminal,
      });
    } catch (err) {
      if (!branch) throw err;
      branch.finish(false, DomainError.is(err) ? err.code : 'INTERNAL');
      throw new DomainError('TURN_BRANCH_OPEN_FAILED', {}, { cause: err });
    } finally {
      if (branch) void d.indexer.refresh(project.id).catch(() => undefined); // listed right away, opened or not
    }
    branch?.finish(true);

    const mode: LaunchMode = branch ? 'turn-branch' : session.kind;
    const opened = session.kind === 'fork' ? session.copyId : session.sessionId;
    const at = (d.now?.() ?? new Date()).toISOString();
    d.launches.record({ projectId: project.id, accountId: account.accountId, sessionId: opened, mode, cwd, launchedAt: at });
    const forkedFrom = session.kind === 'fork' ? session.sessionId : null;
    const branchedFrom = branch && request.mode === 'turn-branch' ? { sessionId: request.sessionId, turn: branch.turn } : null;
    d.events.publish({
      type: 'ProjectLaunched',
      projectId: project.id,
      sessionId: opened,
      mode,
      copyOf: forkedFrom ?? branchedFrom?.sessionId ?? null,
    });
    return { mode, sessionId: opened, cwd, terminal, accountEmail: account.email, forkedFrom, branchedFrom };
  }

  /** Which conversation Claude Code opens and where: a new one in the project, or the chosen one where it lives. */
  async #what(project: Project, request: LaunchRequest, accountId: string | null): Promise<Opening> {
    const d = this.#deps;
    const newId = d.newSessionId ?? (() => globalThis.crypto.randomUUID());
    if (request.mode === 'new') return { session: { kind: 'new', sessionId: newId() }, cwd: project.path, branch: null };
    const chosen = await d.conversations.get(project.id, request.sessionId);
    const row = d.index.get(chosen.sessionId);
    // Where Claude Code keeps it; gone (a deleted worktree…) -> the project folder, Claude Code finds it by id
    const home = row?.summary.homeCwd;
    const cwd = home && d.folders.exists(home) ? home : project.path;
    if (request.mode === 'turn-branch') {
      assertConversationAllowed(chosen.state, 'turnBranch');
      if (!row) throw new DomainError('CONVERSATION_NOT_FOUND');
      const branch = await makeTurnBranch(
        { ...d.turnBranches, events: d.events, ...(d.now ? { now: d.now } : {}) },
        {
          projectId: project.id,
          accountId,
          target: { envConfigDir: null }, // conversations live in ~/.claude, whichever account opens them
          sourceSessionId: chosen.sessionId,
          file: row.file,
          point: request.branchPoint,
          toolVersion: row.summary.ccVersion,
        },
      );
      return { session: { kind: 'resume', sessionId: branch.sessionId }, cwd, branch }; // the branch lives next to the original
    }
    const kind = openAs(chosen.state, request.mode, request.ifRunning ?? null);
    const session: KnownSessionSpec =
      kind === 'fork' ? { kind, sessionId: chosen.sessionId, copyId: newId() } : { kind, sessionId: chosen.sessionId };
    return { session, cwd, branch: null };
  }
}
