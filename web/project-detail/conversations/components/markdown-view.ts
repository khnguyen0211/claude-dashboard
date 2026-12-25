// Claude's reply text rendered as the Markdown it is (decision 55), from the parsed tree (markdown/): Lit templates
// only, so every piece of text is escaped (raw HTML in a reply shows as text) and links can only be http(s) / mailto,
// opened in a new tab without access to this page. Wide tables and code scroll inside their own box, with the page's
// thin scrollbar (`.thin-scroll`, never the browser's default bar with arrows).
import { html, nothing, type TemplateResult } from 'lit';
import type { Block, ListItem } from '../markdown/markdown-blocks.ts';
import type { Inline } from '../markdown/markdown-inline.ts';
import { tr } from '../../../shared/i18n.ts';

function inline(nodes: readonly Inline[]): TemplateResult {
  return html`${nodes.map((n) => {
    switch (n.kind) {
      case 'text':
        return n.text;
      case 'code':
        return html`<code>${n.text}</code>`;
      case 'strong':
        return html`<strong>${inline(n.children)}</strong>`;
      case 'em':
        return html`<em>${inline(n.children)}</em>`;
      case 'del':
        return html`<del>${inline(n.children)}</del>`;
      case 'link':
        return html`<a href=${n.href} target="_blank" rel="noopener noreferrer">${inline(n.children)}</a>`;
    }
  })}`;
}

function heading(level: number, content: TemplateResult): TemplateResult {
  // Headings inside a reply stay small: the page's own titles come first
  if (level <= 1) return html`<h3 class="md-h1">${content}</h3>`;
  if (level === 2) return html`<h4 class="md-h2">${content}</h4>`;
  return html`<h5 class="md-h3">${content}</h5>`;
}

const item = (it: ListItem): TemplateResult =>
  html`<li class=${it.checked === null ? '' : 'md-task'}>
    ${it.checked === null ? nothing : html`<input type="checkbox" disabled .checked=${it.checked} aria-label=${it.checked ? tr('Done', 'Đã xong') : tr('Not done', 'Chưa xong')} />`}
    ${blocks(it.blocks)}
  </li>`;

function block(b: Block): TemplateResult {
  switch (b.kind) {
    case 'heading':
      return heading(b.level, inline(b.children));
    case 'paragraph':
      return html`<p>${inline(b.children)}</p>`;
    case 'code':
      return html`<div class="md-code">
        ${b.lang ? html`<span class="md-lang">${b.lang}</span>` : nothing}
        <pre class="thin-scroll"><code>${b.text}</code></pre>
      </div>`;
    case 'list':
      return b.ordered
        ? html`<ol start=${b.start}>
            ${b.items.map(item)}
          </ol>`
        : html`<ul>
            ${b.items.map(item)}
          </ul>`;
    case 'quote':
      return html`<blockquote>${blocks(b.blocks)}</blockquote>`;
    case 'rule':
      return html`<hr />`;
    case 'table':
      return html`<div class="md-table thin-scroll">
        <table>
          <thead>
            <tr>
              ${b.head.map((h, c) => html`<th style=${b.align[c] ? `text-align:${b.align[c]}` : ''}>${inline(h)}</th>`)}
            </tr>
          </thead>
          <tbody>
            ${b.rows.map(
              (row) =>
                html`<tr>
                  ${row.map((cell, c) => html`<td style=${b.align[c] ? `text-align:${b.align[c]}` : ''}>${inline(cell)}</td>`)}
                </tr>`,
            )}
          </tbody>
        </table>
      </div>`;
  }
}

const blocks = (list: readonly Block[]): TemplateResult => html`${list.map(block)}`;

/** A reply's parsed Markdown (MarkdownCache parses each text once). */
export const markdownView = (parsed: readonly Block[]): TemplateResult => html`<div class="md">${blocks(parsed)}</div>`;
