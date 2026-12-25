// The chosen conversation's turns (removed mockup project-detail-v4): "Show earlier turns" on top, then each turn — the owner's
// prompt as typed (Claude Code shows it verbatim), Claude's text as the Markdown it is (markdown-view.ts, decision 55),
// one quiet line of the tools used, a note when text was cut or the conversation was summarized; "⑂ Branch from here" under
// a turn the server gave a branch point (plans/09: every turn but the last, when the conversation allows it), and where a
// branch the dashboard made came from. Never tool output or thinking (the API never returns them).
import { html, nothing, type TemplateResult } from 'lit';
import type { ConversationView, TurnView } from '../../../shared/api-types.ts';
import type { TurnsLoad } from '../../detail-store.ts';
import type { MarkdownCache } from '../markdown/markdown-cache.ts';
import { branchOriginLine, toolsLine } from '../turn-view.ts';
import { markdownView } from './markdown-view.ts';
import { tr } from '../../../shared/i18n.ts';

export interface TurnsOptions {
  readonly older: () => void;
  readonly md: MarkdownCache;
  /** "⑂ Branch from here" on turn `t`; null = the conversation cannot be branched. */
  readonly branch: ((t: TurnView) => void) | null;
  readonly busy: boolean;
  readonly origin: ConversationView['branchedFrom'];
  readonly showOrigin: () => void;
}

function turn(t: TurnView, o: TurnsOptions): TemplateResult {
  const md = o.md;
  const tools = toolsLine(t.tools);
  const branch = o.branch;
  return html`<div class="msg you" data-turn=${t.index}><p>${t.prompt}</p></div>
    ${t.reply.map((r) => html`<div class="msg ai">${markdownView(md.blocks(r))}</div>`)}
    ${tools ? html`<div class="turn-note">${tools}</div>` : nothing}
    ${t.cut ? html`<div class="turn-note">${tr('Some very long text was cut, see all of it in Claude Code.', 'Một phần chữ quá dài đã được cắt, xem đầy đủ trong Claude Code.')}</div>` : nothing}
    ${t.compacted ? html`<div class="turn-mark">${tr('Claude Code summarised the conversation up to here', 'Claude Code đã tóm tắt hội thoại tới đây')}</div>` : nothing}
    ${
      branch && t.branchPoint
        ? html`<button
            class="btn ghost sm turn-branch"
            type="button"
            data-cmd="turn-branch"
            data-turn=${t.index}
            ?disabled=${o.busy}
            @click=${() => branch(t)}
          >
            ${tr('⑂ Branch from here', '⑂ Rẽ nhánh từ đây')}
          </button>`
        : nothing
    }`;
}

/** The turns area; `o.older` asks for the previous page; `o.md` parses each reply once. */
export function conversationTurns(load: TurnsLoad | null, o: TurnsOptions): TemplateResult {
  if (!load || load.status === 'loading')
    return html`<div class="turns" aria-busy="true">
      <span class="sk ghost-line turn-ghost you"></span><span class="sk ghost-line turn-ghost"></span>
    </div>`;
  if (load.status === 'error') return html`<div class="turns"><p class="turn-note">${load.message}</p></div>`;
  if (!load.turns.length) return html`<div class="turns"><p class="turn-note">${tr('No turn yet.', 'Chưa có lượt nào.')}</p></div>`;
  const origin = branchOriginLine(o.origin);
  return html`<div class="turns thin-scroll">
    ${origin ? html`<button class="turn-mark turn-origin" type="button" data-cmd="branch-origin" @click=${o.showOrigin}>${origin}</button>` : nothing}
    ${
      load.hasMore
        ? html`<button class="btn ghost sm more" type="button" data-cmd="older" ?disabled=${load.older} @click=${o.older}>
            ${load.older ? tr('Loading…', 'Đang tải…') : tr('Show earlier turns', 'Xem cũ hơn')}
          </button>`
        : nothing
    }
    ${load.turns.map((t) => turn(t, o))}
  </div>`;
}
