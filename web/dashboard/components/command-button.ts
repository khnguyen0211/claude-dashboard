// A button for one registered account command: rendered only when the API allows its policy action,
// disabled (with the command's busy label) while its request runs.
import { html, nothing, type TemplateResult } from 'lit';
import type { AccountView } from '../../shared/api-types.ts';
import type { AccountCommandId } from '../action-registry.ts';
import type { AccountRowContext } from './account-row-context.ts';

export function commandButton(
  ctx: AccountRowContext,
  a: AccountView,
  id: AccountCommandId,
  label: string | TemplateResult,
  cls = '',
  title?: string,
): TemplateResult | typeof nothing {
  if (!ctx.commands.isAvailable(id, a)) return nothing;
  const busy = ctx.state.busy.has(`${id}:${a.id}`);
  return html`<button
    class="btn ${cls}"
    data-act=${id}
    data-id=${a.id}
    title=${title ?? nothing}
    ?disabled=${busy}
    @click=${(e: Event) => ctx.run(id, a, e)}
  >
    ${busy ? (ctx.commands.busyLabel(id) ?? label) : label}
  </button>`;
}
