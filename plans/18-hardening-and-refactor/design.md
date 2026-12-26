# Plan 18: Sửa triệt để và refactor — Thiết kế

## 1. Dựa vào Claude Code (luật 11)
| Phụ thuộc | Tầng | Dùng để |
|---|---|---|
| `claude agents --json` | A | Session nào đang chạy: tin danh sách này trước |
| Cài bằng WinGet (`Anthropic.ClaudeCode`), npm, native | A | Nhận diện tiến trình, bổ sung cho danh sách trên |
| `CLAUDE_CONFIG_DIR`, `--resume`, `--fork-session`, `--session-id` | A | Không đổi |
| Đường dẫn tiến trình sau khi bản native tự cập nhật | B | Chưa có tài liệu: kiểm bằng Claude thật; dù sao pid do Claude Code báo vẫn được tính |
| Cầu nối Chrome tự mở lại sau khi bị đóng | B | Không tính là "session mới" khi quét lại, nếu không switch lặp mãi |

| Claude Code làm gì | Dashboard làm gì |
|---|---|
| Tự báo session đang chạy | Mọi pid được báo đều nằm trong danh sách đóng, bất kể đường dẫn |
| Tự giữ `autoMemoryDirectory` trong từng dự án | Ngừng quản lý, không sửa lại |

## 2. Thay đổi theo tầng
| Tầng | Thay đổi |
|---|---|
| domain | Mã lỗi mới: `SESSIONS_UNKNOWN`, `ACTIVE_SESSIONS_RUNNING`, `VAULT_IN_USE`. Bỏ `memory-*` khỏi step-up |
| application | `ClaudeSessionManager.list()` trả `ClaudeSessionList { sessions, unread }`; session có `recognised`; `terminal-opening.ts` dùng chung cho project và thư mục; `RemoveAccount` giữ khoá máy |
| infrastructure | Nhận diện tiến trình, khoá có giờ khởi động máy, `fsync`, một bộ đọc dòng, một cách giải mã UTF-8, vai trò file của Claude Code trong project là dữ liệu của ACL |
| interfaces | `confirmed` khi đăng xuất; gỡ `/api/memory-shares/*` |
| web | `web/launching/` (mở terminal + popup "đang chạy"), một app cho trang project, đổi tên thư mục |
| DB | Một migration cuối cùng: xoá `memory_shares`; sao lưu `app.db` trước khi nâng cấp |

### 2.1 "Không biết" khác "không có"
`complete: false` nghĩa là có config không trả lời được (`claude agents` lỗi, quá giờ, không phải JSON). Nơi chỉ hiển thị bỏ qua cờ này. Nơi làm việc nguy hiểm
(đăng xuất, xoá) phải từ chối. Switch thì không cần: nó đóng theo danh sách tiến trình của Windows, không theo `agents`.

### 2.2 Tiến trình không nhận ra
`claude.exe` không thuộc đường dẫn đã biết, không được Claude Code báo, không phải Claude Desktop → `recognised: false`. Popup switch tách nhóm "Không nhận ra", mỗi dòng có ô
**Đóng cùng**, mặc định không chọn. Chủ máy chọn dòng nào thì dòng đó mới bị đóng. Server nhận `confirmedPids` (đóng) và `keptPids` (đã thấy, giữ lại); tiến trình lạ chưa có
trong cả hai → `SESSIONS_CHANGED`. CLI in danh sách, hỏi từng mục; `--yes` không trả lời thay: gặp mục lạ thì giữ nguyên và in rõ.

### 2.3 Khoá máy
Bản ghi khoá thêm `bootAt` (giờ Windows khởi động). Lệch quá 5 phút → chủ khoá đã chết dù PID có tiến trình khác dùng. Cùng lần khởi động mà khoá cũ hơn 2 phút → hỏi Windows tiến trình mang PID
đó bắt đầu lúc nào: sau khoá → PID bị cấp lại, khoá chết; trước khoá (máy ngủ giữa lúc switch) hoặc không rõ → vẫn giữ. File khoá hiện ra đã đầy đủ nội dung (ghi ra file tạm rồi `link`), nên
không còn lúc "rỗng"; file hỏng cũ hơn 10 s → gỡ. Gỡ khoá chết bằng đổi tên: hai bên cùng thấy chết thì chỉ một bên gỡ được.

### 2.4 Xoá account
Giữ khoá → đọc lại trạng thái → đổi tên kho sang `<kho>.removing` (Windows từ chối nếu có file đang mở → `VAULT_IN_USE`, chưa mất gì) → xoá khỏi DB → xoá thư mục → event.
Tắt giữa chừng: lúc khởi động, kho `.removing` mà account còn trong DB → trả tên cũ; không còn → xoá nốt.

