// Block Markdown of Claude's replies (GitHub-flavored, decision 55): what Claude writes, measured on the owner's 7 009
// real replies — `#`–`###` headings (803), pipe tables (1 042, alignment rare), bullet lists (1 393, nested 482),
// numbered lists (759), fenced code (345, with a language 173), quotes, rules, task items. Pure: text in, plain data
// out (rendered by Lit, which escapes: raw HTML in a reply stays text). Unknown or broken syntax falls back to text.
// One reader per block kind, each `(lines, at) -> { block, next }`; parseBlocks only picks which one starts at a line.
import { parseInline, type Inline } from './markdown-inline.ts';

export type Align = 'left' | 'center' | 'right' | null;

export type Block =
  | { readonly kind: 'heading'; readonly level: number; readonly children: readonly Inline[] }
  | { readonly kind: 'paragraph'; readonly children: readonly Inline[] }
  | { readonly kind: 'code'; readonly lang: string | null; readonly text: string }
  | { readonly kind: 'list'; readonly ordered: boolean; readonly start: number; readonly items: readonly ListItem[] }
  | { readonly kind: 'quote'; readonly blocks: readonly Block[] }
  | {
      readonly kind: 'table';
      readonly align: readonly Align[];
      readonly head: readonly (readonly Inline[])[];
      readonly rows: readonly (readonly (readonly Inline[])[])[];
    }
  | { readonly kind: 'rule' };

export interface ListItem {
  /** null = not a task item; true / false = "- [x]" / "- [ ]". */
  readonly checked: boolean | null;
  readonly blocks: readonly Block[];
}

