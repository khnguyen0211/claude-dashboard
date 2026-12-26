// Vietnamese wording of every DomainError code (English: error-messages-en.ts).
// `cause` is the already formatted message of the error's cause, for codes that explain another failure.
import type { ErrorCode, ErrorParams } from '../domain/shared/error-codes.ts';
import { describeCompatibilityIssue } from './compatibility-messages-vi.ts';

/** Account actions and states in words (ACTION_NOT_ALLOWED). */
const ACTION_LABELS: Readonly<Record<string, string>> = {
  login: 'đăng nhập',
  commit: 'lưu',
  discard: 'huỷ nháp',
  switch: 'chuyển sang account này',
  startUsageWindow: 'bắt đầu phiên',
  readLimits: 'đọc hạn mức',
  readTokenUsage: 'đọc token usage',
  openProject: 'mở Claude bằng',
  logout: 'đăng xuất',
  remove: 'xoá',
};
const STATE_LABELS: Readonly<Record<string, string>> = {
  draft: 'còn là nháp',
  active: 'đang dùng',
  ready: 'đang sẵn sàng',
  disconnected: 'đã mất kết nối',
  mismatch: 'đang giữ token của account khác',
};

/** Conversation actions and states in words (CONVERSATION_ACTION_NOT_ALLOWED). */
const CONVERSATION_ACTION_LABELS: Readonly<Record<string, string>> = {
  resume: 'tiếp tục',
  fork: 'mở bản sao',
  star: 'đánh dấu',
  hide: 'ẩn',
};
const CONVERSATION_STATE_LABELS: Readonly<Record<string, string>> = {
  'no-reply': 'chưa có trả lời',
  running: 'đang chạy ở terminal khác',
  'running-background': 'đang chạy nền',
};

/** One message per code; the English table has the same type, so a code cannot miss either language. */
export type MessageTable = { [C in ErrorCode]: (params: ErrorParams[C], cause: string | null) => string };

const SWITCH_CHECKS: Record<ErrorParams['SWITCH_RESULT_MISMATCH']['check'], (email: string) => string> = {
  'live-not-target': () => '~/.claude không ở trạng thái đăng nhập account đích sau khi ghi',
  'target-token-still-in-vault': () => 'token của account đích vẫn còn trong kho',
  'current-token-not-parked': (email) => `token của ${email} không có trong kho của nó`,
};