### 2.5 Mở terminal
`openTerminal()` là chuỗi duy nhất: kiểm khoá → chuẩn bị kho → **kiểm lại khoá và chủ của `~/.claude`** → mở → ghi `launches` → event. Bước tốn thời gian (đọc conversation, rẽ nhánh) nằm trước nó.

## 3. Ma trận hành vi ↔ test
Năm cột giữa là năm câu hỏi bắt buộc của mọi hành vi (plan 19). "KAD:" = không áp dụng, kèm lý do.

| Mã | Lỗi | Không biết | Hai lần cùng lúc | Đứt giữa chừng | Hết phiên | Test |
|---|---|---|---|---|---|---|
| T1 | Quét lỗi → không switch | Đường dẫn lạ → nhóm "Không nhận ra", hỏi | Kiểm lại danh sách lúc bấm | Đóng popup → chưa đụng gì | Về trang chủ | `test/unit/claude-code/claude-session-inventory.test.js`, `test/ui/actions.ui.js` |
| T2 | Không đóng được → `SESSIONS_NOT_STOPPED`, token nguyên | Quét lại lỗi → dừng | Switch thứ hai → khoá chặn | Chưa có journal, không cần khôi phục | KAD: switch đã nhận thì chạy hết | `test/unit/application/switch-account.test.ts` |
| T3 | Bản ghi hỏng → đợi rồi gỡ | Bản ghi cũ không có giờ khởi động → dùng PID như trước | Đúng một bên thắng | Máy sập → lần mở sau khôi phục | KAD: không qua web | `test/unit/system/machine-lock.test.js` |
| T4 | `claude agents` lỗi, rác, quá giờ → `SESSIONS_UNKNOWN` | Như bên trái | Lần sau báo trạng thái mới | Token còn hoặc mất hẳn | 401 | `test/unit/application/running-accounts.test.ts`, `test/characterization/faults.test.js` |
| T5 | Khoá đang giữ → 423, không mất gì | Không rõ session → từ chối | Xoá trùng switch → khoá chặn | Như T6 | 401 | `test/characterization/route-kinds.test.js` |
| T6 | Kho bị giữ → `VAULT_IN_USE`, account còn nguyên | KAD: đổi tên thành công hoặc không | Lần hai → không tìm thấy | `.removing` được xử lý lúc khởi động | 401 | `test/unit/application/connect-and-remove-account.test.ts` |
| T7 | Khoá đang giữ → từ chối | Chủ `~/.claude` đổi → từ chối | Hai terminal như nay | Nhánh đã tạo vẫn nằm trong danh sách | 401 | `test/unit/application/launch-account.test.ts` |
| T8 | Ghi lỗi → file cũ còn nguyên | KAD: `fsync` lỗi là lỗi | Tên tạm riêng mỗi lần ghi | File cũ còn nguyên | KAD: không qua web | `test/unit/persistence/json-file-and-app-paths.test.ts` |
| T10 | Không xoá được → lần khởi động sau thử lại | Tiến trình còn sống → để yên | Hai lần khởi động cùng lúc: xoá là xoá | Chính là ca này: bản sao token bị bỏ lại được dọn | KAD: lúc khởi động | `test/unit/persistence/half-written-files.test.ts`, `test/e2e/hard-kill.e2e.js` |
| LOGOUT | Lệnh lỗi → báo lý do | Không đếm được → `SESSIONS_UNKNOWN` | Lần hai → account đã đăng xuất | Session mới sau khi hỏi → hỏi lại với số mới | 401 | `test/characterization/faults.test.js`, `test/ui/accounts.ui.js` |
| B1 | Tải account lỗi → nút bật lại | Chưa có số liệu → vẫn mở | Hai cú bấm → một popup, nút hai không kẹt | Đóng popup = huỷ | Về trang chủ | `test/ui/launch-account.ui.js` |
| B2 | Mất mạng → nói mất kết nối | Không hiện form đăng ký | Một lần hỏi | Mạng về → bấm lại được | KAD: đang khoá | `test/ui/home.ui.js` |
| B3 | Xoá bộ nhớ lỗi → vẫn rời trang | KAD: 401 là rõ ràng | Mỗi tab tự xoá | KAD: trình duyệt tự xoá khi đóng tab | Sạch ở mọi trang | `test/ui/session-end.ui.js` |
| B4 | Đọc thư mục lỗi → không xoá gì | Thư mục `projects` không có → không xoá gì | Dùng chung một lượt | Lần sau dọn tiếp | KAD: chạy nền | `test/unit/application/conversations.test.ts` |
| B5 | Dòng hỏng → bỏ qua | Dòng ghi dở → để lần sau | Dùng chung một lượt | KAD: chỉ đọc | KAD: chỉ đọc | `test/unit/claude-code/transcript-usage-reader.test.js` |
| B6 | Lệnh lỗi → như nay | Ký tự cắt ở mọi vị trí → ghép đúng | KAD: mỗi lần chạy một bộ giải mã | Quá giờ → như nay | KAD: phía server | `test/unit/claude-code/claude-cli-runner.test.ts` |
| B7 | Hỏi lỗi 1–2 lần → hỏi tiếp; 3 lần → báo | Server quên phiên đăng nhập → "bị ngắt" | Huỷ thắng câu trả lời đang về | Như bên trái | Về trang chủ | `test/unit/web/login-flows.test.js` |
| B8 | Tải lỗi → giữ chip cũ | Chưa từng tải được → chip mờ | KAD: chỉ đọc | KAD: chỉ đọc | Về trang chủ | `test/unit/web/projects-data.test.js` |
| B9 | Phản hồi rác → 400 | KAD: có mã rõ ràng | Challenge dùng một lần | Quá hạn → 400, làm lại được | KAD: route công khai | `test/unit/auth/passkey-service.test.ts` |
| B10 | KAD: chỉ thêm file dấu | KAD: có dấu hoặc không | Mở nhiều lần như nhau | Lần sau tạo lại | KAD: phía server | `test/characterization/parallel-accounts.test.js` |
| B11 | DB hỏng → như nay | Schema mới hơn → như nay | Hai tiến trình đều mở được | Giao dịch → schema cũ nguyên | KAD: lúc khởi động | `test/unit/persistence/sqlite-database.test.ts` |
| B13 | Dòng hỏng → bỏ qua | `logicalParentUuid` trỏ tới dòng không có → nối vào lá trước đó | KAD: chỉ đọc | KAD: chỉ đọc | KAD: chỉ đọc | `test/unit/claude-code/transcript-active-chain.test.ts` |
| B14 | KAD: chỉ phân loại | Tên lạ không thuộc session nào → vẫn hiện | KAD: chỉ đọc | KAD: chỉ đọc | KAD: chỉ đọc | `test/unit/claude-code/claude-session-inventory.test.js`, `test/real-claude/claude-session-switch.real.js` |
| B12 | KAD: chỉ là chữ | KAD: chỉ là chữ | KAD: chỉ là chữ | KAD: chỉ là chữ | KAD: chỉ là chữ | `test/unit/web/english-wording.test.ts` |
| C1 | Mở lỗi → nút bật lại, có lý do | Không rõ đang chạy → mở như nay | Bấm đúp → một terminal | Đóng popup → giữ nguyên | Về trang chủ | `test/ui/projects-actions.ui.js`, `test/ui/launch-account.ui.js` |
| C2 | Như C1 | Như C1 | Như C1 | Trả lời giữ account đã chọn | Về trang chủ | `test/ui/projects-actions.ui.js` |
| C3 | Một API lỗi → phần khác vẫn hiện | KAD: như nay | Mỗi API gọi 1 lần | Rời trang → bỏ kết quả | Sạch (B3) | `test/ui/request-budget.ui.js` |
| C4 | Quét lỗi → ẩn dấu "đang chạy" | Như bên trái | Dùng chung một lượt quét | KAD: chỉ đọc | 401 | `test/unit/claude-code/shared-session-list.test.ts` |
| C7 | KAD: chuyển chỗ | KAD: chuyển chỗ | KAD: chuyển chỗ | KAD: chuyển chỗ | KAD: chuyển chỗ | `test/unit/project/claude-code-boundary.test.ts` |
| MEM | Sao lưu lỗi → không nâng cấp | KAD: có bảng hoặc không | Như B11 | DB cũ nguyên | 404 | `test/unit/persistence/sqlite-database.test.ts`, `test/characterization/http-routing-and-projects.test.js` |

## 4. Mốc so sánh (chống đổi hành vi âm thầm)
| Mốc | Ở đâu | So cái gì |
|---|---|---|
| Hợp đồng API | `test/characterization/api-contract.test.js` | Mã trả về và hình dạng dữ liệu của mọi route ở mọi trạng thái account / project |
| Thứ tự tác động | `test/characterization/effect-order.test.js` | Chuỗi khoá → đóng → ghi → event của switch, mở, đăng xuất, xoá |
| Giao diện | ảnh `test-output/ui/`, `test/ui/compare-screenshots.mjs` | Từng điểm ảnh, 4 khổ |
| Số request | `test/ui/request-budget.ui.js` | Mỗi trang gọi gì khi tải và khi làm mới |

Mốc nằm trong file snapshot có commit. Đổi snapshot thì commit phải nói đổi theo mục nào của danh sách đóng (`requirements.md` §4).

## 5. Đường lui
- Mỗi commit một loại: **fix** (có test đỏ trước) hoặc **refactor** (mốc không đổi). Không trộn.
- Bước 0–3 không đụng schema: `git revert` là đủ. Migration ở bước 4 tự sao lưu `app.db` trước khi chạy.
