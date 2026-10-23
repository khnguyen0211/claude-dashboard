// The chosen conversation's turns (mockups/project-detail-v4.html): "Xem cũ hơn" on top, then each turn — the owner's
// prompt, Claude's text, one quiet line of the tools used, a note when text was cut or the conversation was summarized.
// Text is plain + code (turn-view.ts); never tool output or thinking (the API never returns them).
import { html, nothing, type TemplateResult } from 'lit';
import type { Turn } from '../../../shared/api-types.ts';
import type { TurnsLoad } from '../../detail-store.ts';
import { textBlocks, toolsLine } from '../turn-view.ts';

const text = (value: string): TemplateResult =>
  html`${textBlocks(value).map((b) =>
    b.kind === 'code'
      ? html`<pre class="msg-code">${b.text}</pre>`
      : html`<p>${b.pieces.map((p) => (p.code ? html`<code>${p.text}</code>` : p.text))}</p>`,
  )}`;

function turn(t: Turn): TemplateResult {
  const tools = toolsLine(t.tools);
  return html`<div class="msg you" data-turn=${t.index}>${text(t.prompt)}</div>
    ${t.reply.map((r) => html`<div class="msg ai">${text(r)}</div>`)} ${tools ? html`<div class="turn-note">${tools}</div>` : nothing}
    ${t.cut ? html`<div class="turn-note">Một phần chữ quá dài đã được cắt, xem đầy đủ trong Claude Code.</div>` : nothing}
    ${t.compacted ? html`<div class="turn-mark">Claude Code đã tóm tắt hội thoại tới đây</div>` : nothing}`;
}

/** The turns area; `older` asks for the previous page. */
export function conversationTurns(load: TurnsLoad | null, older: () => void): TemplateResult {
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
    ${load.turns.map(turn)}
  </div>`;
}
