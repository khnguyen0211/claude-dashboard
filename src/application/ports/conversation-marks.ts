// The owner's own marks on a conversation (app.db, table `conversation_marks`): ★ and hidden. Claude Code
// has no place for them. Kept apart from the index so rebuilding the index keeps them; removed together
// with a transcript Claude Code deleted (decision 49).

export interface ConversationMark {
  readonly starred: boolean;
  readonly hidden: boolean;
}

export const NO_MARK: ConversationMark = { starred: false, hidden: false };

export interface ConversationMarks {
  /** Marks of these conversations; one without a mark is absent from the map. */
  of(sessionIds: readonly string[]): Map<string, ConversationMark>;
  /** Changes the given fields (the others stay) and returns the mark now stored. */
  set(sessionId: string, change: Partial<ConversationMark>, at: string): ConversationMark;
  remove(sessionIds: readonly string[]): void;
}
