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

export interface TranscriptStore {
  /** Version of what `read` extracts: a transcript indexed by another version is read again from the start. */
  readonly readerVersion: number;
  /** Transcripts of conversations started in `folder` or any folder below it (only stats, no reading). */
  list(folder: string): Promise<TranscriptFile[]>;
  /** Facts of the complete lines from byte `from` on; yields to other requests while reading big files. */
  read(file: string, from: number): Promise<TranscriptRead>;
  exists(file: string): boolean;
}
