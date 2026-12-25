# Handoff — Account chạy song song, mở Claude an toàn, terminal / cache guard sau switch · 26/12/2026

> Dành cho agent tiếp theo hoặc người bảo trì. Đọc file này, rồi `AGENTS.md`, `plans/16-parallel-accounts.md`, `docs/decisions.md` #87–92.
> Claude Code 2.1.358 · Windows Terminal 1.25 · Handoff trước: `handoffs/2026-11-11_1946-turn-branch.md` (các đợt giao diện 25/12 nằm ở plan 11–15).

## 1. Đang ở đâu
- Mọi việc chủ dự án yêu cầu trong phiên **đã xong, đã commit trên `develop`**. Chủ dự án nói phần enhance / sửa lỗi kết thúc ở đây.
- Đã push tới `095b671`. Các commit sau đó **chưa push** (chỉ chủ dự án push, quyết định 78).
- Cache guard bản mới đã cài vào `~/.claude` của chủ máy (thêm hook `SessionStart`). Dashboard cần `restart.bat` để nhận bản mới.

| Việc | Commit | Quyết định |
|---|---|---|
| Trả terminal về bình thường trước khi switch đóng Claude | `614caa2` | 89 |
| Cache guard biết account đã đổi, theo cả bản sao Claude Code tạo | `8e76ac0`, `8593376` | 90 |
| Mỗi terminal chọn được account, nhiều account song song | `095b671` | 87, 88 |
| Console, script, CLI, cache guard, chú thích code: chỉ tiếng Anh | `4c3dfcc` | 91 |
| "Open Claude" / "Resume a session" hỏi thư mục + account | `3bd698d` | 92 |
| Hải đăng và mặt trăng không bị mép khung cắt | `a747d53` | — |

## 2. Cách hoạt động (đi theo một lần mở)
```
Nút bất kỳ (+ Mới, Tiếp tục, Bản sao, Rẽ nhánh, Ctrl K, Open Claude, Resume a session)
 └─ <launch-dialog>  pick() = chỉ account · pickFolder() = thư mục + account      luật thuần: web/projects/launch-view.ts
     ├─ từ project     POST /api/projects/:id/launch { …, accountId }   → LaunchProject
     └─ không project  POST /api/folders/open { path, mode, accountId } → OpenFolder (từ chối home, thư mục chứa home, cả ổ đĩa)
LaunchAccounts.resolve (AccountPolicy openProject) → khoá switch → prepare (AccountWorkspaces) → TerminalLauncher.open
```
- Account của máy: `~/.claude`, như cũ. Account khác: `CLAUDE_CONFIG_DIR` = kho `~/.claude-<id>`, token nằm yên.
- `prepare` chạy mỗi lần mở, chạy lại không đổi gì. Danh sách dùng chung là dữ liệu:
  `src/infrastructure/claude-code/account-workspace/shared-config-entries.json`.

## 3. Quyết định đừng "sửa lại" (luật 10)
| Điều | Vì sao |
|---|---|
| Switch vẫn đóng **mọi** Claude, kể cả terminal của account song song | Chủ dự án chốt |
| Không tắt hộp thoại "This session belongs to another account" của Claude Code | Nó cảnh báo chia sẻ lịch sử sang account kia |
| Biến chọn config đặt **trong câu lệnh**, không chỉ trong env | Windows Terminal có thể bỏ env của bên gọi → chạy nhầm account mà không báo |
| Khôi phục console **trước** khi đóng Claude | Sau khi đóng thì shell đã kịp nhớ chế độ hỏng |
| Guard so account, không so mốc thời gian switch | Mốc sai khi hai account chạy song song |
| Trạng thái guard nằm cạnh script trong `~/.claude/hooks/cache-guard/state` | Terminal của mọi account phải dùng chung |
| Không có thư mục mặc định ở bất kỳ đâu | Claude chạy với quyền bỏ qua mọi xác nhận |

## 4. Đã kiểm gì, chưa kiểm gì
| Đã kiểm trên bản cuối | Kết quả |
|---|---|
| Unit + characterization | 554 xanh |
| Giao diện, 15 file, trình duyệt thật | 124 xanh |
| Claude thật: đóng session, terminal sau switch | 3 xanh |

| Kiểm trước đó, **chưa chạy lại** sau thay đổi cuối | |
|---|---|
| `test/real-claude/parallel-accounts.real.js` | Xanh ngày 25/12; sau đó chữ của guard đổi sang tiếng Anh (đã sửa test theo) |
| `test/real-claude/conversations.real.js` | Xanh ngày 25/12 |

| **Chưa kiểm** | Ghi chú |
|---|---|
| `turn-branch.real.js`, `transcript-contract.real.js`, `permission-mode.real.js` | Không chạy trong phiên này. Rẽ nhánh giờ đi qua popup chọn account |
| Bấm nút trên dashboard thật → terminal thật của account phụ | Mới kiểm riêng từng nửa |
| Switch thật giữa hai account thật | Phần chuyển token chỉ kiểm trên sandbox |
| MCP cần OAuth ở account phụ | Có thể phải đăng nhập lại một lần mỗi account |
| Terminal trong VS Code sau switch | Cơ chế như nhau, chưa thử |

## 5. Bẫy gặp trong phiên này
| Bẫy | Cách tránh |
|---|---|
| Claude Code tạo bản sao **id mới** khi đổi account, guard nhớ theo id bị lọt | Nối bằng `CLAUDE_PID` trong hook `SessionStart` |
| `prompt_cache_likely_expired` vẫn `false` khi đã đổi account | Không dựa vào trường này |
| "Logged in" không có nghĩa là dùng được: gói hết hạn, đăng nhập quá hạn | Popup vẫn hiện account đó, Claude báo lỗi khi mở |
| Git Bash đổi `/usage` thành đường dẫn Windows → gửi thành prompt thật | Gọi `claude -p "/usage"` qua Node hoặc PowerShell |
| Đóng Claude ngay lúc khởi động nhiều lần → nó tự tắt giao diện fullscreen của config đó | Test chờ giao diện lên rồi mới đóng |
| Chạy nhiều bộ test cùng lúc làm PowerShell khởi động > 10 giây | Giới hạn khôi phục console đã nới lên 30 giây |
| Test Node import file có kiểu DOM → `tsc` gốc đỏ | Tách phần thuần ra file riêng (`scene-values.ts`, `uniforms.ts`) |
| Đổi camera của cảnh mà quên số trong `first-picture.ts` | Ảnh cũ hiện trước rồi nhảy khung |

## 6. Việc còn lại (không gấp, chủ dự án chọn)
| # | Việc | Ai |
|---|---|---|
| 1 | Push các commit sau `095b671`, chạy `restart.bat` | Chủ dự án |
| 2 | Dùng thử: mở hai project bằng hai account, rồi switch, bấm Ctrl+C ở terminal còn lại | Chủ dự án |
| 3 | Chạy các test Claude thật ở mục "chưa kiểm" (tốn vài cent) | Agent, khi được yêu cầu |
| 4 | Ẩn hoặc đánh dấu account hết gói / quá hạn trong popup | Chủ dự án quyết |
| 5 | Cache guard: nhắc khi hạn mức phiên ≥ 85%, hiện số token ở hộp thoại switch (`plans/07-cache-guard.md` §7) | Chủ dự án duyệt |
| 6 | Nới hook để agent push / bật server khi được yêu cầu (đổi quyết định 78, luật 8) | Chủ dự án quyết |
| 7 | Việc cũ: Harness, terminal trong trang (plan 06), sổ tay | `docs/project-roadmap.md` |
