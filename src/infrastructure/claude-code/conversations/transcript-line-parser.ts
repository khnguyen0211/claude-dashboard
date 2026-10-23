// One transcript line -> the facts the dashboard reads (plans/05 §5.1). This is the ONLY place that knows
// Claude Code's line format, which is internal to Claude Code and changes between versions (decision 50).
// Shapes checked against real transcripts of 2.1.304 (test/fixtures/claude-code/2.1.304):
//   user prompt   {type:"user", message:{content: string | [{type:"text"}…]}, origin:{kind:"human"}?}
//   not a prompt  tool results (toolUseResult / tool_result blocks), isMeta, isCompactSummary,
//                 isVisibleInTranscriptOnly, origin.kind other than "human" (task notifications),
//                 "<command-name>/x</command-name>" and a bare "/x" (slash commands), "<local-command-stdout>"…
//   reply / tool  {type:"assistant", message:{id, model, content:[{type:"text"} | {type:"tool_use", name, input}]}}
//   titles        custom-title.customTitle, ai-title.aiTitle, summary.summary (older versions)
//   compaction    {type:"system", subtype:"compact_boundary"}
//   /cd           {type:"relocated"}, then lines carry the new cwd (the file moved to that folder's storage)
//   tree          `uuid` + `parentUuid` (/rewind branches off an older line; sidechains are not in it); a compact_boundary
//                 has parentUuid null and `logicalParentUuid` pointing back across it
// Known line types the dashboard does not need are DATA (transcript-line-types.json): only a type that is
// in neither list counts as unknown, which is what tells Claude Code changed its format.
import fs from 'node:fs';
import path from 'node:path';
import type { TranscriptFact } from '../../../domain/conversation/transcript-fact.ts';
import { usageOfEntry, type TranscriptLine } from '../transcript-usage-reader.ts';
import { sessionOrigin } from './session-origin.ts';

/** conversation = a user / assistant line understood; other = a known line; unknown = not understood. */
export type LineShape = 'conversation' | 'other' | 'unknown';

/** Where a line sits in the conversation's tree: its id and the line it follows (null = a root). */
export interface LineLink {
  readonly id: string;
  readonly parent: string | null;
}

export interface ParsedLine {
  readonly facts: TranscriptFact[];
  readonly shape: LineShape;
  readonly link: LineLink | null; // null: not in the tree (titles, bookkeeping, sidechains, unparsable)
}

interface LineTypesData {
  readonly read: readonly string[];
  readonly ignored: readonly string[];
}

interface ContentBlock {
  readonly type?: string;
  readonly text?: string;
  readonly name?: string;
  readonly input?: { readonly file_path?: string; readonly notebook_path?: string };
}

interface Line extends TranscriptLine {
  readonly parentUuid?: string | null;
  readonly logicalParentUuid?: string | null;
  readonly subtype?: string;
  readonly cwd?: string;
  readonly gitBranch?: string;
  readonly version?: string;
  readonly entrypoint?: string;
  readonly isSidechain?: boolean;
  readonly isMeta?: boolean;
  readonly isCompactSummary?: boolean;
  readonly isVisibleInTranscriptOnly?: boolean;
  readonly toolUseResult?: unknown;
  readonly origin?: { readonly kind?: string };
  readonly customTitle?: string;
  readonly aiTitle?: string;
  readonly summary?: string;
  readonly message?: TranscriptLine['message'] & { readonly content?: string | readonly ContentBlock[] };
}

