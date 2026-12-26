// The conversation index (app.db, table `conversations`): a cache of what each Claude Code transcript says,
// so a project's list does not re-read hundreds of MB. Rebuilt from the transcripts at any time; a row goes
// away with its transcript (decision 49). The owner's ★ / hidden marks live apart (ConversationMarks).
import type { ConversationSummary } from '../../domain/conversation/conversation-summary.ts';

export interface IndexedConversation {
  readonly summary: ConversationSummary;
  /** Comparison key of summary.homeCwd (ProjectFolders.keyOf): which project owns the conversation. */
  readonly homeCwdKey: string | null;
  readonly file: string;
  /** Size and modification time when it was indexed: unchanged files are not read again. */
  readonly size: number;
  readonly mtimeMs: number;
  /** Bytes read so far (always right after a newline): a grown file is read from here. */
  readonly indexedBytes: number;
  /** False when Claude Code wrote it in a format the dashboard does not know (decision 50). */
  readonly readable: boolean;
  /** TranscriptStore.readerVersion it was read with. */
  readonly readerVersion: number;
}

export interface ConversationIndex {
  get(sessionId: string): IndexedConversation | null;
  /**
   * Conversations started in the folder with comparison key `folderKey` or below it, most recent first.
   * `search` (already normalized: lower case, no diacritics) keeps those whose titles or prompts contain it.
   */
  under(folderKey: string, search?: string): IndexedConversation[];
  /** Every row's transcript, whatever project it belongs to. */
  files(): { readonly sessionId: string; readonly file: string }[];
  save(conversation: IndexedConversation): void;
  remove(sessionIds: readonly string[]): void;
}
