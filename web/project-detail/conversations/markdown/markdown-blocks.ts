// Block Markdown of Claude's replies (GitHub-flavored, decision 55): what Claude writes, measured on the owner's 7 009
// real replies — `#`–`###` headings (803), pipe tables (1 042, alignment rare), bullet lists (1 393, nested 482),
// numbered lists (759), fenced code (345, with a language 173), quotes, rules, task items. Pure: text in, plain data
// out (rendered by Lit, which escapes: raw HTML in a reply stays text). Unknown or broken syntax falls back to text.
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

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([^\s`]*)/;
const HEADING = /^ {0,3}(#{1,6})(?:\s+(.*?))?\s*#*\s*$/;
const RULE = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
const QUOTE = /^ {0,3}> ?/;
const ITEM = /^( *)([-*+]|\d{1,9}[.)])(\s+|$)(.*)$/;
const DELIMITER = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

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

const isTableStart = (lines: readonly string[], i: number) =>
  (lines[i] ?? '').includes('|') && DELIMITER.test(lines[i + 1] ?? '') && (lines[i + 1] ?? '').includes('-');

/** True when `line` starts a block other than a paragraph (it ends the paragraph above it). */
const startsBlock = (lines: readonly string[], i: number): boolean => {
  const line = lines[i] ?? '';
  return FENCE.test(line) || HEADING.test(line) || RULE.test(line) || QUOTE.test(line) || ITEM.test(line) || isTableStart(lines, i);
};

function list(lines: readonly string[], at: number): { block: Block; next: number } {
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
    i++;
    // The item goes on while lines are indented under it, or continue its text (a "lazy" line), across blank lines
    // only when what follows is indented under it
    while (i < lines.length) {
      const line = lines[i] as string;
      if (isBlank(line)) {
        if (indentOf(lines[i + 1] ?? '') < contentIndent || isBlank(lines[i + 1])) break;
        body.push('');
      } else if (indentOf(line) >= contentIndent) body.push(line.replace(/\t/g, '    ').slice(contentIndent));
      else if (indentOf(line) > base && ITEM.test(line)) body.push(line.trim());
      else if (!startsBlock(lines, i) && !isBlank(body.at(-1))) body.push(line.trim());
      else break;
      i++;
    }
    const task = /^\[([ xX])\]\s+/.exec(body[0] ?? '');
    if (task) body[0] = (body[0] as string).slice(task[0].length);
    items.push({ checked: task ? task[1] !== ' ' : null, blocks: parseBlocks(body.join('\n')) });
    while (isBlank(lines[i]) && ITEM.test(lines[i + 1] ?? '') && indentOf(lines[i + 1] as string) === base) i++; // loose list
  }
  return { block: { kind: 'list', ordered, start: ordered ? Number.parseInt(first[2] as string, 10) : 1, items }, next: i };
}

/** Texts parsed recently (the page re-renders on every store change: each reply is parsed once). */
const CACHE_SIZE = 300;
const cache = new Map<string, readonly Block[]>();

/** `parseBlocks`, remembered for the last CACHE_SIZE texts (least recently used dropped first). */
export function markdown(text: string): readonly Block[] {
  const hit = cache.get(text);
  if (hit) {
    cache.delete(text);
    cache.set(text, hit);
    return hit;
  }
  const blocks = parseBlocks(text);
  cache.set(text, blocks);
  if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value as string);
  return blocks;
}

export function parseBlocks(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  for (let i = 0; i < lines.length;) {
    const line = lines[i] as string;
    if (isBlank(line)) {
      i++;
      continue;
    }
    const fence = FENCE.exec(line);
    if (fence) {
      const mark = fence[1] as string;
      const indent = indentOf(line);
      const body: string[] = [];
      for (i++; i < lines.length && !new RegExp(`^ {0,3}${mark[0]}{${mark.length},}\\s*$`).test(lines[i] as string); i++)
        body.push((lines[i] as string).replace(new RegExp(`^ {0,${indent}}`), ''));
      i++; // the closing fence (or past the end: an unclosed block runs to the end)
      blocks.push({ kind: 'code', lang: fence[2] || null, text: body.join('\n') });
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      blocks.push({ kind: 'heading', level: (heading[1] as string).length, children: parseInline(heading[2] ?? '') });
      i++;
      continue;
    }
    if (RULE.test(line)) {
      blocks.push({ kind: 'rule' });
      i++;
      continue;
    }
    if (QUOTE.test(line)) {
      const body: string[] = [];
      for (; i < lines.length && !isBlank(lines[i]) && (QUOTE.test(lines[i] as string) || !startsBlock(lines, i)); i++)
        body.push((lines[i] as string).replace(QUOTE, ''));
      blocks.push({ kind: 'quote', blocks: parseBlocks(body.join('\n')) });
      continue;
    }
    if (isTableStart(lines, i)) {
      const head = cells(line);
      const align = cells(lines[i + 1] as string).map((c): Align =>
        c.endsWith(':') ? (c.startsWith(':') ? 'center' : 'right') : c.startsWith(':') ? 'left' : null,
      );
      const rows: Inline[][][] = [];
      for (i += 2; i < lines.length && !isBlank(lines[i]) && (lines[i] as string).includes('|'); i++)
        rows.push(head.map((_, c) => parseInline(cells(lines[i] as string)[c] ?? '')));
      blocks.push({ kind: 'table', align: head.map((_, c) => align[c] ?? null), head: head.map((h) => parseInline(h)), rows });
      continue;
    }
    if (ITEM.test(line)) {
      const { block, next } = list(lines, i);
      blocks.push(block);
      i = next;
      continue;
    }
    const para = [line.trim()];
    for (i++; i < lines.length && !isBlank(lines[i]) && !startsBlock(lines, i); i++) para.push((lines[i] as string).trim());
    blocks.push({ kind: 'paragraph', children: parseInline(para.join('\n')) });
  }
  return blocks;
}
