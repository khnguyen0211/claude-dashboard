# Nhiều account & cách switch

## Nguyên lý: một account cho cả máy

Claude Code **không có lệnh switch account**: chỉ có `/login`, `/logout`, `/status` cho config đang dùng. Máy này quản lý nhiều account theo kiểu **một account tại một thời điểm**:

- Mọi session (PowerShell, cmd, Git Bash, VS Code, dashboard) dùng **một** config: `~/.claude` + `~/.claude.json`. Không đặt `CLAUDE_CONFIG_DIR` ở đâu cả.
- Account **đang dùng** = account có token trong `~/.claude/.credentials.json`.
- Account khác cất token trong **kho** riêng `~/.claude-<id>`, chờ tới lượt.
- **Switch** = chuyển token: token đang dùng → kho của nó, token account đích → `~/.claude`. Áp dụng ngay cho cả máy, tới lần switch sau.

| | Ở đâu | Đổi khi switch? |
|---|---|---|
| Token | `~/.claude/.credentials.json` (đang dùng) · `~/.claude-<id>/.credentials.json` (kho) | Có, mỗi token chỉ nằm 1 chỗ |
| Hồ sơ account (`oauthAccount`) + cache theo account | `~/.claude.json` | Có, đi kèm token |
| Transcript, auto memory (`projects/`), history, checkpoint | `~/.claude/` | Không, dùng chung |
| Trust thư mục, MCP cấp user, settings dự án theo máy | `~/.claude.json` | Không, dùng chung |
| `settings.json`, `CLAUDE.md`, skills, hooks, plugins | `~/.claude/` | Không, chỉ có một bản |

> [!NOTE]
> Trước 06/10/2026 máy này dùng kiểu cũ: mỗi account một thư mục config đầy đủ, mỗi cửa sổ một account (`CLAUDE_CONFIG_DIR`), lịch sử/memory/trust tách riêng và phải copy conversation qua lại. Lần switch đầu theo kiểu mới tự gộp dữ liệu của `~/.claude-acc-1` vào `~/.claude` (không xoá gì).

## Switch

Xem [Hướng dẫn dùng claude-switch](handbook.html?p=08-huong-dan-claude-switch).

```powershell
/exit                                    # nên thoát Claude trước để mở lại đúng conversation ở cửa sổ này
claude-switch                            # danh sách, * = đang dùng
claude-switch pnknguyen0211@gmail.com    # cả máy sang account này + mở lại conversation của thư mục này
claude-switch pnknguyen -New             # gõ một phần email cũng được; Tab để gợi ý
```

Hoặc trên dashboard: **⇄ Dùng account này**.

- Switch **đóng mọi tiến trình Claude Code đang chạy**, không chừa cái nào (kể cả cầu nối Claude in Chrome và session mà dashboard/terminal đang chạy bên trong): chúng giữ token cũ trong bộ nhớ và sẽ ghi đè token mới. Danh sách được hiện ra để xác nhận trước. App Claude Desktop không bị đụng tới.
- Trong lúc switch, dashboard không chạy `claude` nào khác (hạn mức, Bắt đầu phiên, đăng nhập): một khoá chung cho dashboard và `claude-switch`. Ghi file lỗi giữa chừng thì mọi thứ được khôi phục nguyên trạng.
- Luôn mở Claude với `--dangerously-skip-permissions`.

> [!WARNING]
> Đừng đổi account bằng `/login` trong Claude: token cũ bị ghi đè mà không được cất vào kho (phải đăng nhập lại account đó). Switch sẽ từ chối nếu `~/.claude` đang đăng nhập một account không có trong dashboard.

## Thêm account mới

Dashboard → **+ Kết nối account** → đăng nhập. Token được ghi thẳng vào kho mới `~/.claude-acc-N`; account hiện **Sẵn sàng**, chưa dùng tới khi switch.

## Kiểm tra đang dùng account nào

```powershell
claude-switch                   # * = đang dùng
claude auth status --text       # email + gói theo ~/.claude
```

Trong Claude Code: `/status` → dòng Account/Email.

## Các lỗi hay gặp

- **Cửa sổ cũ vẫn dùng account khác**: cửa sổ đó còn biến `CLAUDE_CONFIG_DIR` của kiểu cũ (`claude-switch` không tham số sẽ cảnh báo). Chạy `claude-switch <email>` trong cửa sổ đó, hoặc mở cửa sổ mới.
- **Account hiện "Mất kết nối"**: token trong kho hết hạn hoặc đã đăng xuất. Bấm **Kết nối lại** trên dashboard.
- **Hook/`autoMemoryDirectory` của dự án không chạy**: thư mục chưa trust. Mở `claude` ở đó và chọn trust (trust giờ dùng chung cho mọi account).

## Hạn mức (rate limit)

Mỗi account có hạn mức 5 giờ / tuần riêng, tính trên **mọi nơi dùng account đó** (claude.ai, Claude Code, máy khác). Xem bằng `/usage` trong Claude Code, hoặc trên dashboard (chạy `claude -p "/usage"` cho từng account, không tốn token; account không dùng thì chạy bằng kho của nó). Phần *Token usage* trên dashboard đếm token từ log của **cả máy** (mọi account dùng chung log), **không** phải hạn mức của một account.
