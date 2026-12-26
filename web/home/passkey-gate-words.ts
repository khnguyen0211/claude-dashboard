// What the passkey gate says in each of its modes (web/home/passkey-gate.ts).
import { tr } from '../shared/i18n.ts';

/** unreachable = the server did not say whether there is a passkey: neither can be done, only asked again. */
export type GateMode = 'auth' | 'register' | 'unreachable';

export const HELLO_HINT = tr(
  'The Windows Security window may be behind the browser: look at the taskbar.',
  'Hộp thoại Windows Security có thể nằm sau cửa sổ trình duyệt — xem thanh taskbar.',
);
export const WORDS: Readonly<Record<GateMode, { readonly title: string; readonly text: string; readonly go: string }>> = {
  register: {
    title: tr('Set up the first passkey', 'Thiết lập passkey lần đầu'),
    text: tr(
      "Type the setup code shown in the server's console window. Windows Hello then creates a passkey for this page.",
      'Nhập mã setup đang hiện trong cửa sổ console của server. Sau đó Windows Hello sẽ tạo passkey cho trang này.',
    ),
    go: tr('Register', 'Đăng ký'),
  },
  auth: {
    title: tr('Verify to continue', 'Xác thực để tiếp tục'),
    text: tr(
      "Use this laptop's Windows Hello (PIN, fingerprint or face) to open Claude Management.",
      'Dùng Windows Hello của laptop (PIN, vân tay hoặc khuôn mặt) để mở Claude Management.',
    ),
    go: tr('Verify', 'Xác thực'),
  },
  unreachable: {
    title: tr('The dashboard is not answering', 'Dashboard không trả lời'),
    text: tr('Start it again (restart.bat), then try once more.', 'Chạy lại (restart.bat) rồi thử lại.'),
    go: tr('Try again', 'Thử lại'),
  },
};
