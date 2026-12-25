// Folders Claude Code has opened, compact (owner's review 20/10): one short line each — folder name, where it is,
// when — in one block whose columns line up; the first few shown, the rest revealed by "Show more" (a <details>
// toggle, CSS shows the extra rows of the same list: no state to keep).
// Used by the first-visit state ("Add") and the add form ("Choose").
import { html, nothing, type TemplateResult } from 'lit';
import type { FolderSuggestion } from '../../shared/api-types.ts';
import { lastUsedLabel, splitFolder } from '../../shared/project-format.ts';
import { tr } from '../../shared/i18n.ts';

const SHOWN = 3;
const MAX = 12;

export interface SuggestionListOptions {
  /** Above the list (default: folders Claude Code opened). */
  readonly title?: string;
  /** Word on the right of each row: "Add" / "Choose". */
  readonly action: string;
  readonly choose: (path: string) => void;
}

function row(s: FolderSuggestion, i: number, { action, choose }: SuggestionListOptions): TemplateResult {
  const { name, parent } = splitFolder(s.path);
  return html`<li class=${i >= SHOWN ? 'fs-extra' : ''}>
    <button class="fs-row" type="button" title=${s.path} @click=${() => choose(s.path)}>
      <span class="fs-name one-line">${name}</span>
      <span class="p-path one-line"><bdi>${parent}</bdi></span>
      <span class="fs-when">${lastUsedLabel(s.lastUsedAt) ?? ''}</span>
      <span class="fs-act">${action}</span>
    </button>
  </li>`;
}

export function folderSuggestionList(list: readonly FolderSuggestion[], options: SuggestionListOptions): TemplateResult | typeof nothing {
  const all = list.slice(0, MAX);
  if (!all.length) return nothing;
  const rest = Math.max(0, all.length - SHOWN);
  return html`<div class="fs">
    <div class="p-suggest-title">${options.title ?? tr('Opened by Claude Code before', 'Claude Code từng mở')}</div>
    <ul class="fs-rows">
      ${all.map((s, i) => row(s, i, options))}
    </ul>
    ${
      rest
        ? html`<details class="fs-more">
            <summary>
              <span class="closed">${tr(`Show ${rest} more`, `Xem thêm ${rest} thư mục`)}</span
              ><span class="opened">${tr('Show less', 'Thu gọn')}</span>
            </summary>
          </details>`
        : nothing
    }
  </div>`;
}
