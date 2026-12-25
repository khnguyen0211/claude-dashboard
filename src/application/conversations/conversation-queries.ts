// Read side of a project's conversations (plan 05 §6). The list answers at once from the index and starts a
// background refresh (its progress is returned as `indexing`), so a first visit shows rows as they come.
// `read` gives a page of one conversation's turns, from its transcript (only the active branch, plan 05 §5.6).
// Which conversations: started in the project folder or below it, owned by the DEEPEST project (nested
// projects), and only those Claude Code's own /resume lists (decision 48).
import { conversationState, allowedConversationActions, type RunningKind } from '../../domain/conversation/conversation-policy.ts';
import { conversationTitle, isListed } from '../../domain/conversation/conversation-rules.ts';
import { foldTurns, TURN_PAGE_SIZE } from '../../domain/conversation/conversation-turns.ts';
import { normalizeSearch } from '../../domain/conversation/fold-facts.ts';
import { owningProjectKey } from '../../domain/project/project-ownership.ts';
import { assertProjectAllowed, projectState } from '../../domain/project/project-policy.ts';
import type { Project } from '../../domain/project/project.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { AccountRepository } from '../ports/account-repository.ts';
import type { ConversationIndex, IndexedConversation } from '../ports/conversation-index.ts';
import { NO_MARK, type ConversationMark, type ConversationMarks } from '../ports/conversation-marks.ts';
import type { LaunchLog } from '../ports/launch-log.ts';
import type { ProjectFolders } from '../ports/project-folders.ts';
import type { ProjectRepository } from '../ports/project-repository.ts';
import type { RunningSessions } from '../ports/running-sessions.ts';
import type { TranscriptStore } from '../ports/transcript-store.ts';
import type { TurnBranchLog } from '../ports/turn-branch-log.ts';
import type { ConversationIndexer } from './conversation-indexer.ts';
import type { ConversationFilter, ConversationListView, ConversationView, TurnPageView } from './conversation-view.ts';

export interface ConversationQueriesDeps {
  readonly projects: Pick<ProjectRepository, 'findAll' | 'findById'>;
  readonly folders: Pick<ProjectFolders, 'keyOf' | 'exists'>;
  readonly index: Pick<ConversationIndex, 'get' | 'under'>;
  readonly marks: Pick<ConversationMarks, 'of'>;
  readonly running: RunningSessions;
  readonly launches: Pick<LaunchLog, 'lastBySession'>;
  readonly accounts: Pick<AccountRepository, 'findById'>;
  readonly indexer: Pick<ConversationIndexer, 'refresh' | 'progress'>;
  readonly transcripts: Pick<TranscriptStore, 'readPage' | 'exists'>;
  /** Turn branches the dashboard made (plans/09 §4.4): "⑂ Branched from …". */
  readonly branches: Pick<TurnBranchLog, 'originsOf'>;
  /** False when what makes turn branches is unavailable: no turnBranch action, no branch point. */
  readonly turnBranching: () => boolean;
}

/** "hidden:" (or its Vietnamese word) typed in the search box lists hidden conversations (with or without the diacritic). */
const HIDDEN_PREFIX = /^\s*(hidden|ẩn|an):\s*/i;

export class ConversationQueries {
  readonly #deps: ConversationQueriesDeps;

  constructor(deps: ConversationQueriesDeps) {
    this.#deps = deps;
  }