export const ERROR_MESSAGES_VI: MessageTable = {
  INVALID_REQUEST: () => 'Yêu cầu không hợp lệ',
  INVALID_JSON: () => 'Nội dung yêu cầu không phải JSON hợp lệ',
  BODY_TOO_LARGE: () => 'Nội dung yêu cầu quá lớn',
  ENDPOINT_NOT_FOUND: () => 'Không có API này',
  UNAUTHORIZED: () => 'Phiên đã hết hạn, mở khoá lại bằng Windows Hello',

  APP_DATA_FILE_INVALID: ({ file }) =>
    `File dữ liệu của dashboard bị hỏng (không phải JSON hợp lệ): ${file}. Sửa hoặc khôi phục file đó rồi thử lại.`,
  APP_DB_UNAVAILABLE: ({ file, problem }) =>
    problem === 'newer-schema'
      ? `Cơ sở dữ liệu ${file} do phiên bản dashboard mới hơn tạo. Cập nhật code dashboard (git pull) rồi chạy lại.`
      : problem === 'no-backup'
        ? `Cơ sở dữ liệu ${file} cần nâng cấp nhưng không tạo được bản sao lưu trước đó (hết ổ đĩa, hoặc có chương trình đang giữ thư mục?). Chưa có gì thay đổi; xử lý xong rồi chạy lại.`
        : `Không mở được cơ sở dữ liệu của dashboard (${file}). Không có gì bị ghi đè; xem log server, khôi phục file rồi chạy lại.`,
  APP_DB_IMPORT_FAILED: ({ file }) =>
    `Chuyển ${file} vào cơ sở dữ liệu không khớp khi kiểm tra lại nên đã huỷ, file vẫn giữ nguyên. Xem log server.`,
  SETTING_INVALID: ({ key }) => `Giá trị cài đặt "${key}" không hợp lệ.`,
  PORT_IN_USE: ({ port }) =>
    `Port ${port} đang được dùng (dashboard đã chạy ở cửa sổ khác, hoặc một chương trình khác). Mở http://localhost:${port}, hoặc tắt chương trình đó (restart.bat), hoặc chạy ở port khác: $env:PORT=5000; npm start`,

  ACCOUNT_NOT_FOUND: () => 'Account không tồn tại',
  ACCOUNT_ALREADY_SAVED: () => 'Account đã được lưu',
  NOT_A_DRAFT: () => 'Chỉ hủy được account nháp',
  DRAFT_NOT_CONNECTED: () => 'Chưa kết nối Claude — hãy đăng nhập trước khi lưu.',
  DUPLICATE_ACCOUNT: ({ email }) => `Account ${email} đã có trong dashboard.`,
  ACTIVE_ACCOUNT_CANNOT_BE_REMOVED: () => 'Không thể xóa account đang dùng. Chuyển sang account khác trước.',
  LEGACY_DATA_NOT_MERGED: ({ vaultDir }) =>
    `Kho ${vaultDir} còn dữ liệu cũ (conversation, lịch sử) chưa gộp vào ~/.claude. Chuyển account một lần (switch) để gộp, rồi xoá kho.`,
  ACCOUNT_NOT_CONNECTED: () => 'Account chưa kết nối Claude.',
  ACCOUNT_IN_USE: ({ count }) => `Đang có ${count} session Claude Code chạy bằng account này. Đóng chúng trước.`,
  SESSIONS_UNKNOWN: () =>
    'Claude Code không cho biết session nào đang chạy bằng account này, nên chưa thay đổi gì. Đóng các terminal của nó, hoặc thử lại.',
  ACTIVE_SESSIONS_RUNNING: ({ count }) =>
    `Đang có ${count} session Claude Code chạy bằng account này. Đăng xuất xong chúng sẽ không dùng được nữa.`,
  VAULT_IN_USE: ({ dir }) => `Có chương trình đang dùng ${dir}, nên chưa xoá gì. Đóng nó rồi thử lại.`,
  ACCOUNT_WORKSPACE_NOT_READY: ({ dir }) =>
    `Không chuẩn bị được ${dir} cho account này: có chương trình đang dùng file trong đó. Đóng nó rồi thử lại.`,
  ACCOUNT_QUERY_AMBIGUOUS: ({ query, known }) => `"${query}" khớp nhiều account: ${known}`,
  ACCOUNT_QUERY_NO_MATCH: ({ query, known }) => `Không có account "${query}". Có: ${known}`,
  ACTION_NOT_ALLOWED: ({ action, state }) => `Không thể ${ACTION_LABELS[action] ?? action} khi account ${STATE_LABELS[state] ?? state}.`,

  USAGE_ONLY_FOR_ACTIVE: () => 'Token usage đọc từ ~/.claude, chỉ có ở account đang dùng.',
  WORK_DIR_NOT_FOUND: ({ dir }) => `Thư mục không tồn tại: ${dir}`,
  ACTIVATION_RUNNING: () => 'Account này đang được activate, chờ chút.',
  ACTIVE_ACCOUNT_LOGIN: () => 'Account đang dùng đã đăng nhập trong ~/.claude, không đăng nhập lại ở đây.',
  INVALID_EMAIL: () => 'Email không hợp lệ',
  INVALID_LOGIN_CODE: () => 'Code không hợp lệ',
  LOGIN_NOT_PENDING: () => 'Không có phiên đăng nhập đang chờ',
  LOGIN_TIMEOUT: ({ minutes }) => `Hết thời gian chờ (${minutes} phút)`,
  LOGIN_WRONG_ACCOUNT: ({ got, expected }) =>
    `Bạn vừa đăng nhập ${got || 'một account khác'}, không phải ${expected}. Đã huỷ, kho token giữ nguyên như trước. Hãy chọn đúng account.`,

  CONFIRMED_SESSIONS_MISSING: () => 'Thiếu danh sách session đã xác nhận (xem trước khi switch).',
  SWITCH_IN_PROGRESS: () => 'Đang chuyển account, thử lại sau vài giây.',
  SWITCH_ALREADY_RUNNING: ({ pid }) => `Đang có một lần chuyển account khác (pid ${pid}). Chờ nó xong rồi thử lại.`,
  SESSIONS_CHANGED: () => 'Có session Claude Code mới mở sau khi bạn xem danh sách. Xem lại danh sách rồi xác nhận lần nữa.',
  SESSIONS_NOT_STOPPED: () => 'Không đóng được hết session Claude Code đang chạy. Thoát chúng bằng tay rồi thử lại.',
  TARGET_NOT_LOGGED_IN: ({ email, vaultDir }) =>
    `Account ${email} chưa đăng nhập (không có token trong ${vaultDir}). Kết nối lại trên dashboard.`,
  TARGET_PROFILE_MISSING: ({ stateFile }) => `Thiếu hồ sơ Claude trong ${stateFile}. Kết nối lại account này trên dashboard.`,
  VAULT_HOLDS_OTHER_ACCOUNT: ({ vaultDir, email }) =>
    `Kho ${vaultDir} đang giữ token của một account khác, không phải ${email}. Kết nối lại đúng account trên dashboard.`,
  LIVE_STATE_INVALID: ({ file }) => `${file} không phải JSON hợp lệ, dừng để tránh mất dữ liệu.`,
  UNKNOWN_LIVE_ACCOUNT: ({ who }) =>
    `~/.claude đang đăng nhập ${who || 'một account không rõ'}, account này chưa có trong dashboard. Thêm account đó vào dashboard (hoặc /logout) trước khi switch.`,
  SWITCH_RESULT_MISMATCH: ({ check, email }) => SWITCH_CHECKS[check](email),
  SWITCH_FAILED_RESTORED: (_, cause) => `Switch thất bại, đã khôi phục nguyên trạng: ${cause ?? 'lỗi không rõ'}`,
  SWITCH_FAILED_NOT_RESTORED: ({ backupFile, restoreError }, cause) =>
    `Switch thất bại (${cause ?? 'lỗi không rõ'}) và KHÔNG khôi phục được hết (${restoreError}). Bản ~/.claude.json trước switch: ${backupFile}`,
  SWITCH_BLOCKED_INCOMPATIBLE: ({ check, subject }) =>
    `Switch đang bị khoá để tránh mất token: ${describeCompatibilityIssue({ check, subject: subject || null })}`,
  STATE_FILE_UNREADABLE: ({ file }) => `${file} không đọc được, dừng gộp để tránh mất dữ liệu.`,

  CLAUDE_NOT_FOUND: () => 'Không tìm thấy lệnh claude trên PATH. Cài Claude Code (hoặc mở lại terminal sau khi cài) rồi thử lại.',
  CLAUDE_TIMEOUT: ({ seconds }) => `Claude không phản hồi sau ${seconds} giây`,
  CLAUDE_FAILED: ({ detail }) => detail || 'Claude không trả kết quả',

  PROJECT_PATH_NOT_ABSOLUTE: () => 'Cần đường dẫn tuyệt đối tới thư mục dự án.',
  PROJECT_DIR_NOT_FOUND: ({ dir }) => `Thư mục không tồn tại: ${dir}`,
  PROJECT_DIR_IS_DRIVE_ROOT: () => 'Không dùng cả ổ đĩa: hãy chọn đúng thư mục làm việc.',
  PROJECT_DIR_IS_HOME: () => 'Không dùng thư mục home hay thư mục chứa nó: hãy chọn đúng thư mục làm việc.',
  PROJECT_NOT_FOUND: () => 'Project không tồn tại (có thể đã bị bỏ khỏi danh sách).',
  PROJECT_ALREADY_ADDED: ({ name }) => `Thư mục này đã có trong danh sách: "${name}".`,
  PROJECT_NAME_INVALID: () => 'Tên cần từ 1 đến 60 ký tự.',
  PROJECT_COLOR_INVALID: () => 'Màu không hợp lệ.',
  PROJECT_ENTRY_NOT_FOUND: ({ path }) => `Không có trong project (hoặc không được xem): ${path}`,
  FOLDER_PICKER_OPEN: () => 'Hộp thoại chọn thư mục đang mở trên máy tính.',
  FOLDER_PICKER_FAILED: () => 'Không mở được hộp thoại chọn thư mục: dán đường dẫn vào ô Thư mục.',
  NO_ACTIVE_ACCOUNT: () => 'Chưa có account nào đang dùng cho cả máy (~/.claude đã đăng xuất). Chọn account ở trang Accounts trước.',
  SESSION_ID_INVALID: () => 'Mã conversation không hợp lệ.',
  CONVERSATION_NOT_FOUND: () => 'Không còn conversation này trong project (Claude Code có thể đã xoá nó).',
  CONVERSATION_ACTION_NOT_ALLOWED: ({ action, state }) =>
    `Không thể ${CONVERSATION_ACTION_LABELS[action] ?? action} khi conversation ${CONVERSATION_STATE_LABELS[state] ?? state}.`,
  TRANSCRIPT_UNREADABLE: () => 'Claude Code đổi định dạng nên chưa đọc được các lượt. Vẫn Tiếp tục / mở Bản sao được.',
  CONVERSATION_RUNNING: () => 'Conversation này đang mở ở một terminal khác.',
  CONVERSATION_RUNNING_BACKGROUND: () => 'Conversation này đang chạy nền: chỉ mở được bản sao.',
  TURN_BRANCH_UNAVAILABLE: () => 'Chưa rẽ nhánh được với bản Claude Code / SDK này. Bản sao và Tiếp tục vẫn dùng bình thường.',
  TURN_BRANCH_POINT_NOT_FOUND: () => 'Conversation vừa thay đổi. Đã tải lại các lượt, hãy chọn lại.',
  TURN_BRANCH_FAILED: () => 'Không tạo được nhánh. Bản gốc không bị đổi.',
  TURN_BRANCH_OPEN_FAILED: () => 'Đã tạo nhánh nhưng chưa mở được terminal. Nhánh có trong danh sách, bấm Tiếp tục để mở.',

  PASSKEY_NEEDS_SESSION: () => 'Đã có passkey. Hãy xác thực trước khi thêm thiết bị mới.',
  SETUP_CODE_INVALID: () => 'Mã setup không đúng (xem console của server).',
  PASSKEY_REGISTRATION_FAILED: () => 'Đăng ký passkey thất bại',
  PASSKEY_NOT_REGISTERED: () => 'Chưa đăng ký passkey',
  STEP_UP_REQUIRED: () => 'Cần xác thực passkey cho thao tác này',
  PASSKEY_UNKNOWN: () => 'Passkey không được nhận diện',
  PASSKEY_ASSERTION_INVALID: () => 'Xác thực passkey không hợp lệ hoặc đã hết hạn cho thao tác này — thử lại.',
};
