// The web-login box under an account (or in the connect popup): waiting for the browser login, with
// an optional pasted code, or the failure reason.
import { html, nothing, type TemplateResult } from 'lit';
import type { LoginPanelState } from '../dashboard-store.ts';
import { tr } from '../../shared/i18n.ts';

export interface LoginPanelActions {
  submitCode(id: string, code: string): void;
  cancel(id: string): void;
  dismiss(id: string): void;
}

function codeOf(event: Event, id: string): string {
  const box = (event.target as HTMLElement).closest('.login-box');
  return box?.querySelector<HTMLInputElement>(`#code-${CSS.escape(id)}`)?.value ?? '';
}

export function loginPanel(id: string, s: LoginPanelState | undefined, on: LoginPanelActions): TemplateResult | typeof nothing {
  if (!s) return nothing;
  if (s.status === 'failed') {
    return html`<div class="login-box error">
      ${tr('Login failed:', 'Đăng nhập thất bại:')} ${s.error}
      <div class="actions"><button class="btn" data-act="login-dismiss" @click=${() => on.dismiss(id)}>${tr('Close', 'Đóng')}</button></div>
    </div>`;
  }
  const link = s.url
    ? html`<a href=${s.url} target="_blank" rel="noopener noreferrer">${tr('Open the login page again', 'Mở lại trang đăng nhập')}</a>`
    : tr('Waiting for the link…', 'Đang chờ link…');
  return html`<div class="login-box">
    <strong>${tr('Waiting for the login…', 'Đang chờ đăng nhập…')}</strong>
    <p>
      ${tr('The browser opened the login page. Pick the right account, then press', 'Trình duyệt đã mở tab đăng nhập. Chọn đúng account rồi bấm')}
      <em>Authorize</em> ${tr('; this page updates by itself.', '— trang này tự cập nhật.')} ${link}
    </p>
    <label class="code-row"
      >${tr('If the page shows', 'Nếu trang hiện')} <em>code</em>${tr(', paste it here:', ', dán vào đây:')}
      <span
        ><input type="text" id=${`code-${id}`} spellcheck="false" autocomplete="off" />
        <button class="btn primary" data-act="login-code" @click=${(e: Event) => on.submitCode(id, codeOf(e, id))}>
          ${tr('Send code', 'Gửi code')}
        </button></span
      >
    </label>
    <div class="actions"><button class="btn" data-act="login-cancel" @click=${() => on.cancel(id)}>${tr('Cancel', 'Hủy')}</button></div>
  </div>`;
}
