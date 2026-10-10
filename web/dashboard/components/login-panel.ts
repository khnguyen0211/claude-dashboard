// The web-login box under an account (or in the connect popup): waiting for the browser login, with
// an optional pasted code, or the failure reason.
import { html, nothing, type TemplateResult } from 'lit';
import type { LoginPanelState } from '../dashboard-store.ts';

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
      Đăng nhập thất bại: ${s.error}
      <div class="actions"><button class="btn" data-act="login-dismiss" @click=${() => on.dismiss(id)}>Đóng</button></div>
    </div>`;
  }
  const link = s.url ? html`<a href=${s.url} target="_blank" rel="noopener noreferrer">Mở lại trang đăng nhập</a>` : 'Đang chờ link…';
  return html`<div class="login-box">
    <strong>Đang chờ đăng nhập…</strong>
    <p>Trình duyệt đã mở tab đăng nhập. Chọn đúng account rồi bấm <em>Authorize</em> — trang này tự cập nhật. ${link}</p>
    <label class="code-row"
      >Nếu trang hiện <em>code</em>, dán vào đây:
      <span
        ><input type="text" id=${`code-${id}`} spellcheck="false" autocomplete="off" />
        <button class="btn primary" data-act="login-code" @click=${(e: Event) => on.submitCode(id, codeOf(e, id))}>Gửi code</button></span
      >
    </label>
    <div class="actions"><button class="btn" data-act="login-cancel" @click=${() => on.cancel(id)}>Hủy</button></div>
  </div>`;
}
