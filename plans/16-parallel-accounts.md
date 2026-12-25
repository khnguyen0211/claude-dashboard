# Plan 16 — Mỗi terminal một account, terminal sạch sau khi switch, cache guard biết account

> 25/12/2026 · Claude Code **2.1.358** · Windows Terminal 1.25 · Windows 11. Quyết định 87–89 (`docs/decisions.md`).
> Chủ dự án duyệt hướng làm và cho phép kiểm bằng Claude Code thật (terminal thật, vài lượt Haiku).

## 0. Phạm vi
| # | Phần | Vì sao |
|---|---|---|
| A | Mở project: popup chọn account; account khác account chính chạy **song song** trong terminal riêng | Hai project dùng chung một account thì hạn mức tụt nhanh; switch thì đóng hết, phải làm tuần tự |
| B | Switch đóng Claude Code xong, terminal còn lại phải dùng được ngay | Terminal kẹt chế độ của Claude: Ctrl+C in ra `^[[99;5u`, gõ không thấy chữ |
| C | Cache guard chặn khi conversation sang **account khác** | Cache tách theo tổ chức (account): sang account khác là gửi lại 100%, guard không biết |

**Ngoài phạm vi**: VS Code; tự chọn account theo hạn mức; hai account cùng ghi một conversation;
hộp thoại switch hiện số token mỗi session (2b của plan 07).

**Chủ dự án chốt**: switch account chính vẫn đóng **mọi** Claude Code, kể cả terminal của account khác (danh sách ghi rõ account);
không cần vòng mockup; mặc định luôn là account chính.

## 1. Claude Code (luật 11)
| Phụ thuộc | Tầng | Nguồn / kiểm |
|---|---|---|
| `CLAUDE_CONFIG_DIR` cho mỗi account một thư mục, chạy cùng lúc | A | authentication § Log in with multiple accounts |
| Khi đặt biến đó, `~/.claude/CLAUDE.md` không nạp; dùng `@~/.claude/CLAUDE.md` trong `CLAUDE.md` của thư mục đó; `rules` là link | A | memory § Troubleshoot, changelog |
| Trong thư mục config có settings, projects, skills, plugins… | A | claude-directory |
| `claude agents --json` chỉ thấy session của config đang trỏ | A | agent-view § Where state is stored |
| Cache tách theo tổ chức | A | prompt-caching § Cache scope |
| Status line `prompt_cache`: vắng mặt tới phản hồi đầu tiên của tiến trình | A | statusline § Available data |
| Dùng chung `projects/` qua junction | **B** | Không có tài liệu. Kiểm sandbox 25/12: hai config thấy và ghi tiếp cùng conversation |
| Khoá trust / MCP trong file trạng thái, tổ chức của account đang đăng nhập | **B** | Như switch hiện nay; thiếu thì xuống cấp êm |

| Claude Code làm gì | Dashboard làm gì |
|---|---|
| Mỗi account một config, chọn bằng biến môi trường lúc mở | Đúng như vậy, thư mục = kho sẵn có của account |
| Token nằm trong config của account | Token nằm yên trong kho: **không chuyển, không copy** |
| Tự trả terminal về bình thường khi thoát êm | Switch đóng cứng, nên dashboard trả hộ **trước** khi đóng |

## 2. Lỗi terminal (B): đo được
Claude thật, đóng bằng `taskkill /F`, ở Windows Terminal và PowerShell (kết quả giống nhau):

| | Trước khi mở Claude | Sau khi bị đóng |
|---|---|---|
| Bàn phím mở rộng (kitty) | 0 | **5** |
| Bracketed paste | tắt | **bật** |
| Chế độ nhập console | `0x1F7` | **`0x208`** (mất echo, mất xử lý Ctrl+C) |

Sửa **trước** khi đóng: shell chỉ chạy tiếp khi Claude đã chết, nên nó luôn nhận console sạch (sửa sau thì PSReadLine đã kịp nhớ chế độ hỏng).
Chỉ đụng console đang ở chế độ raw. Lỗi ở bước này không bao giờ cản switch.