  async list(projectId: string, filter: ConversationFilter = {}): Promise<ConversationListView> {
    const project = this.#project(projectId);
    this.#deps.indexer.refresh(project.id).catch(() => undefined); // background; a failed read is retried next time
    const raw = filter.q ?? '';
    const hidden = HIDDEN_PREFIX.test(raw);
    const rows = this.#owned(project, normalizeSearch(raw.replace(HIDDEN_PREFIX, '')));
    const views = await this.#views(project, rows);
    const items = views.filter((v) => v.hidden === hidden && (!filter.starred || v.starred) && (!filter.running || v.running));
    return { items, indexing: this.#deps.indexer.progress(project.id) };
  }

  /** One conversation of the project; CONVERSATION_NOT_FOUND when it is not one (or not one Claude Code lists). */
  async get(projectId: string, sessionId: string): Promise<ConversationView> {
    const project = this.#project(projectId);
    const [view] = await this.#views(project, [this.#row(project, sessionId)]);
    return view as ConversationView;
  }

  /** Up to TURN_PAGE_SIZE turns before turn `before` (null = the latest); TRANSCRIPT_UNREADABLE in an unknown format. */
  async read(projectId: string, sessionId: string, before: number | null = null): Promise<TurnPageView> {
    const row = this.#row(this.#project(projectId), sessionId);
    if (!row.readable) throw new DomainError('TRANSCRIPT_UNREADABLE');
    if (!this.#deps.transcripts.exists(row.file)) throw new DomainError('CONVERSATION_NOT_FOUND'); // deleted since indexed
    const page = await this.#deps.transcripts.readPage(row.file, before, TURN_PAGE_SIZE);
    const branching = this.#deps.turnBranching();
    const turns = foldTurns(page.facts, page.first).map((t, i) => ({
      ...t,
      branchPoint: branching ? (page.branchPoints[i] ?? null) : null,
    }));
    return { turns, total: page.total, hasMore: page.first > 0 };
  }

  /** The index row of one of the project's listed conversations; CONVERSATION_NOT_FOUND otherwise. */
  #row(project: Project, sessionId: string): IndexedConversation {
    const row = this.#deps.index.get(sessionId.toLowerCase());
    if (!row || !this.#belongs(project, row)) throw new DomainError('CONVERSATION_NOT_FOUND');
    return row;
  }

  #project(projectId: string): Project {
    const { projects, folders } = this.#deps;
    const project = projects.findById(projectId);
    if (!project) throw new DomainError('PROJECT_NOT_FOUND');
    assertProjectAllowed(projectState(folders.exists(project.path)), 'viewConversations', project.path);
    return project;
  }

  #owned(project: Project, search: string): IndexedConversation[] {
    const keys = this.#projectKeys();
    const key = this.#deps.folders.keyOf(project.path);
    return this.#deps.index.under(key, search).filter((c) => this.#belongs(project, c, keys));
  }

  #belongs(project: Project, c: IndexedConversation, keys = this.#projectKeys()): boolean {
    const key = this.#deps.folders.keyOf(project.path);
    return c.homeCwdKey !== null && owningProjectKey(c.homeCwdKey, keys) === key && isListed(c.summary, c.readable);
  }

  #projectKeys(): string[] {
    return this.#deps.projects.findAll().map((p) => this.#deps.folders.keyOf(p.path));
  }

  async #views(project: Project, rows: readonly IndexedConversation[]): Promise<ConversationView[]> {
    const { marks, running, launches, accounts, folders, branches, index } = this.#deps;
    const ids = rows.map((r) => r.summary.sessionId);
    const [byMark, byLaunch, live] = [marks.of(ids), launches.lastBySession(ids), await running.bySessionId()];
    const origins = branches.originsOf(ids);
    const branching = this.#deps.turnBranching();
    const titleOf = (sid: string) => {
      const source = index.get(sid);
      return source?.readable ? conversationTitle(source.summary) : null;
    };
    const projectKey = folders.keyOf(project.path);
    return rows.map((row) => {
      const s = row.summary;
      const mark: ConversationMark = byMark.get(s.sessionId) ?? NO_MARK;
      const kind: RunningKind = live.get(s.sessionId) ?? null;
      const state = conversationState(s, row.readable, kind);
      const launch = byLaunch.get(s.sessionId);
      return {
        sessionId: s.sessionId,
        title: row.readable ? conversationTitle(s) : null,
        lastActivityAt: s.lastActivityAt,
        turns: s.prompts,
        branch: s.branch,
        cwdRel: row.homeCwdKey && row.homeCwdKey !== projectKey && s.homeCwd ? s.homeCwd.slice(projectKey.length + 1) : '',
        source: s.startedFrom,
        running: kind !== null,
        starred: mark.starred,
        hidden: mark.hidden,
        state,
        allowedActions: allowedConversationActions(state).filter((a) => branching || a !== 'turnBranch'),
        lastLaunch: launch
          ? { at: launch.launchedAt, accountEmail: launch.accountId ? (accounts.findById(launch.accountId)?.profile?.email ?? null) : null }
          : null,
        branchedFrom: ((o) => (o ? { sessionId: o.sourceSessionId, title: titleOf(o.sourceSessionId), turn: o.sourceTurn } : null))(
          origins.get(s.sessionId),
        ),
      };
    });
  }
}
