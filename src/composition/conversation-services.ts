// Part of the composition root: the conversations of a project (plans/05-conversations-implementation.md) and opening
// Claude Code for a project (new / resume / fork a conversation / a turn branch, plans/09). Wiring only, kept apart from app-services.ts (size
// limit). Shares app-services' app.db and adapters; the list and the launcher share ONE running-sessions cache.
import { ConversationIndexer } from '../application/conversations/conversation-indexer.ts';
import { ConversationQueries } from '../application/conversations/conversation-queries.ts';
import { MarkConversation } from '../application/conversations/mark-conversation.ts';
import type { AccountRepository } from '../application/ports/account-repository.ts';
import type { AppSettings } from '../application/ports/app-settings.ts';
import type { ClaudeConfigs } from '../application/ports/claude-configs.ts';
import type { ClaudeSessionManager } from '../application/ports/claude-session-manager.ts';
import type { EventPublisher } from '../application/ports/event-bus.ts';
import type { LaunchLog } from '../application/ports/launch-log.ts';
import type { MachineLockPort } from '../application/ports/machine-lock.ts';
import type { ProjectFolders } from '../application/ports/project-folders.ts';
import type { ProjectRepository } from '../application/ports/project-repository.ts';
import type { TerminalLauncher } from '../application/ports/terminal-launcher.ts';
import type { TurnBrancher } from '../application/ports/turn-brancher.ts';
import type { LaunchAccounts } from '../application/projects/launch-account.ts';
import { LaunchProject } from '../application/projects/launch-project.ts';
import { OpenFolder } from '../application/projects/open-folder.ts';
import { CachedRunningSessions } from '../infrastructure/claude-code/cached-running-sessions.ts';
import { FsTranscriptStore } from '../infrastructure/claude-code/conversations/fs-transcript-store.ts';
import { TranscriptLineParser } from '../infrastructure/claude-code/conversations/transcript-line-parser.ts';
import { SqliteConversationIndex } from '../infrastructure/persistence/sqlite/sqlite-conversation-index.ts';
import { SqliteConversationMarks } from '../infrastructure/persistence/sqlite/sqlite-conversation-marks.ts';
import type { SqliteDatabase } from '../infrastructure/persistence/sqlite/sqlite-database.ts';
import { SqliteTurnBranchLog } from '../infrastructure/persistence/sqlite/sqlite-turn-branch-log.ts';

export interface ConversationServiceDeps {
  readonly db: SqliteDatabase;
  readonly projects: ProjectRepository;
  readonly folders: ProjectFolders;
  readonly launches: LaunchLog;
  readonly accounts: Pick<AccountRepository, 'findById'>;
  readonly claudeSessions: Pick<ClaudeSessionManager, 'list'>;
  readonly configs: Pick<ClaudeConfigs, 'live'>;
  readonly launchAccounts: LaunchAccounts;
  readonly lock: Pick<MachineLockPort, 'holder'>;
  readonly terminal: Pick<TerminalLauncher, 'open'>;
  readonly settings: Pick<AppSettings, 'all'>;
  readonly events: EventPublisher;
  /** Makes turn branches; `probe()` (if it has one) runs at warm-up. */
  readonly turnBrancher: TurnBrancher & { probe?: () => Promise<unknown> };
}

export function composeConversationServices(d: ConversationServiceDeps) {
  const { db, projects, folders, launches, accounts } = d;
  const index = new SqliteConversationIndex(db);
  const marks = new SqliteConversationMarks(db);
  const transcripts = new FsTranscriptStore(() => d.configs.live().projectsDir, TranscriptLineParser.load());
  const indexer = new ConversationIndexer({ projects, folders, transcripts, index, marks });
  const branches = new SqliteTurnBranchLog(db);
  const turnBranching = () => d.turnBrancher.available().state !== 'unavailable';
  const conversationQueries = new ConversationQueries({
    projects,
    folders,
    index,
    marks,
    running: new CachedRunningSessions(d.claudeSessions),
    launches,
    accounts,
    indexer,
    transcripts,
    branches,
    turnBranching,
  });
  return {
    conversationQueries,
    markConversation: new MarkConversation({ conversations: conversationQueries, marks }),
    launchProject: new LaunchProject({
      projects,
      folders,
      accounts: d.launchAccounts,
      lock: d.lock,
      conversations: conversationQueries,
      index,
      launcher: d.terminal,
      launches,
      settings: d.settings,
      events: d.events,
      turnBranches: { brancher: d.turnBrancher, transcripts, branches, log: (line) => console.log(line) },
      indexer,
    }),
    openFolder: new OpenFolder({
      folders,
      projects,
      accounts: d.launchAccounts,
      lock: d.lock,
      launcher: d.terminal,
      launches,
      settings: d.settings,
    }),
    turnBranches: branches,
    /** Startup, in the background: index every project's transcripts once (failures only mean a cold index). */
    warmUpConversations: (): Promise<void> =>
      Promise.all([indexer.refresh(), d.turnBrancher.probe?.()]).then(
        () => undefined,
        () => undefined,
      ),
  };
}
