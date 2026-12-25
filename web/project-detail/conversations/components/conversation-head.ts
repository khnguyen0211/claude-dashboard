// The head of the chosen conversation: its title, one line of facts, and what can be done with it (buttons from allowedActions).
import { html, nothing, type TemplateResult } from 'lit';
import type { ConversationAction, ConversationView } from '../../../shared/api-types.ts';
import { tr } from '../../../shared/i18n.ts';
import { lastUsedLabel } from '../../../shared/project-format.ts';
import { conversationLabel, rowMeta, sourceLabel } from '../conversation-row-view.ts';

export interface ConversationHeadActions {
  readonly launch: (mode: 'resume' | 'fork') => void;
  readonly mark: (change: { starred?: boolean; hidden?: boolean }) => void;
}

export function conversationHead(c: ConversationView, busy: boolean, on: ConversationHeadActions): TemplateResult {
  const can = (a: ConversationAction) => c.allowedActions.includes(a);
  const source = sourceLabel(c);
  const launched = c.lastLaunch
    ? tr(
        `Last opened from the dashboard ${lastUsedLabel(c.lastLaunch.at)}${c.lastLaunch.accountEmail ? ` · ${c.lastLaunch.accountEmail}` : ''}`,
        `Mở từ dashboard lần cuối ${lastUsedLabel(c.lastLaunch.at)}${c.lastLaunch.accountEmail ? ` · ${c.lastLaunch.accountEmail}` : ''}`,
      )
    : '';
  return html`<div class="vhead">
    <div class="vtitle">
      <span class="t one-line" title=${conversationLabel(c)}>${conversationLabel(c)}</span>
      <span class="s one-line" title=${launched}
        >${c.running ? html`<span class="p-run">${tr('Running', 'Đang chạy')}</span> · ` : nothing}${rowMeta(c)}${source ? ` · ${source}` : ''}</span
      >
    </div>
    <div class="acts">
      ${
        can('resume')
          ? html`<button class="btn primary sm" type="button" data-cmd="resume" ?disabled=${busy} @click=${() => on.launch('resume')}>
              ${tr('▶ Resume', '▶ Tiếp tục')}
            </button>`
          : nothing
      }
      ${
        can('fork')
          ? html`<button
              class="btn sm"
              type="button"
              data-cmd="fork"
              title="${tr('Open a copy: go another way, the original stays as it is', 'Mở bản sao: làm tiếp hướng khác, giữ nguyên bản gốc')}"
              ?disabled=${busy}
              @click=${() => on.launch('fork')}
            >
              ${tr('⑂ Copy', '⑂ Bản sao')}
            </button>`
          : nothing
      }
      ${
        can('hide')
          ? html`<button class="btn sm" type="button" data-cmd="hide" ?disabled=${busy} @click=${() => on.mark({ hidden: !c.hidden })}>
              ${c.hidden ? tr('Unhide', 'Bỏ ẩn') : tr('Hide', 'Ẩn')}
            </button>`
          : nothing
      }
      ${
        can('star')
          ? html`<button
              class="btn icon star-btn"
              type="button"
              data-cmd="star"
              aria-pressed=${String(c.starred)}
              title=${c.starred ? tr('Unstar', 'Bỏ đánh dấu') : tr('Star', 'Đánh dấu')}
              aria-label=${c.starred ? tr('Unstar', 'Bỏ đánh dấu') : tr('Star', 'Đánh dấu')}
              ?disabled=${busy}
              @click=${() => on.mark({ starred: !c.starred })}
            >
              ${c.starred ? '★' : '☆'}
            </button>`
          : nothing
      }
    </div>
  </div>`;
}