const COMMAND_TAG = /<command-name>\s*(\/[^<\s]+)\s*<\/command-name>/;
const BARE_COMMAND = /^(\/[A-Za-z][\w:.-]*)(?:\s|$)/;
/** Text Claude Code itself puts in a user line (command output, bash mode, notices): never a prompt. */
const GENERATED_TEXT = /^(<(local-command-|command-|bash-|task-notification|system-reminder)|\[Request interrupted by user)/;
/** Tools whose detail shown is a file path (never a shell command: it may hold secrets). */
const FILE_TOOLS = new Set(['Read', 'Write', 'Edit', 'MultiEdit', 'NotebookEdit']);

/**
 * Version of what this parser reads out of a line. Bump it whenever the parsing changes (e.g. Claude Code changed its
 * format): every transcript indexed by an older version is read again from the start (ConversationIndexer).
 */
export const READER_VERSION = 1;

/** The text of a message: a string, or its text blocks (a pasted image adds other blocks). */
function textOf(content: string | readonly ContentBlock[] | undefined): string | null {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return null;
  const parts = content.filter((b) => b.type === 'text' && typeof b.text === 'string').map((b) => b.text);
  return parts.length ? parts.join('\n') : null;
}

function briefOf(block: ContentBlock, cwd: string | undefined): string | null {
  const file = block.input?.file_path ?? block.input?.notebook_path;
  if (!block.name || !FILE_TOOLS.has(block.name) || typeof file !== 'string') return null;
  const rel = cwd ? path.relative(cwd, file) : '';
  return rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel : path.basename(file);
}

export class TranscriptLineParser {
  readonly #read: ReadonlySet<string>;
  readonly #ignored: ReadonlySet<string>;

  constructor(data: LineTypesData) {
    this.#read = new Set(data.read);
    this.#ignored = new Set(data.ignored);
  }

  static load(file: URL = new URL('./transcript-line-types.json', import.meta.url)): TranscriptLineParser {
    return new TranscriptLineParser(JSON.parse(fs.readFileSync(file, 'utf8')) as LineTypesData);
  }

  parse(raw: string): ParsedLine {
    let line: Line;
    try {
      line = JSON.parse(raw) as Line;
    } catch {
      return { facts: [], shape: 'unknown', link: null };
    }
    const link = line.uuid && !line.isSidechain ? { id: line.uuid, parent: line.parentUuid ?? line.logicalParentUuid ?? null } : null;
    return { ...this.#parsed(line), link };
  }

  #parsed(line: Line): Omit<ParsedLine, 'link'> {
    const type = line.type ?? '';
    if (this.#ignored.has(type)) return { facts: [], shape: 'other' };
    if (!this.#read.has(type)) return { facts: [], shape: 'unknown' };
    const facts: TranscriptFact[] = [];
    if (line.timestamp || line.cwd) {
      const at = line.timestamp ?? null;
      facts.push({
        kind: 'meta',
        at,
        cwd: line.cwd ?? null,
        branch: line.gitBranch || null,
        version: line.version ?? null,
        startedFrom: sessionOrigin(line.entrypoint),
      });
    }
    switch (type) {
      case 'user':
        return { facts: [...facts, ...this.#userFacts(line)], shape: 'conversation' };
      case 'assistant':
        return { facts: [...facts, ...this.#assistantFacts(line)], shape: 'conversation' };
      case 'system':
        if (line.subtype === 'compact_boundary') facts.push({ kind: 'compact', at: line.timestamp ?? null });
        break;
      case 'custom-title':
        if (line.customTitle) facts.push({ kind: 'customTitle', text: line.customTitle });
        break;
      case 'ai-title':
        if (line.aiTitle) facts.push({ kind: 'aiTitle', text: line.aiTitle });
        break;
      case 'summary':
        if (line.summary) facts.push({ kind: 'legacySummary', text: line.summary });
        break;
      case 'relocated':
        facts.push({ kind: 'relocated' });
        break;
    }
    return { facts, shape: 'other' };
  }

  #userFacts(line: Line): TranscriptFact[] {
    if (line.isSidechain || line.isMeta || line.isCompactSummary || line.isVisibleInTranscriptOnly || line.toolUseResult !== undefined)
      return [];
    if (line.origin?.kind !== undefined && line.origin.kind !== 'human') return [];
    const body = textOf(line.message?.content)?.trim();
    if (!body) return [];
    const at = line.timestamp ?? null;
    const command = COMMAND_TAG.exec(body)?.[1] ?? BARE_COMMAND.exec(body)?.[1];
    if (command) return [{ kind: 'command', at, name: command }];
    if (GENERATED_TEXT.test(body)) return [];
    return [{ kind: 'prompt', at, text: body }];
  }

  #assistantFacts(line: Line): TranscriptFact[] {
    const msg = line.message;
    const facts: TranscriptFact[] = [];
    if (!line.isSidechain && msg && msg.model !== '<synthetic>' && Array.isArray(msg.content)) {
      const at = line.timestamp ?? null;
      const messageId = msg.id ?? line.uuid ?? '';
      for (const block of msg.content) {
        if (block.type === 'text' && block.text?.trim()) facts.push({ kind: 'reply', at, messageId, text: block.text });
        if (block.type === 'tool_use' && block.name)
          facts.push({ kind: 'tool', at, messageId, name: block.name, brief: briefOf(block, line.cwd) });
      }
    }
    const usage = usageOfEntry(line); // sidechain usage too: those tokens were really spent
    if (usage)
      facts.push({
        kind: 'usage',
        key: usage.key,
        model: usage.model,
        input: usage.input,
        output: usage.output,
        cacheWrite: usage.cacheWrite,
        cacheRead: usage.cacheRead,
      });
    return facts;
  }
}
