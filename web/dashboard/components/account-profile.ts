// The one "label: value" list of an account used everywhere (row details, connect and delete popups),
// instead of three hand-written <dl> copies (plan 02 §3.8).
import { html, type TemplateResult } from 'lit';
import { planLabel } from '../../shared/account-format.ts';
import type { AccountView } from '../../shared/api-types.ts';
import { tr } from '../../shared/i18n.ts';
import type { ProfileRow } from '../account-row-view.ts';

/** What the owner checks before saving a newly connected account. */
export const connectedRows = (p: AccountView): readonly ProfileRow[] => [
  [tr('Name', 'Tên'), p.displayName || '—'],
  ['Email', p.email ?? ''],
  [tr('Plan', 'Gói'), planLabel(p) || '—'],
  ...(p.organizationName ? [[tr('Organization', 'Tổ chức'), p.organizationName] as const] : []),
];

export function accountProfile(rows: readonly ProfileRow[]): TemplateResult {
  return html`<dl class="profile">
    ${rows.map(
      ([label, value]) =>
        html`<dt>${label}</dt>
          <dd>${value}</dd>`,
    )}
  </dl>`;
}
