// Token usage from Claude Code session transcripts (<config>/projects/**/*.jsonl, subagent logs
// included): the `usage` object the API returned on each assistant message. Each file's entries are
// cached by (mtime, size) in THIS instance, so repeated reads only parse what changed (~2s -> ~30ms
// for 500 MB of logs, measured 10/10/2026).
import fs from 'node:fs';
import path from 'node:path';
import type { TokenUsageEntry } from '../../domain/usage/usage-summary.ts';
import type { TokenUsageSource } from '../../application/ports/usage-sources.ts';
import { readCompleteLines } from './conversations/transcript-incremental-reader.ts';

const MAX_AGE_MS = 30 * 24 * 3600 * 1000; // files untouched for 30+ days are skipped

export interface TranscriptLine {
  readonly type?: string;
  readonly timestamp?: string;
  readonly uuid?: string;
  readonly requestId?: string;
  readonly sessionId?: string;
  readonly message?: {
    readonly id?: string;
    readonly model?: string;
    readonly usage?: {
      readonly input_tokens?: number;
      readonly output_tokens?: number;
      readonly cache_creation_input_tokens?: number;
      readonly cache_read_input_tokens?: number;
    };
  };
}

/** One transcript line -> usage entry, or null when it is not an API response with usage. */
export function parseUsageLine(line: string): TokenUsageEntry | null {
  if (!line.includes('"usage"')) return null; // fast pre-filter
  let obj: TranscriptLine;
  try {
    obj = JSON.parse(line) as TranscriptLine;
  } catch {
    return null;
  }
  return usageOfEntry(obj);
}

/** The usage entry of an already parsed transcript line (also used by the conversation index), or null. */
export function usageOfEntry(obj: TranscriptLine): TokenUsageEntry | null {
  const msg = obj.message;
  const u = msg?.usage;
  if (obj.type !== 'assistant' || !u || !obj.timestamp) return null;
  if (msg.model === '<synthetic>') return null; // generated locally by Claude Code, not an API response
  return {
    // Claude Code writes one line per content block, each repeating the same usage: dedupe by this key
    key: `${msg.id || obj.uuid}:${obj.requestId || ''}`,
    ts: Date.parse(obj.timestamp),
    model: msg.model || 'unknown',
    sessionId: obj.sessionId || null,
    input: u.input_tokens || 0,
    output: u.output_tokens || 0,
    cacheWrite: u.cache_creation_input_tokens || 0,
    cacheRead: u.cache_read_input_tokens || 0,
  };
}

interface FileStamp {
  readonly file: string;
  readonly mtimeMs: number;
  readonly size: number;
}

async function listRecentTranscripts(dir: string, cutoff: number, out: FileStamp[] = []): Promise<FileStamp[]> {
  let items: fs.Dirent[];
  try {
    items = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const item of items) {
    const full = path.join(dir, item.name);
    if (item.isDirectory()) {
      await listRecentTranscripts(full, cutoff, out);
    } else if (item.name.endsWith('.jsonl')) {
      const st = await fs.promises.stat(full).catch(() => null);
      if (st && st.mtimeMs >= cutoff) out.push({ file: full, mtimeMs: st.mtimeMs, size: st.size });
    }
  }
  return out;
}

async function parseFile(file: string): Promise<TokenUsageEntry[]> {
  const entries: TokenUsageEntry[] = [];
  const visit = (line: string) => {
    const entry = parseUsageLine(line);
    if (entry) entries.push(entry);
  };
  await readCompleteLines(file, 0, visit, visit); // a last line still being written is no JSON yet: counted next time
  return entries;
}

export class TranscriptUsageReader implements TokenUsageSource {
  readonly #now: () => number;
  readonly #cache = new Map<string, { mtimeMs: number; size: number; entries: TokenUsageEntry[] }>();
  readonly #inFlight = new Map<string, Promise<TokenUsageEntry[]>>();

  constructor({ now = Date.now }: { now?: () => number } = {}) {
    this.#now = now;
  }

  /**
   * Deduplicated entries of the last 30 days, sorted by time (a duplicate keeps its last line).
   * Concurrent reads of the same folder share one run (the startup warm-up and a first page load).
   */
  read(projectsDir: string): Promise<TokenUsageEntry[]> {
    const running = this.#inFlight.get(projectsDir);
    if (running) return running;
    const run = this.#read(projectsDir).finally(() => this.#inFlight.delete(projectsDir));
    this.#inFlight.set(projectsDir, run);
    return run;
  }

  async #read(projectsDir: string): Promise<TokenUsageEntry[]> {
    const cutoff = this.#now() - MAX_AGE_MS;
    const byKey = new Map<string, TokenUsageEntry>();
    for (const stamp of await listRecentTranscripts(projectsDir, cutoff)) {
      let hit = this.#cache.get(stamp.file);
      if (!hit || hit.mtimeMs !== stamp.mtimeMs || hit.size !== stamp.size) {
        hit = { mtimeMs: stamp.mtimeMs, size: stamp.size, entries: await parseFile(stamp.file) };
        this.#cache.set(stamp.file, hit);
      }
      for (const e of hit.entries) byKey.set(e.key, e);
    }
    return [...byKey.values()].filter((e) => e.ts >= cutoff).sort((a, b) => a.ts - b.ts);
  }
}
