// The chosen conversation's turns (mockups/project-detail-v4.html): "Xem cũ hơn" on top, then each turn — the owner's
// prompt as typed (Claude Code shows it verbatim), Claude's text as the Markdown it is (markdown-view.ts, decision 55),
// one quiet line of the tools used, a note when text was cut or the conversation was summarized. Never tool output or
// thinking (the API never returns them).
import { html, nothing, type TemplateResult } from 'lit';
import type { Turn } from '../../../shared/api-types.ts';
import type { TurnsLoad } from '../../detail-store.ts';
import type { MarkdownCache } from '../markdown/markdown-cache.ts';
import { toolsLine } from '../turn-view.ts';
import { markdownView } from './markdown-view.ts';

function turn(t: Turn, md: MarkdownCache): TemplateResult {
  const tools = toolsLine(t.tools);
  return html`<div class="msg you" data-turn=${t.index}><p>${t.prompt}</p></div>
    ${t.reply.map((r) => html`<div class="msg ai">${markdownView(md.blocks(r))}</div>`)}
    ${tools ? html`<div class="turn-note">${tools}</div>` : nothing}
    ${t.cut ? html`<div class="turn-note">Một phần chữ quá dài đã được cắt, xem đầy đủ trong Claude Code.</div>` : nothing}
    ${t.compacted ? html`<div class="turn-mark">Claude Code đã tóm tắt hội thoại tới đây</div>` : nothing}`;
}

/** The turns area; `older` asks for the previous page; `md` parses each reply once. */
export function conversationTurns(load: TurnsLoad | null, older: () => void, md: MarkdownCache): TemplateResult {
  if (!load || load.status === 'loading')
    return html`<div class="turns" aria-busy="true">
      <span class="sk ghost-line turn-ghost you"></span><span class="sk ghost-line turn-ghost"></span>
    </div>`;
  if (load.status === 'error') return html`<div class="turns"><p class="turn-note">${load.message}</p></div>`;
  if (!load.turns.length) return html`<div class="turns"><p class="turn-note">Chưa có lượt nào.</p></div>`;
  return html`<div class="turns thin-scroll">
    ${
      load.hasMore
        ? html`<button class="btn ghost sm more" type="button" data-cmd="older" ?disabled=${load.older} @click=${older}>
            ${load.older ? 'Đang tải…' : 'Xem cũ hơn'}
          </button>`
        : nothing
    }
    ${load.turns.map((t) => turn(t, md))}
  </div>`;
}
