// The conversations table of "Lighthouse" (plan 11): a flat list (overview) or one foldable group per project (Projects). A row
// opens the conversation on its project's page; "Resume" opens it in a terminal. Buttons come from allowedActions only.
// Narrow screens drop columns (visibleColumns): the table never scrolls sideways.
import { html, nothing, type TemplateResult } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import type { ConversationView, ProjectView } from '../../shared/api-types.ts';
import { conversationLabel, isFaded } from '../../project-detail/conversations/conversation-row-view.ts';
import { icon } from '../admin-icons.ts';
import { sessionUrl } from '../admin-urls.ts';
import { sessionTime, sourceName, type SessionRow, type SessionSort, type SortKey } from '../sessions-view.ts';
import { tr } from '../../shared/i18n.ts';

export type Column = 'mark' | 'title' | 'project' | 'branch' | 'turns' | 'source' | 'time' | 'act';

export interface SessionTableOptions {
  readonly columns: readonly Column[];
  /** Sortable heads; absent = plain ones. */
  readonly sort?: { readonly now: SessionSort; readonly by: (key: SortKey) => void };
  readonly opening: ReadonlySet<string>;
  readonly resume: (project: ProjectView, c: ConversationView) => void;
}

const HEAD: Readonly<Record<Column, string>> = {
  mark: '',
  title: 'Conversation',
  project: 'Project',
  branch: tr('Branch', 'Nhánh'),
  turns: tr('Turns', 'Lượt'),
  source: tr('Opened in', 'Mở từ'),
  time: tr('Last activity', 'Lần cuối'),
  act: '',
};
const SORTABLE: ReadonlySet<Column> = new Set<Column>(['title', 'branch', 'turns', 'source', 'time']);

/** The columns that fit: tablets drop branch and source, phones keep the title and the time. */
export function visibleColumns(columns: readonly Column[], width = window.innerWidth): readonly Column[] {
  const hidden: readonly Column[] =
    width <= 640 ? ['project', 'branch', 'turns', 'source', 'act'] : width <= 1100 ? ['branch', 'source'] : [];
  return columns.filter((c) => !hidden.includes(c));
}

function mark(c: ConversationView): TemplateResult {
  if (c.running) return html`<i class="live" title="${tr('Running', 'Đang chạy')}"></i>`;
  return c.starred ? icon('star', 'star') : html`<i class="dot"></i>`;
}

function cell(column: Column, { project, c }: SessionRow, o: SessionTableOptions): TemplateResult | string | null {
  switch (column) {
    case 'mark':
      return mark(c);
    case 'title':
      return html`<a class="ad-row-link" href=${sessionUrl(project, c)} title=${conversationLabel(c)}>${conversationLabel(c)}</a>`;
    case 'project':
      return project.name;
    case 'branch':
      return c.branch ? html`<span class="mono" title=${c.branch}>${c.branch}</span>` : null;
    case 'turns':
      return c.state === 'unreadable' ? null : String(c.turns);
    case 'source':
      return sourceName(c);
    case 'time':
      return sessionTime(c);
    case 'act':
      return c.allowedActions.includes('resume')
        ? html`<button
            class="btn sm"
            type="button"
            data-cmd="resume"
            ?disabled=${o.opening.has(c.sessionId)}
            @click=${() => o.resume(project, c)}
          >
            ${o.opening.has(c.sessionId) ? tr('Opening…', 'Đang mở…') : tr('Resume', 'Tiếp tục')}
          </button>`
        : null;
  }
}

/** Anywhere on the row opens it, except its own link and buttons (which do what they say). */
function openRow(e: MouseEvent): void {
  if ((e.target as Element).closest('a, button') || String(getSelection())) return;
  (e.currentTarget as Element).querySelector<HTMLAnchorElement>('.ad-row-link')?.click();
}

export function sessionRows(rows: readonly SessionRow[], o: SessionTableOptions): unknown {
  return repeat(
    rows,
    (r) => r.c.sessionId,
    (r) =>
      html`<tr data-key=${r.c.sessionId} data-session=${r.c.sessionId} class=${isFaded(r.c) ? 'is-faded' : ''} @click=${openRow}>
        ${o.columns.map((k) => html`<td class="k-${k}">${cell(k, r, o)}</td>`)}
      </tr>`,
  );
}

function head(k: Column, sort: SessionTableOptions['sort']): TemplateResult {
  if (!sort || !SORTABLE.has(k)) return html`<th class="k-${k}">${HEAD[k]}</th>`;
  const on = sort.now.key === k;
  const direction = on ? (sort.now.dir === 1 ? 'ascending' : 'descending') : 'none';
  return html`<th class="k-${k}" aria-sort=${direction}>
    <button type="button" data-sort=${k} @click=${() => sort.by(k as SortKey)}>
      ${HEAD[k]}${on ? icon('chevronDown', sort.now.dir === 1 ? 'up' : '') : nothing}
    </button>
  </th>`;
}

/** `body`: rows, or the groups' own <tbody> parts. */
export const sessionTable = (body: unknown, o: SessionTableOptions): TemplateResult =>
  html`<table class="tb ses">
    <thead>
      <tr>
        ${o.columns.map((k) => head(k, o.sort))}
      </tr>
    </thead>
    ${body}
  </table>`;

/** Rows on their way: faded lines, no text. */
export const ghostRows = (columns: number, n = 4): TemplateResult =>
  html`${Array.from(
    { length: n },
    (_, i) =>
      html`<tr aria-hidden="true">
        <td colspan=${columns} class="k-ghost"><span class="sk ghost-line" style="width:${[52, 38, 60, 44][i % 4]}%"></span></td>
      </tr>`,
  )}`;
