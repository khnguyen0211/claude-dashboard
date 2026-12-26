// One project as a card in the grid of the Projects page (plan 14): its name (= its page), how many conversations and when it was last
// used, the running and newest conversations (each opens on the project's page, ▷ resumes it in a terminal), and the same keys as
// in the list. A quiet project is a small card without conversations.
import { html, nothing, type TemplateResult } from 'lit';
import { conversationLabel } from '../../project-detail/conversations/conversation-row-view.ts';
import { canProject, projectPageUrl } from '../../shared/project-format.ts';
import { tr } from '../../shared/i18n.ts';
import { icon } from '../admin-icons.ts';
import { newKey } from '../../launching/launching.ts';
import type { AdminState } from '../admin-store.ts';
import { sessionUrl } from '../admin-urls.ts';
import { cardRows, isQuiet, QUIET_DAYS, sessionTime, type SessionGroup, type SessionRow } from '../sessions-view.ts';
import { projectActions, projectNote, projectSign, type ProjectGroupHandlers } from './project-group.ts';
import type { SessionTableOptions } from './session-table.ts';

const ROWS = 3;
const ROWS_NARROWED = 6;

function conversation({ project, c }: SessionRow, o: SessionTableOptions): TemplateResult {
  const name = conversationLabel(c);
  const resume = tr('Resume in a terminal', 'Tiếp tục trong terminal');
  return html`<li data-session=${c.sessionId}>
    ${c.running ? html`<i class="live" title="${tr('Running', 'Đang chạy')}"></i>` : c.starred ? icon('star', 'star') : html`<i class="dot"></i>`}
    <a href=${sessionUrl(project, c)} title=${name}>${name}</a><time>${sessionTime(c)}</time>
    ${
      c.allowedActions.includes('resume')
        ? html`<button
            class="icon-btn"
            type="button"
            data-cmd="resume"
            title=${resume}
            aria-label="${resume}: ${name}"
            ?disabled=${o.opening.has(c.sessionId)}
            @click=${() => o.resume(project, c)}
          >
            ${icon('play')}
          </button>`
        : nothing
    }
  </li>`;
}

function card(
  g: SessionGroup,
  small: boolean,
  s: AdminState,
  processes: number,
  o: SessionTableOptions,
  on: ProjectGroupHandlers,
): TemplateResult {
  const p = g.project;
  const narrowed = s.filter !== 'all' || Boolean(s.query.trim());
  const rows = small ? [] : cardRows(g.rows, narrowed ? ROWS_NARROWED : ROWS);
  const waiting = canProject(p, 'viewConversations') && !g.rows.length && (!g.load || g.load.status === 'loading');
  const more = g.rows.length - rows.length;
  const open = canProject(p, 'browseFiles');
  return html`<article class="prj ${small ? 'is-small' : ''}" data-project=${p.id} data-ledge="9" aria-label=${p.name}>
    <header>
      ${projectSign(p)}
      ${open ? html`<a class="prj-name" href=${projectPageUrl(p)} title=${p.path}>${p.name}</a>` : html`<b class="prj-name" title=${p.path}>${p.name}</b>`}
      ${p.pinned ? icon('star', 'star') : nothing}
    </header>
    <p class="prj-note">${projectNote(g, processes, true)}</p>
    ${
      small
        ? nothing
        : html`<ul>
            ${waiting ? [0, 1].map(() => html`<li class="is-ghost" aria-hidden="true"><span class="sk ghost-line"></span></li>`) : rows.map((r) => conversation(r, o))}
          </ul>`
    }
    <footer>
      ${!small && open && more > 0 ? html`<a class="lk" href=${projectPageUrl(p)}>${tr(`${more} more`, `Thêm ${more}`)}</a>` : nothing}
      ${projectActions(p, o.opening.has(newKey(p)), on)}
    </footer>
  </article>`;
}

/** The projects in use, then the quiet ones under a title of their own (not while a search or a filter narrows the page). */
export function projectGrid(
  groups: readonly SessionGroup[],
  s: AdminState,
  processes: Readonly<Record<string, number>>,
  o: SessionTableOptions,
  on: ProjectGroupHandlers,
): TemplateResult {
  const narrowed = s.filter !== 'all' || Boolean(s.query.trim());
  const count = (g: SessionGroup) => processes[g.project.id] ?? 0;
  const quiet = narrowed ? [] : groups.filter((g) => isQuiet(g, count(g)));
  const busy = groups.filter((g) => !quiet.includes(g));
  return html`<div class="prjs">${busy.map((g) => card(g, false, s, count(g), o, on))}</div>
    ${
      quiet.length
        ? html`<h2 class="prjs-quiet">
              ${tr(`Not used for ${QUIET_DAYS} days`, `Không dùng quá ${QUIET_DAYS} ngày`)} <small>${quiet.length}</small>
            </h2>
            <div class="prjs">${quiet.map((g) => card(g, true, s, count(g), o, on))}</div>`
        : nothing
    }`;
}

export const ghostCards = (n = 6): TemplateResult =>
  html`<div class="prjs" aria-hidden="true">
    ${Array.from({ length: n }, () => html`<article class="prj"><span class="sk ghost-line"></span><span class="sk ghost-line"></span></article>`)}
  </div>`;
