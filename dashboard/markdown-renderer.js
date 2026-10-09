// Small, safe Markdown -> HTML renderer for the handbook (no dependencies, no raw HTML).
// Every piece of source text is escaped with esc() before any markup is added.
// Supports: # headings (with ids for the table of contents), paragraphs, - / 1. lists (nested by
// indent), ``` code fences, | tables |, > quotes, > [!TIP] / [!NOTE] / [!WARNING] callouts, ---,
// and inline `code`, **bold**, *italic*, [links](url).
// A fence with language `widget:<name>` becomes an empty <div data-widget="<name>"> that the page
// mounts as an interactive component (e.g. the setup map).
import { esc } from './html-escape.js';

const CALLOUTS = { TIP: 'Mẹo', NOTE: 'Ghi chú', WARNING: 'Lưu ý', IMPORTANT: 'Quan trọng' };
const LIST_ITEM = /^(\s*)([-*]|\d+\.)\s+(.*)$/;
const FENCE = /^\s*```/;

/** Only http(s), in-page anchors and relative links; anything with another scheme is dropped. */
function safeHref(url) {
  const u = url.trim();
  if (/^(https?:\/\/|#|\.{0,2}\/)/i.test(u) || !/^[a-z][a-z0-9+.-]*:/i.test(u)) return u;
  return null;
}

/** Inline markup on one line of source text. */
export function renderInline(text) {
  const codes = [];
  let s = esc(text).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = s
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, url) => {
      const href = safeHref(url);
      if (!href) return label;
      const external = /^https?:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `<a href="${href}"${external}>${label}</a>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<em>$2</em>');
  // eslint-disable-next-line no-control-regex -- NUL marks inline-code placeholders (cannot occur in escaped text)
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[Number(i)]}</code>`);
}

/** Heading text -> anchor id; repeated headings get -2, -3… */
function makeSlugger() {
  const seen = new Map();
  return (text) => {
    const base = text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'muc';
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };
}

const splitRow = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
const isTableSeparator = (line) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(line);
const indentOf = (line) => line.match(/^\s*/)[0].replace(/\t/g, '  ').length;
const isOrderedItem = (line) => /^\d+\./.test(line.trim());

function renderTable(rows) {
  const [head, , ...body] = rows.map(splitRow);
  const cells = (row, tag) => row.map((c) => `<${tag}>${renderInline(c)}</${tag}>`).join('');
  return `<div class="md-table"><table><thead><tr>${cells(head, 'th')}</tr></thead>`
    + `<tbody>${body.map((r) => `<tr>${cells(r, 'td')}</tr>`).join('')}</tbody></table></div>`;
}

/** Lines of one list block (items + deeper-indented continuation lines). */
function renderList(lines) {
  const base = indentOf(lines[0]);
  const ordered = isOrderedItem(lines[0]);
  const items = [];
  for (const line of lines) {
    const m = line.match(LIST_ITEM);
    if (m && indentOf(line) <= base) items.push({ text: m[3], children: [] });
    else items.at(-1)?.children.push(line);
  }
  const html = items.map(({ text, children }) => {
    const nested = children.filter((l) => l.trim());
    const sub = nested.length && LIST_ITEM.test(nested[0]) ? renderList(nested) : nested.map((l) => ` ${renderInline(l.trim())}`).join('');
    return `<li>${renderInline(text)}${sub}</li>`;
  }).join('');
  return ordered ? `<ol>${html}</ol>` : `<ul>${html}</ul>`;
}

function renderBlockquote(lines, ctx) {
  const inner = lines.map((l) => l.replace(/^\s*>\s?/, ''));
  const kind = inner[0]?.match(/^\[!(TIP|NOTE|WARNING|IMPORTANT)\]\s*$/i)?.[1]?.toUpperCase();
  if (!kind) return `<blockquote>${renderBlocks(inner, ctx)}</blockquote>`;
  return `<div class="callout ${kind.toLowerCase()}"><p class="callout-title">${CALLOUTS[kind]}</p>${renderBlocks(inner.slice(1), ctx)}</div>`;
}

const startsBlock = (line, next) => FENCE.test(line) || /^#{1,4}\s/.test(line) || /^\s*>/.test(line)
  || LIST_ITEM.test(line) || /^\s*(-{3,}|\*{3,})\s*$/.test(line) || (line.trim().startsWith('|') && isTableSeparator(next ?? ''));

function renderBlocks(lines, ctx) {
  const out = [];
  let i = 0;
  const takeWhile = (pred) => {
    const start = i;
    while (i < lines.length && pred(lines[i])) i += 1;
    return lines.slice(start, i);
  };
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i += 1; continue; }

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
      const level = heading[1].length;
      const id = ctx.slug(heading[2]);
      if (level >= 2) ctx.toc.push({ level, id, text: heading[2] });
      out.push(`<h${level} id="${id}">${renderInline(heading[2])}</h${level}>`);
      i += 1;
      continue;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { out.push('<hr>'); i += 1; continue; }
    if (line.trim().startsWith('|') && isTableSeparator(lines[i + 1] ?? '')) {
      out.push(renderTable(takeWhile((l) => l.trim().startsWith('|'))));
      continue;
    }
    if (/^\s*>/.test(line)) {
      out.push(renderBlockquote(takeWhile((l) => /^\s*>/.test(l)), ctx));
      continue;
    }
    if (LIST_ITEM.test(line)) {
      const base = indentOf(line);
      const ordered = isOrderedItem(line);
      // Same list = items at a deeper indent, or items at this indent of the same kind (- vs 1.)
      const sameList = (l) => LIST_ITEM.test(l) && (indentOf(l) > base || (indentOf(l) === base && isOrderedItem(l) === ordered));
      const block = [];
      while (i < lines.length) {
        const l = lines[i];
        const isItem = sameList(l);
        const isContinuation = l.trim() && indentOf(l) > base;
        const blankBeforeMore = !l.trim() && i + 1 < lines.length && sameList(lines[i + 1]);
        if (!isItem && !isContinuation && !blankBeforeMore) break;
        block.push(l);
        i += 1;
      }
      out.push(renderList(block));
      continue;
    }
    const para = [line];
    i += 1;
    while (i < lines.length && lines[i].trim() && !startsBlock(lines[i], lines[i + 1])) para.push(lines[i++]);
    out.push(`<p>${para.map((l) => renderInline(l.trim())).join('\n')}</p>`);
  }
  return out.join('\n');
}

/** Markdown source -> { html, toc: [{ level, id, text }] } for headings level 2–4. */
export function renderMarkdown(source) {
  const ctx = { slug: makeSlugger(), toc: [] };
  const html = renderBlocks(String(source ?? '').replace(/\r\n/g, '\n').split('\n'), ctx);
  return { html, toc: ctx.toc };
}
