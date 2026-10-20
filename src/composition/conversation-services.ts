// Part of the composition root: the conversations of a project (plans/05-conversations-implementation.md).
// Wiring only, kept apart from app-services.ts (size limit). Shares app-services' app.db and adapters.
import { ConversationIndexer } from '../application/conversations/conversation-indexer.ts';
import { ConversationQueries } from '../application/conversations/conversation-queries.ts';
import { MarkConversation } from '../application/conversations/mark-conversation.ts';
import type { AccountRepository } from '../application/ports/account-repository.ts';
import type { ClaudeConfigs } from '../application/ports/claude-configs.ts';
import type { ClaudeSessionManager } from '../application/ports/claude-session-manager.ts';
import type { LaunchLog } from '../application/ports/launch-log.ts';
import type { ProjectFolders } from '../application/ports/project-folders.ts';
import type { ProjectRepository } from '../application/ports/project-repository.ts';
import { CachedRunningSessions } from '../infrastructure/claude-code/cached-running-sessions.ts';
import { FsTranscriptStore } from '../infrastructure/claude-code/conversations/fs-transcript-store.ts';
import { TranscriptLineParser } from '../infrastructure/claude-code/conversations/transcript-line-parser.ts';
import { SqliteConversationIndex } from '../infrastructure/persistence/sqlite/sqlite-conversation-index.ts';
import { SqliteConversationMarks } from '../infrastructure/persistence/sqlite/sqlite-conversation-marks.ts';
import type { SqliteDatabase } from '../infrastructure/persistence/sqlite/sqlite-database.ts';

export interface ConversationServiceDeps {
  readonly db: SqliteDatabase;
  readonly projects: ProjectRepository;
  readonly folders: ProjectFolders;
  readonly launches: LaunchLog;
  readonly accounts: Pick<AccountRepository, 'findById'>;
  readonly claudeSessions: Pick<ClaudeSessionManager, 'list'>;
  readonly configs: Pick<ClaudeConfigs, 'live'>;
}

export function composeConversationServices({
  db,
  projects,
  folders,
  launches,
  accounts,
  claudeSessions,
  configs,
}: ConversationServiceDeps) {
  const index = new SqliteConversationIndex(db);
  const marks = new SqliteConversationMarks(db);
  const transcripts = new FsTranscriptStore(() => configs.live().projectsDir, TranscriptLineParser.load());
  const indexer = new ConversationIndexer({ projects, folders, transcripts, index, marks });
  const conversationQueries = new ConversationQueries({
    projects,
    folders,
    index,
    marks,
    running: new CachedRunningSessions(claudeSessions),
    launches,
    accounts,
    indexer,
  });
  return {
    conversationQueries,
    markConversation: new MarkConversation({ conversations: conversationQueries, marks }),
    /** Startup, in the background: index every project's transcripts once (failures only mean a cold index). */
    warmUpConversations: (): Promise<void> => indexer.refresh().catch(() => undefined),
  };
}
