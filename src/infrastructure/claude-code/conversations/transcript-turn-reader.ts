// Reads a page of a conversation's turns from its transcript (plans/05 §5.6): the file is scanned once into its active
// branch (transcript-active-chain), kept for the last few files opened (LRU by file, checked by size + mtime), and a
// page only reads its own lines again, by byte offset. A transcript only grows (Claude Code appends), so a bigger file
// is scanned on from where the last scan stopped; a smaller one is scanned again from the start.
import fs from 'node:fs';
import type { TranscriptPage } from '../../../application/ports/transcript-store.ts';
import type { TranscriptFact } from '../../../domain/conversation/transcript-fact.ts';
import { ActiveChain } from './transcript-active-chain.ts';
import { readCompleteLines } from './transcript-incremental-reader.ts';
import type { TranscriptLineParser } from './transcript-line-parser.ts';

/** Files whose branch is kept in memory (plans/05 §5.6). */
const CACHED_FILES = 8;

interface Scan {
  readonly size: number;
  readonly mtimeMs: number;
  /** Scanned up to here (right after a complete line). */
  readonly endByte: number;
  readonly chain: ActiveChain;
}

export class TranscriptTurnReader {
  readonly #parser: TranscriptLineParser;
  /** Map order = least recently used first. */
  readonly #scans = new Map<string, Promise<Scan>>();

  constructor(parser: TranscriptLineParser) {
    this.#parser = parser;
  }

  async page(file: string, before: number | null, size: number): Promise<TranscriptPage> {
    const { chain } = await this.#scan(file);
    const lines = chain.lines();
    const starts = lines.flatMap((l, i) => (l.prompt ? [i] : []));
    const total = starts.length;
    const end = Math.min(Math.max(before ?? total, 0), total);
    const first = Math.max(0, end - size);
    if (first === end) return { facts: [], first, total, branchPoints: [] };
    const from = starts[first] as number;
    const to = end < total ? (starts[end] as number) : lines.length;
    const points = chain.branchPoints();
    const branchPoints = Array.from({ length: end - first }, (_, i) => points[first + i] ?? null);
    return { facts: await this.#facts(file, lines.slice(from, to)), first, total, branchPoints };
  }

  /** Which turn of the active branch `point` is the branch point of (never the last turn); null when it is none. */
  async turnOfBranchPoint(file: string, point: string): Promise<{ turn: number; turns: number } | null> {
    const { chain } = await this.#scan(file);
    const points = chain.branchPoints();
    const turn = points.indexOf(point);
    return turn < 0 ? null : { turn, turns: points.length };
  }

  /** The branch of `file` as it is now: cached, continued where the file grew, or scanned from the start. */
  #scan(file: string): Promise<Scan> {
    const cached = this.#scans.get(file);
    const scan = (async () => {
      const stat = await fs.promises.stat(file);
      const prev = await cached?.catch(() => undefined);
      if (prev && prev.size === stat.size && prev.mtimeMs === stat.mtimeMs) return prev;
      const grown = prev && stat.size >= prev.endByte;
      const chain = grown ? prev.chain : new ActiveChain();
      const endByte = await readCompleteLines(file, grown ? prev.endByte : 0, (line, offset, bytes) => {
        const parsed = this.#parser.parse(line);
        if (parsed.link) chain.add(parsed.link, offset, bytes, parsed.facts);
      });
      return { size: stat.size, mtimeMs: stat.mtimeMs, endByte, chain };
    })();
    this.#scans.delete(file);
    this.#scans.set(file, scan);
    scan.catch(() => this.#scans.get(file) === scan && this.#scans.delete(file)); // a failed scan is not kept
    for (const old of this.#scans.keys()) if (this.#scans.size > CACHED_FILES) this.#scans.delete(old);
    return scan;
  }

  async #facts(file: string, lines: readonly { offset: number; bytes: number }[]): Promise<TranscriptFact[]> {
    const facts: TranscriptFact[] = [];
    const handle = await fs.promises.open(file, 'r');
    try {
      for (const { offset, bytes } of lines) {
        const buffer = Buffer.alloc(bytes);
        await handle.read(buffer, 0, bytes, offset);
        facts.push(...this.#parser.parse(buffer.toString('utf8')).facts);
      }
    } finally {
      await handle.close();
    }
    return facts;
  }
}
