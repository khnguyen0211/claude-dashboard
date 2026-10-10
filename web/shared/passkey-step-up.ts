// Step-up confirmation: asks Windows Hello for a fresh assertion bound to one sensitive action on one
// target. The server verifies purpose "<action>:<targetId>" (src/domain/shared/step-up-purpose.ts).
import type { ApiClient } from './api-client.ts';

interface SimpleWebAuthnBrowser {
  startAuthentication(options: { optionsJSON: unknown }): Promise<unknown>;
}

declare global {
  interface Window {
    /** /vendor/simplewebauthn-browser.js (UMD bundle loaded by the page). */
    readonly SimpleWebAuthnBrowser: SimpleWebAuthnBrowser;
  }
}

export async function confirmWithPasskey(api: ApiClient, action: string, targetId: string): Promise<unknown> {
  const optionsJSON = await api.stepUpOptions(action, targetId);
  return window.SimpleWebAuthnBrowser.startAuthentication({ optionsJSON });
}

export function passkeyErrorMessage(err: unknown): string {
  if (err instanceof Error && err.name === 'NotAllowedError') return 'Đã hủy hoặc hết thời gian xác thực Windows Hello.';
  return err instanceof Error && err.message ? err.message : 'Có lỗi xảy ra';
}

export const WAITING_FOR_HELLO = 'Đang chờ Windows Hello… (hộp thoại có thể nằm sau cửa sổ trình duyệt)';
