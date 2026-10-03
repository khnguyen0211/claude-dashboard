// Step-up confirmation: asks Windows Hello for a fresh assertion bound to one
// sensitive action on one target. The server verifies purpose "<action>:<targetId>".
const { startAuthentication } = window.SimpleWebAuthnBrowser;

export async function confirmWithPasskey(api, action, targetId) {
  const optionsJSON = await api('/api/auth/step-up/options', { action, accountId: targetId });
  return startAuthentication({ optionsJSON });
}

export function passkeyErrorMessage(err) {
  if (err?.name === 'NotAllowedError') return 'Đã hủy hoặc hết thời gian xác thực Windows Hello.';
  return err?.message || 'Có lỗi xảy ra';
}

export const WAITING_FOR_HELLO = 'Đang chờ Windows Hello… (hộp thoại có thể nằm sau cửa sổ trình duyệt)';
