// Step-up confirmation: asks Windows Hello for a fresh assertion bound to one sensitive action on one
// target. The server verifies purpose "<action>:<targetId>" (src/domain/shared/step-up-purpose.ts).
import type { ApiClient } from './api-client.ts';
import { webauthn } from './webauthn-browser.ts';
import { tr } from './i18n.ts';

export async function confirmWithPasskey(api: ApiClient, action: string, targetId: string): Promise<unknown> {
  const optionsJSON = await api.stepUpOptions(action, targetId);
  return webauthn().startAuthentication({ optionsJSON });
}

export function passkeyErrorMessage(err: unknown): string {
  if (err instanceof Error && err.name === 'NotAllowedError')
    return tr('Windows Hello was cancelled or timed out.', 'Đã hủy hoặc hết thời gian xác thực Windows Hello.');
  return err instanceof Error && err.message ? err.message : tr('Something went wrong', 'Có lỗi xảy ra');
}

export const WAITING_FOR_HELLO = tr(
  'Waiting for Windows Hello… (its window may be behind the browser)',
  'Đang chờ Windows Hello… (hộp thoại có thể nằm sau cửa sổ trình duyệt)',
);
