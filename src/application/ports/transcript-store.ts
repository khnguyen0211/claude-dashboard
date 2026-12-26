// Claude Code's transcripts, as the conversation index needs them. Documented (tier A, decision 50):
// <config>/projects/<slug>/<session-id>.jsonl, slug = the folder path with non-alphanumerics as "-". What a
// line says (tier B) is Claude Code's internal format: the adapter turns it into facts or reports it unknown.
import type { TranscriptFact } from '../../domain/conversation/transcript-fact.ts';

export interface TranscriptFile {
  readonly sessionId: string;
  readonly file: string;
  readonly size: number;
  readonly mtimeMs: number;
}

export interface TranscriptRead {
  readonly facts: readonly TranscriptFact[];
  /** Read up to here: right after the last complete line (a line still being written is left for next time). */
  readonly endByte: number;
  /**
   * False when this piece holds lines of an unknown shape and no conversation line the parser understood
   * (Claude Code changed its format). A file once readable stays readable (the indexer ORs the pieces).
   */
  readonly readable: boolean;
}

/** Turns `first`… of a conversation's active branch (rewound branches left out), as the facts of their lines. */
export interface TranscriptPage {
  readonly facts: readonly TranscriptFact[];
  /** Index of the page's first turn on the branch. */
  readonly first: number;
  /** Turns on the branch. */
  readonly total: number;
  /**
   * One per turn of the page, in order: an opaque mark of "the end of this turn", what a turn branch is cut after
   * (plans/09 §4.1a); null for the conversation's last turn or when the transcript does not say.
   */
  readonly branchPoints: readonly (string | null)[];
}

export interface TranscriptStore {
  /** Version of what `read` extracts: a transcript indexed by another version is read again from the start. */
  readonly readerVersion: number;
  /** Transcripts of conversations started in `folder` or any folder below it (only stats, no reading). */
  list(folder: string): Promise<TranscriptFile[]>;
  /** Facts of the complete lines from byte `from` on; yields to other requests while reading big files. */
  read(file: string, from: number): Promise<TranscriptRead>;
  /** False only when it is known to be gone. */
  exists(file: string): boolean;
  /** False when the folder of all transcripts is missing or cannot be read: then a missing transcript proves nothing. */
  available(): boolean;
  /** Up to `size` turns before turn `before` (null = the latest ones); rejects when the file is gone. */
  readPage(file: string, before: number | null, size: number): Promise<TranscriptPage>;
  /** The turn `point` ends (one of `TranscriptPage.branchPoints`, never the last turn) and the turns there are; null when none. */
  turnOfBranchPoint(file: string, point: string): Promise<{ readonly turn: number; readonly turns: number } | null>;
}
