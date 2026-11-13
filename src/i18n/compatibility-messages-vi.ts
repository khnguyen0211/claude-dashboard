// Vietnamese wording of the Claude Code compatibility checks (dashboard banner, CLI doctor, and the
// reason inside SWITCH_BLOCKED_INCOMPATIBLE).
import type { BlockingCheck, CompatibilityIssue, WarningCheck } from '../application/ports/claude-compatibility.ts';

const MESSAGES: { readonly [C in BlockingCheck | WarningCheck]: (subject: string | null, verifiedUpTo: string) => string } = {
  'credentials-in-keychain': () =>
    'Claude Code trên macOS lưu token trong Keychain, không phải file .credentials.json, nên dashboard không chuyển token được.',
  'credentials-format-changed': (subject) =>
    `File token ${subject ?? ''} không còn đúng định dạng dashboard biết (thiếu claudeAiOauth). Có thể Claude Code đã đổi cách lưu token.`,
  'claude-not-found': () => 'Không tìm thấy lệnh claude trên PATH.',
  'version-unreadable': (subject) => `Không đọc được phiên bản Claude Code${subject ? ` ("${subject}")` : ''}.`,
  'version-not-verified': (subject, verifiedUpTo) =>
    `Claude Code ${subject ?? ''} mới hơn bản dashboard đã kiểm chứng (${verifiedUpTo}). Switch vẫn chạy và tự kiểm tra kết quả; nếu thấy lạ hãy báo lại.`,
  'transcript-format-changed': (subject) =>
    `Transcript của Claude Code có loại dòng dashboard chưa biết (${subject ?? ''}): danh sách conversation có thể thiếu tiêu đề; Tiếp tục vẫn dùng được.`,
  'turn-branch-unavailable': (subject) =>
    `Không rẽ nhánh conversation được (Agent SDK ${subject ?? 'chưa cài'} không dùng được): nút "Rẽ nhánh từ đây" bị ẩn; Tiếp tục và Bản sao vẫn dùng được.`,
  'turn-branch-version-not-verified': (subject) =>
    `Agent SDK ${subject ?? ''} chưa được kiểm chứng với Claude Code thật (chạy test/real-claude/turn-branch.real.js rồi thêm vào verified-turn-branch-versions.json). Rẽ nhánh vẫn chạy.`,
};

export function describeCompatibilityIssue(issue: Pick<CompatibilityIssue, 'check' | 'subject'>, verifiedUpTo = ''): string {
  return MESSAGES[issue.check](issue.subject, verifiedUpTo);
}