## 3. Kiến trúc
| Tầng | File | Nội dung |
|---|---|---|
| domain | `src/domain/account/account-policy.ts` | Hành động `openProject`: `active`, `ready` |
| application | `src/application/projects/launch-account.ts` | Account nào mở, ở config nào, chuẩn bị kho (giữ khoá máy) |
| | `src/application/projects/launch-project.ts` | Nhận `accountId`; vắng mặt = account chính |
| | `src/application/accounts/running-accounts.ts` | Số session mỗi account; từ chối đăng xuất / xoá account đang dùng |
| | `src/application/ports/account-workspaces.ts` | Port "kho dùng được như `~/.claude`" |
| infrastructure (ACL) | `src/infrastructure/claude-code/account-workspace/` | Link, `CLAUDE.md`, settings, trust / MCP; danh sách là dữ liệu `shared-config-entries.json` |
| | `src/infrastructure/claude-code/claude-session-opener.ts` | Đặt / xoá biến **trong câu lệnh** (Windows Terminal không nhận env của bên gọi) |
| | `claude-agents-reader.ts`, `claude-session-inventory.ts`, `claude-session-manager.ts` | Hỏi cả config của account khác; session có `account` |
| infrastructure/os | `restore-console-modes.ts` | Phần B |
| interfaces | `account-routes.ts`, `project-routes.ts` | `accountId` khi mở; `GET /api/accounts/running` |
| web | `web/projects/components/launch-dialog.ts`, `web/projects/launch-view.ts` | Popup + luật hiển thị thuần |
| add-on | `scripts/cache-guard/` | Nhớ account của phản hồi cuối, so với account đang đăng nhập |
| | `src/infrastructure/cache-guard/cache-guard-files.ts` | Bản sao / nhánh mang theo trạng thái cache của bản gốc |

DB: không đổi (`launches.account_id` có sẵn).

### 3.1 Chuẩn bị kho (mỗi lần mở, chạy lại không đổi gì)
| Thứ | Cách |
|---|---|
| Thư mục trong danh sách | Junction tới `~/.claude/<tên>`. Đã có thư mục thật: gộp transcript / checkpoint vào `~/.claude` rồi đổi tên `<tên>.before-sharing`, **không xoá** |
| `CLAUDE.md` | Một dòng import; file khác có sẵn thì đổi tên giữ lại |
| `settings.json`, `keybindings.json` | Chép một chiều từ `~/.claude`; bản riêng có sẵn được giữ lại |
| Trust, MCP | Chép một chiều vào file trạng thái của kho, khoá khác giữ nguyên |
| Token, hồ sơ, session đang chạy | Không đụng |

Kho kiểu cũ chưa gộp → từ chối `LEGACY_DATA_NOT_MERGED` (gộp chỉ an toàn trong switch).

### 3.2 Cache guard (C)
Snapshot thêm `account` = mã băm của tổ chức đang đăng nhập ở config của session. Có phản hồi mới (`expires_at` tăng) → ghi account hiện tại;
không thì giữ account cũ. Account hiện tại khác account của snapshot → coi là **nguội dù chưa hết hạn** → chặn nếu ≥ 100K token.
Không đọc được account → như trước. Thay cho "mốc switch" ở plan 07 §7 (2c): mốc thời gian không đúng khi hai account chạy song song,
và so account thì đúng cả khi `/login` tay. Trạng thái nằm cạnh script đã cài nên mọi account dùng chung.

## 4. Ma trận hành vi ↔ test
| # | Hành vi | Tầng | File test |
|---|---|---|---|
| 1 | `openProject`: active, ready được; draft, disconnected, mismatch bị từ chối | unit | `test/unit/domain/account-model.test.ts` |
| 2 | Không gửi account = account chính, kho không bị đụng | unit | `test/unit/application/launch-account.test.ts` |
| 3 | Account khác: chuẩn bị kho dưới khoá máy, mở đúng config, ghi `launches` đúng account | unit | như trên |
| 4 | Account mất kết nối, không tồn tại, kho chưa gộp, đang switch → từ chối, không mở gì | unit | như trên |
| 5 | Tiếp tục / bản sao / nhánh bằng account khác | unit | như trên |
| 6 | Kho: link, `CLAUDE.md`, settings, trust, MCP; chạy lại không đổi; không mất file; token nguyên từng byte | unit | `test/unit/claude-code/account-workspace.test.ts` |
| 7 | Câu lệnh đặt biến cho account khác, xoá biến cho account chính; đường dẫn có dấu `'` | unit | `test/unit/claude-code/project-launch-adapters.test.ts` |
| 8 | Session của account khác có tên, conversation, account | unit | `test/unit/claude-code/claude-session-inventory.test.js` |
| 9 | Đăng xuất / xoá account đang có session → `ACCOUNT_IN_USE` | unit | `test/unit/application/running-accounts.test.ts` |
| 10 | API: `accountId`, `/api/accounts/running`, lỗi | characterization | `test/characterization/parallel-accounts.test.js` |
| 11 | Popup: thứ tự, chọn sẵn, số %, câu nhắc cache, khi nào bỏ qua | unit | `test/unit/web/launch-view.test.ts` |
| 12 | Popup 4 khổ × sáng / tối, Enter mở, Esc không mở gì | UI | `test/ui/launch-account.ui.js` |
| 12b | Máy không có account chính: mở bằng nó bị từ chối, account khác vẫn mở được | UI | `test/ui/projects-actions.ui.js` |
| 13 | Danh sách switch ghi account của terminal | unit | `test/unit/web/account-row-view.test.ts` |
| 14 | Console raw được trả về; console bình thường không bị đụng; lỗi không cản việc đóng | unit (OS thật) | `test/unit/os/restore-console-modes.test.ts` |
| 15 | Claude thật bị switch đóng → bàn phím, paste, console như trước khi mở | Claude thật | `test/real-claude/terminal-after-switch.real.js` |
| 16 | Guard: khác account → chặn dù còn hạn; cùng account → qua; nhỏ → qua; không rõ account → như cũ; phản hồi mới → account mới | unit + entry | `test/unit/cache-guard/cache-guard-account.test.ts` |
| 16b | Bản sao Claude Code tạo khi chuyển account bị chặn như bản gốc; `/branch`, `/clear`, tiến trình khác không bị đoán | entry | như trên |
| 17 | Bản sao / nhánh mang trạng thái cache | unit | `test/unit/cache-guard/cache-guard-files.test.ts` |
| 18 | Hai account thật chạy cùng lúc, resume chéo, guard chặn | Claude thật | `test/real-claude/parallel-accounts.real.js` |

