// The one "label: value" list of an account used everywhere (row details, connect and delete popups),
// instead of three hand-written <dl> copies (plan 02 §3.8).
import { html, type TemplateResult } from 'lit';
import type { ProfileRow } from '../account-row-view.ts';

export function accountProfile(rows: readonly ProfileRow[]): TemplateResult {
  return html`<dl class="profile">
    ${rows.map(
      ([label, value]) =>
        html`<dt>${label}</dt>
          <dd>${value}</dd>`,
    )}
  </dl>`;
}
