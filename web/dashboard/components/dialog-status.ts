// The status line of a popup ("Đang chuyển…", an error, a success note).
import { html, type TemplateResult } from 'lit';

export interface DialogStatus {
  /** Plain text, or a template for a line with markup (e.g. a bold email). */
  readonly text: string | TemplateResult;
  readonly kind?: 'error' | 'ok';
}

export function dialogStatus(id: string, { text, kind }: DialogStatus): TemplateResult {
  return html`<p class="dialog-status ${kind ?? ''}" id=${id}>${text}</p>`;
}