## 5. Các bước
1. B: khôi phục console (dòng 14, 15). 2. C: cache guard (16, 17). 3. A backend (1–10). 4. A giao diện (11–13).
5. Claude thật (18), docs, cài lại cache guard, tự review.

## 6. Kết quả kiểm (25/12/2026, Claude Code 2.1.358)
| Dòng | Kết quả |
|---|---|
| 15 | Đỏ trước khi sửa (kitty 5, paste bật, console `0x208`), xanh sau khi sửa, ở cả Windows Terminal và PowerShell |
| 16 | 5/6 test đỏ trên guard cũ |
| 18 | Hai account thật trả lời cùng lúc; terminal account thứ hai không hỏi gì, nạp `CLAUDE.md` và skills; danh sách session ghi đúng account; guard chặn trước khi gửi (0 lượt, $0) |
| Bấm tay | Terminal thật: resume → hộp thoại của Claude Code → "Copy to … and continue" → prompt đầu bị guard đã cài chặn, thanh trạng thái `other account` |

**Khác dự kiến** (đã sửa plan / code):
1. Claude Code **tự hỏi** khi conversation thuộc account khác ("This session belongs to another account": Exit / Change login / Copy to … and continue; `-p` thì
   dừng, cần `--allow-account-switch`). Dashboard không tắt hộp thoại đó (quyết định 88), popup nói trước.
2. Bản sao đó có **id mới** nên guard nhớ theo id sẽ lọt → thêm hook `SessionStart` (`context_tokens`, `source: fork`) và nối bản sao với bản gốc
   qua `CLAUDE_PID` (có tài liệu). Claude Code báo `prompt_cache_likely_expired: false` dù đã đổi account: không dựa vào trường đó được.
3. `Windows Terminal` 1.25 có chuyển env của bên gọi, nhưng tài liệu của Microsoft không hứa; vẫn đặt biến trong câu lệnh.

**Chưa kiểm**: MCP cần OAuth trên account thứ hai; terminal trong VS Code sau switch; Windows Terminal bản cũ hơn.

## 7. Bổ sung 26/12/2026: "Open Claude" và "Resume a session" (quyết định 92)
Trước đây hai nút này mở Claude ở thư mục home khi ô "Thư mục làm việc" trống. Nay dùng cùng popup với mở project, hỏi thêm thư mục.

| # | Hành vi | Tầng | File test |
|---|---|---|---|
| 19 | Mở đúng thư mục, đúng account; project giữ tên và lịch sử; `choose` không ghi lịch sử | characterization | `test/characterization/accounts-actions.test.js` |
| 20 | Từ chối: không có thư mục, home, thư mục chứa home, ổ đĩa, thư mục mất, account mất kết nối, đang switch | characterization | như trên |
| 21 | Popup: chưa chọn thì không mở được; duyệt, bấm project, dán đường dẫn; nhớ thư mục cuối; thư mục cũ mất thì chọn lại | UI 4 khổ × sáng / tối | `test/ui/open-folder.ui.js` |
| 22 | Trang chủ dùng cùng popup | UI 4 khổ | `test/ui/home.ui.js` |
| 23 | Thứ tự gợi ý thư mục, tiêu đề popup | unit | `test/unit/web/launch-view.test.ts` |
| 24 | Mọi lệnh mở terminal đều có cờ bỏ qua xác nhận; `choose` = `--resume` không id | unit | `test/unit/claude-code/claude-launch-flags.test.js` |
