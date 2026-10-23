// In-memory ports of the conversation use cases (implement the real ports, so tests catch contract drift).
// A fake transcript is a list of lines, each line some facts; its "bytes" are line numbers, so a read from
// byte n starts at line n, and appending a line grows the file like Claude Code does.
import type { ConversationIndex, IndexedConversation } from '../../src/application/ports/conversation-index.ts';
import { NO_MARK, type ConversationMark, type ConversationMarks } from '../../src/application/ports/conversation-marks.ts';
import type { RunningSessions } from '../../src/application/ports/running-sessions.ts';
import type { TranscriptFile, TranscriptPage, TranscriptRead, TranscriptStore } from '../../src/application/ports/transcript-store.ts';
import type { RunningKind } from '../../src/domain/conversation/conversation-policy.ts';
import type { SessionOrigin } from '../../src/domain/conversation/transcript-fact.ts';
import { searchText } from '../../src/domain/conversation/fold-facts.ts';
import type { TranscriptFact } from '../../src/domain/conversation/transcript-fact.ts';

const key = (p: string) => p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

interface FakeTranscript {
  folder: string;
  lines: TranscriptFact[][];
  mtimeMs: number;
  readable: boolean;
}

export class FakeTranscripts implements TranscriptStore {
  readerVersion = 1;
  readonly files = new Map<string, FakeTranscript>(); // by file path
  readonly reads: Array<{ file: string; from: number }> = [];

  /** Adds (or replaces) a transcript of `sessionId` stored for `folder`; returns its file path. */
  put(folder: string, sessionId: string, lines: TranscriptFact[][], readable = true): string {
    const file = `${folder}\\.transcripts\\${sessionId}.jsonl`;
    this.files.set(file, { folder, lines, mtimeMs: 1, readable });
    return file;
  }
  append(file: string, ...lines: TranscriptFact[][]) {
    const t = this.files.get(file) as FakeTranscript;
    t.lines.push(...lines);
    t.mtimeMs++;
  }
  async list(folder: string): Promise<TranscriptFile[]> {
    return [...this.files.entries()]
      .filter(([, t]) => key(t.folder) === key(folder) || key(t.folder).startsWith(`${key(folder)}/`))
      .map(([file, t]) => ({ sessionId: file.replace(/^.*\\|\.jsonl$/g, ''), file, size: t.lines.length, mtimeMs: t.mtimeMs }));
  }
  async read(file: string, from: number): Promise<TranscriptRead> {
    this.reads.push({ file, from });
    const t = this.files.get(file);
    if (!t) throw new Error(`ENOENT ${file}`);
    return { facts: t.lines.slice(from).flat(), endByte: t.lines.length, readable: t.readable };
  }
  exists(file: string) {
    return this.files.has(file);
  }
  /** Every line is on the active branch here (branches are the real adapter's business, tested on its own). */
  async readPage(file: string, before: number | null, size: number): Promise<TranscriptPage> {
    const t = this.files.get(file);
    if (!t) throw new Error(`ENOENT ${file}`);
    const facts = t.lines.flat();
    const starts = facts.flatMap((f, i) => (f.kind === 'prompt' ? [i] : []));
    const total = starts.length;
    const end = Math.min(before ?? total, total);
    const first = Math.max(0, end - size);
    return { facts: first === end ? [] : facts.slice(starts[first], starts[end] ?? facts.length), first, total };
  }
}

export class MemoryConversationIndex implements ConversationIndex {
  readonly rows = new Map<string, IndexedConversation>();
  get(sessionId: string) {
    return this.rows.get(sessionId) ?? null;
  }
  under(folderKey: string, search = '') {
    return [...this.rows.values()]
      .filter((c) => c.homeCwdKey === folderKey || c.homeCwdKey?.startsWith(`${folderKey}/`))
      .filter((c) => searchText(c.summary).includes(search))
      .sort((a, b) => (b.summary.lastActivityAt ?? '').localeCompare(a.summary.lastActivityAt ?? ''));
  }
  save(c: IndexedConversation) {
    this.rows.set(c.summary.sessionId, c);
  }
  remove(sessionIds: readonly string[]) {
    for (const sid of sessionIds) this.rows.delete(sid);
  }
}

export class MemoryConversationMarks implements ConversationMarks {
  readonly marks = new Map<string, ConversationMark>();
  of(sessionIds: readonly string[]) {
    return new Map(sessionIds.flatMap((sid) => (this.marks.has(sid) ? [[sid, this.marks.get(sid) as ConversationMark] as const] : [])));
  }
  set(sessionId: string, change: Partial<ConversationMark>) {
    const mark = { ...(this.marks.get(sessionId) ?? NO_MARK), ...change };
    this.marks.set(sessionId, mark);
    return mark;
  }
  remove(sessionIds: readonly string[]) {
    for (const sid of sessionIds) this.marks.delete(sid);
  }
}

export class FakeRunningSessions implements RunningSessions {
  readonly running = new Map<string, Exclude<RunningKind, null>>();
  async bySessionId() {
    return this.running;
  }
}

/** Facts of a typical first turn: where it started, the prompt, Claude's reply. */
export const turn = (
  cwd: string,
  at: string,
  prompt: string,
  extra: Partial<{ startedFrom: SessionOrigin; branch: string }> = {},
): TranscriptFact[] => [
  { kind: 'meta', at, cwd, branch: extra.branch ?? 'main', version: '2.1.304', startedFrom: extra.startedFrom ?? 'terminal' },
  { kind: 'prompt', at, text: prompt },
  { kind: 'reply', at, messageId: `m-${at}`, text: 'ok' },
];
