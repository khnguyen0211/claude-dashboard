// Small, safe Markdown -> HTML renderer for the handbook (no dependencies, no raw HTML).
// Every piece of source text is escaped with esc() before any markup is added.
// Supports: # headings (with ids for the table of contents), paragraphs, - / 1. lists (nested by
// indent), ``` code fences, | tables |, > quotes, > [!TIP] / [!NOTE] / [!WARNING] callouts, ---,
// and inline `code`, **bold**, *italic*, [links](url).
// A fence with language `widget:<name>` becomes an empty <div data-widget="<name>"> that the page
// mounts as an interactive component (e.g. the setup map).
import { esc } from '../shared/html-escape.ts';
import { makeSlugger, renderInline } from './markdown-inline.ts';

export { renderInline };

export interface TocEntry {
  readonly level: number;
  readonly id: string;
  readonly text: string;
}

interface RenderContext {
  readonly slug: (text: string) => string;
  readonly toc: TocEntry[];
}

const CALLOUTS: Readonly<Record<string, string>> = { TIP: 'Mẹo', NOTE: 'Ghi chú', WARNING: 'Lưu ý', IMPORTANT: 'Quan trọng' };
const LIST_ITEM = /^(\s*)([-*]|\d+\.)\s+(.*)$/;
const FENCE = /^\s*```/;

const splitRow = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim());
const isTableSeparator = (line: string) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line);
const indentOf = (line: string) => (line.match(/^\s*/)?.[0] ?? '').replace(/\t/g, '  ').length;
const isOrderedItem = (line: string) => /^\d+\./.test(line.trim());

function renderTable(rows: readonly string[]): string {
  const [head = [], , ...body] = rows.map(splitRow);
  const cells = (row: readonly string[], tag: 'th' | 'td') => row.map((c) => `<${tag}>${renderInline(c)}</${tag}>`).join('');
  return (
    `<div class="md-table"><table><thead><tr>${cells(head, 'th')}</tr></thead>` +
    `<tbody>${body.map((r) => `<tr>${cells(r, 'td')}</tr>`).join('')}</tbody></table></div>`
  );
}

/** Lines of one list block (items + deeper-indented continuation lines). */
function renderList(lines: readonly string[]): string {
  const first = lines[0] ?? '';
  const base = indentOf(first);
  const ordered = isOrderedItem(first);
  const items: Array<{ text: string; children: string[] }> = [];
  for (const line of lines) {
    const m = line.match(LIST_ITEM);
    if (m && indentOf(line) <= base) items.push({ text: m[3] ?? '', children: [] });
    else items.at(-1)?.children.push(line);
  }
  const html = items
    .map(({ text, children }) => {
      const nested = children.filter((l) => l.trim());
      const sub =
        nested.length && LIST_ITEM.test(nested[0] ?? '') ? renderList(nested) : nested.map((l) => ` ${renderInline(l.trim())}`).join('');
      return `<li>${renderInline(text)}${sub}</li>`;
    })
    .join('');
  return ordered ? `<ol>${html}</ol>` : `<ul>${html}</ul>`;
}

function renderBlockquote(lines: readonly string[], ctx: RenderContext): string {
  const inner = lines.map((l) => l.replace(/^\s*>\s?/, ''));
  const kind = inner[0]?.match(/^\[!(TIP|NOTE|WARNING|IMPORTANT)\]\s*$/i)?.[1]?.toUpperCase();
  if (!kind) return `<blockquote>${renderBlocks(inner, ctx)}</blockquote>`;
  return `<div class="callout ${kind.toLowerCase()}"><p class="callout-title">${CALLOUTS[kind]}</p>${renderBlocks(inner.slice(1), ctx)}</div>`;
}

const startsBlock = (line: string, next: string | undefined) =>
  FENCE.test(line) ||
  /^#{1,4}\s/.test(line) ||
  /^\s*>/.test(line) ||
  LIST_ITEM.test(line) ||
  /^\s*(-{3,}|\*{3,})\s*$/.test(line) ||
  (line.trim().startsWith('|') && isTableSeparator(next ?? ''));

function renderBlocks(lines: readonly string[], ctx: RenderContext): string {
  const out: string[] = [];
  let i = 0;
  const at = (n: number) => lines[n] ?? '';
  const takeWhile = (pred: (line: string) => boolean) => {
    const start = i;
    while (i < lines.length && pred(at(i))) i += 1;
    return lines.slice(start, i);
  };
  while (i < lines.length) {
    const line = at(i);
    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (FENCE.test(line)) {
      const lang = line.trim().slice(3).trim();
      i += 1;
      const code = takeWhile((l) => !FENCE.test(l));
      i += 1; // closing fence
      const widget = lang.match(/^widget:([a-z0-9-]+)$/);
      if (widget) {
        out.push(`<div class="md-widget" data-widget="${widget[1]}"></div>`);
        continue;
      }
      out.push(`<pre class="md-code"${lang ? ` data-lang="${esc(lang)}"` : ''}><code>${esc(code.join('\n'))}</code></pre>`);
      continue;
    }
    const heading = line.match(/^(#{1,4})\s+(.+?)\s*#*\s*$/);
    if (heading) {
      const level = heading[1]?.length ?? 1;
      const text = heading[2] ?? '';
      const id = ctx.slug(text);
      if (level >= 2) ctx.toc.push({ level, id, text });
      out.push(`<h${level} id="${id}">${renderInline(text)}</h${level}>`);
      i += 1;
      continue;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      out.push('<hr>');
      i += 1;
      continue;
    }
    if (line.trim().startsWith('|') && isTableSeparator(at(i + 1))) {
      out.push(renderTable(takeWhile((l) => l.trim().startsWith('|'))));
      continue;
    }
    if (/^\s*>/.test(line)) {
      out.push(
        renderBlockquote(
          takeWhile((l) => /^\s*>/.test(l)),
          ctx,
        ),
      );
      continue;
    }
    if (LIST_ITEM.test(line)) {
      const base = indentOf(line);
      const ordered = isOrderedItem(line);
      // Same list = items at a deeper indent, or items at this indent of the same kind (- vs 1.)
      const sameList = (l: string) => LIST_ITEM.test(l) && (indentOf(l) > base || (indentOf(l) === base && isOrderedItem(l) === ordered));
      const block: string[] = [];
      while (i < lines.length) {
        const l = at(i);
        const isItem = sameList(l);
        const isContinuation = l.trim() && indentOf(l) > base;
        const blankBeforeMore = !l.trim() && i + 1 < lines.length && sameList(at(i + 1));
        if (!isItem && !isContinuation && !blankBeforeMore) break;
        block.push(l);
        i += 1;
      }
      out.push(renderList(block));
      continue;
    }
    const para = [line];
    i += 1;
    while (i < lines.length && at(i).trim() && !startsBlock(at(i), lines[i + 1])) para.push(at(i++));
    out.push(`<p>${para.map((l) => renderInline(l.trim())).join('\n')}</p>`);
  }
  return out.join('\n');
}

/** Markdown source -> { html, toc: [{ level, id, text }] } for headings level 2–4. */
export function renderMarkdown(source: string | null | undefined): { html: string; toc: TocEntry[] } {
  const ctx: RenderContext = { slug: makeSlugger(), toc: [] };
  const html = renderBlocks(
    String(source ?? '')
      .replace(/\r\n/g, '\n')
      .split('\n'),
    ctx,
  );
  return { html, toc: ctx.toc };
}