type Lines = readonly string[];
type Read = { readonly block: Block; readonly next: number };

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([^\s`]*)/;
const HEADING = /^ {0,3}(#{1,6})(?:\s+(.*?))?\s*#*\s*$/;
const RULE = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
const QUOTE = /^ {0,3}> ?/;
const ITEM = /^( *)([-*+]|\d{1,9}[.)])(\s+|$)(.*)$/;
const DELIMITER = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
const TASK = /^\[([ xX])\]\s+/;

const indentOf = (line: string) => /^ */.exec(line.replace(/\t/g, '    '))?.[0].length ?? 0;
const isBlank = (line: string | undefined) => line === undefined || line.trim() === '';

/** Cells of a table row: outer pipes dropped, `\|` kept inside a cell. */
function cells(line: string): string[] {
  const trimmed = line
    .trim()
    .replace(/^\|/, '')
    .replace(/(?<!\\)\|$/, '');
  return trimmed.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

const isTableStart = (lines: Lines, i: number) =>
  (lines[i] ?? '').includes('|') && DELIMITER.test(lines[i + 1] ?? '') && (lines[i + 1] ?? '').includes('-');

/** True when line `i` starts a block other than a paragraph (it ends the paragraph above it). */
const startsBlock = (lines: Lines, i: number): boolean => {
  const line = lines[i] ?? '';
  return FENCE.test(line) || HEADING.test(line) || RULE.test(line) || QUOTE.test(line) || ITEM.test(line) || isTableStart(lines, i);
};

/** ``` / ~~~ code up to the same fence (or to the end when it never closes); the fence's indent is removed. */
function fencedCode(lines: Lines, at: number): Read {
  const [, mark = '```', lang] = FENCE.exec(lines[at] as string) as RegExpExecArray;
  const closing = new RegExp(`^ {0,3}${mark[0]}{${mark.length},}\\s*$`);
  const indent = new RegExp(`^ {0,${indentOf(lines[at] as string)}}`);
  const body: string[] = [];
  let i = at + 1;
  for (; i < lines.length && !closing.test(lines[i] as string); i++) body.push((lines[i] as string).replace(indent, ''));
  return { block: { kind: 'code', lang: lang || null, text: body.join('\n') }, next: i + 1 };
}

function quote(lines: Lines, at: number): Read {
  const body: string[] = [];
  let i = at;
  for (; i < lines.length && !isBlank(lines[i]) && (QUOTE.test(lines[i] as string) || !startsBlock(lines, i)); i++)
    body.push((lines[i] as string).replace(QUOTE, ''));
  return { block: { kind: 'quote', blocks: parseBlocks(body.join('\n')) }, next: i };
}

/** A header row, the delimiter row (its colons give the alignment), then rows while lines hold a pipe. */
function table(lines: Lines, at: number): Read {
  const head = cells(lines[at] as string);
  const delimiter = cells(lines[at + 1] as string);
  const align = head.map((_, c): Align => {
    const d = delimiter[c] ?? '';
    return d.endsWith(':') ? (d.startsWith(':') ? 'center' : 'right') : d.startsWith(':') ? 'left' : null;
  });
  const rows: Inline[][][] = [];
  let i = at + 2;
  for (; i < lines.length && !isBlank(lines[i]) && (lines[i] as string).includes('|'); i++) {
    const row = cells(lines[i] as string);
    rows.push(head.map((_, c) => parseInline(row[c] ?? '')));
  }
  return { block: { kind: 'table', align, head: head.map((h) => parseInline(h)), rows }, next: i };
}

/** Items with the same marker kind at the same indent; an item's lines are parsed as blocks of their own (nesting). */
function list(lines: Lines, at: number): Read {
  const first = ITEM.exec(lines[at] as string) as RegExpExecArray;
  const base = (first[1] as string).length;
  const ordered = /\d/.test(first[2] as string);
  const items: ListItem[] = [];
  let i = at;
  while (i < lines.length) {
    const m = ITEM.exec(lines[i] as string);
    if (!m || (m[1] as string).length !== base || /\d/.test(m[2] as string) !== ordered) break;
    const contentIndent = base + (m[2] as string).length + Math.min((m[3] as string).length || 1, 4);
    const body = [m[4] as string];
    // The item goes on while lines are indented under it, or continue its text (a "lazy" line), across blank lines
    // only when what follows is indented under it
    for (i++; i < lines.length; i++) {
      const line = lines[i] as string;
      if (isBlank(line)) {
        if (isBlank(lines[i + 1]) || indentOf(lines[i + 1] as string) < contentIndent) break;
        body.push('');
      } else if (indentOf(line) >= contentIndent) body.push(line.replace(/\t/g, '    ').slice(contentIndent));
      else if ((indentOf(line) > base && ITEM.test(line)) || (!startsBlock(lines, i) && !isBlank(body.at(-1)))) body.push(line.trim());
      else break;
    }
    const task = TASK.exec(body[0] ?? '');
    if (task) body[0] = (body[0] as string).slice(task[0].length);
    items.push({ checked: task ? task[1] !== ' ' : null, blocks: parseBlocks(body.join('\n')) });
    while (isBlank(lines[i]) && ITEM.test(lines[i + 1] ?? '') && indentOf(lines[i + 1] as string) === base) i++; // loose list
  }
  return { block: { kind: 'list', ordered, start: ordered ? Number.parseInt(first[2] as string, 10) : 1, items }, next: i };
}

/** Lines up to a blank one or the start of another block; line breaks are kept (Claude Code shows them). */
function paragraph(lines: Lines, at: number): Read {
  const text = [(lines[at] as string).trim()];
  let i = at + 1;
  for (; i < lines.length && !isBlank(lines[i]) && !startsBlock(lines, i); i++) text.push((lines[i] as string).trim());
  return { block: { kind: 'paragraph', children: parseInline(text.join('\n')) }, next: i };
}

/** The reader of the block starting at line `i` (one line blocks inline). */
function readBlock(lines: Lines, i: number): Read {
  const line = lines[i] as string;
  const heading = HEADING.exec(line);
  if (FENCE.test(line)) return fencedCode(lines, i);
  if (heading)
    return { block: { kind: 'heading', level: (heading[1] as string).length, children: parseInline(heading[2] ?? '') }, next: i + 1 };
  if (RULE.test(line)) return { block: { kind: 'rule' }, next: i + 1 };
  if (QUOTE.test(line)) return quote(lines, i);
  if (isTableStart(lines, i)) return table(lines, i);
  if (ITEM.test(line)) return list(lines, i);
  return paragraph(lines, i);
}

export function parseBlocks(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  for (let i = 0; i < lines.length;) {
    if (isBlank(lines[i])) {
      i++;
      continue;
    }
    const { block, next } = readBlock(lines, i);
    blocks.push(block);
    i = next;
  }
  return blocks;
}
