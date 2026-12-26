// TranscriptStore over the files Claude Code writes: which transcripts a folder has (transcript-file-list),
// reading the complete lines of one from a byte offset (transcript-incremental-reader) and turning each line
// into facts (transcript-line-parser), and a page of turns of its active branch (transcript-turn-reader).
// The projects folder is asked for on each call: it is the live config's.
import fs from 'node:fs';
import type { TranscriptFile, TranscriptPage, TranscriptRead, TranscriptStore } from '../../../application/ports/transcript-store.ts';
import type { TranscriptFact } from '../../../domain/conversation/transcript-fact.ts';
import { listTranscripts } from './transcript-file-list.ts';
import { readCompleteLines } from './transcript-incremental-reader.ts';
import { READER_VERSION, type TranscriptLineParser } from './transcript-line-parser.ts';
import { TranscriptTurnReader } from './transcript-turn-reader.ts';

export class FsTranscriptStore implements TranscriptStore {
  readonly readerVersion = READER_VERSION;
  readonly #projectsDir: () => string;
  readonly #parser: TranscriptLineParser;
  readonly #turns: TranscriptTurnReader;

  constructor(projectsDir: () => string, parser: TranscriptLineParser) {
    this.#projectsDir = projectsDir;
    this.#parser = parser;
    this.#turns = new TranscriptTurnReader(parser);
  }

  list(folder: string): Promise<TranscriptFile[]> {
    return listTranscripts(this.#projectsDir(), folder);
  }

  async read(file: string, from: number): Promise<TranscriptRead> {
    const facts: TranscriptFact[] = [];
    let understood = 0;
    let unknown = 0;
    const endByte = await readCompleteLines(file, from, (line) => {
      const parsed = this.#parser.parse(line);
      for (const fact of parsed.facts) facts.push(fact);
      if (parsed.shape === 'conversation') understood++;
      else if (parsed.shape === 'unknown') unknown++;
    });
    return { facts, endByte, readable: understood > 0 || unknown === 0 };
  }

  exists(file: string): boolean {
    try {
      fs.statSync(file);
      return true;
    } catch (err) {
      return !['ENOENT', 'ENOTDIR'].includes((err as NodeJS.ErrnoException).code ?? '');
    }
  }

  available(): boolean {
    try {
      fs.readdirSync(this.#projectsDir());
      return true;
    } catch {
      return false;
    }
  }

  readPage(file: string, before: number | null, size: number): Promise<TranscriptPage> {
    return this.#turns.page(file, before, size);
  }

  turnOfBranchPoint(file: string, point: string): Promise<{ turn: number; turns: number } | null> {
    return this.#turns.turnOfBranchPoint(file, point);
  }
}
