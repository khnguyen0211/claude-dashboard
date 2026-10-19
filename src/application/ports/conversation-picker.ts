// "Tiếp tục": which conversation of a folder to resume. Phase 1 reads Claude Code's transcripts directly
// (latest one WITH a reply: an empty /usage session must never be resumed); Phase 2 uses the index.

export interface ConversationPicker {
  /** Session id of the latest conversation of `folder` that has a reply, or null. */
  latestWithReply(folder: string): string | null;
}
