# Bức tranh tổng quan

> [!NOTE]
> Đối chiếu với tài liệu chính thức (code.claude.com/docs) ngày 03/10/2026, Claude Code 2.1.288. Claude Code thay đổi nhanh, nên khi thấy khác thì tin docs + `/status` hơn trang này.

## Sơ đồ cấu hình Claude trên máy bạn

Dữ liệu **thật** từ máy này (quét mỗi lần mở trang). Đọc từ trên xuống, đúng thứ tự Claude Code ghép cấu hình: **Account** → **Global** `~/.claude` → **Dự án**.

```widget:claude-setup-map
```

> [!TIP]
> Thử click: **Skills** trong Global (dùng được ở mọi dự án) rồi so với **Skills** trong `hiptech-website-v3` (chỉ dự án đó). Click tên dự án `tsms-prod` để thấy hai skill trùng tên với global bị bản global đè. Bấm **Màu theo: Cơ chế** để thấy các ô cùng thư mục nhưng hoạt động khác nhau.

## Ba tầng cấu hình

Mỗi lần bạn gõ `claude` trong một thư mục, Claude Code ghép cấu hình từ 3 tầng:

| Tầng | Ở đâu | Áp dụng cho | Ai viết |
|---|---|---|---|
| **Tổ chức** (managed) | `C:\Program Files\ClaudeCode\` / MDM / claude.ai console | Mọi người trong công ty | IT. Máy cá nhân thường **không có** |
| **User** (cá nhân) | `~/.claude/` + `~/.claude.json` | Mọi dự án trên máy này | Bạn (và Claude Code tự ghi) |
| **Dự án** | `<dự án>/CLAUDE.md`, `<dự án>/.claude/`, `<dự án>/.mcp.json` | Chỉ dự án đó | Bạn / team (commit vào git) |

Trên Windows, `~` là `C:\Users\<tên>` (`%USERPROFILE%`). Nếu đặt biến môi trường `CLAUDE_CONFIG_DIR`, **mọi thứ của tầng user** (trừ vài ngoại lệ, xem trang *Nhiều account*) chuyển sang thư mục đó.

## Hai loại "cấu hình" khác nhau

Đây là điểm dễ nhầm nhất:

- **Hướng dẫn (Claude đọc, có thể không tuân 100%)**: `CLAUDE.md`, `.claude/rules/*.md`, auto memory (`MEMORY.md`), skills, subagents, output styles. Chúng được đưa vào context như văn bản.
- **Cấu hình được thực thi (Claude Code ép buộc)**: `settings.json` gồm `permissions`, `hooks`, `env`, `model`, `autoMemoryDirectory`… Claude không "quyết định" có theo hay không, chương trình tự áp.

> [!TIP]
> Muốn **chặn chắc chắn** một hành động (vd không cho xoá file) thì dùng `permissions.deny` hoặc hook `PreToolUse`, đừng chỉ viết vào `CLAUDE.md`.

## Một session khởi động thế nào

1. Xác định **thư mục config** của account: `CLAUDE_CONFIG_DIR` nếu có, không thì `~/.claude`. Từ đó lấy thông tin đăng nhập (`.credentials.json`).
2. Đọc **settings** theo thứ tự ưu tiên: managed → `--settings` (dòng lệnh) → `.claude/settings.local.json` → `.claude/settings.json` → `~/.claude/settings.json`.
3. Kiểm tra thư mục đã được **trust** chưa (lần đầu sẽ hỏi). Chưa trust thì hooks/`autoMemoryDirectory` trong settings dự án chưa có hiệu lực.
4. Nạp **CLAUDE.md**: user → các thư mục cha → thư mục hiện tại (+ `CLAUDE.local.md`, `.claude/rules/`). Tất cả được **nối lại**, không ghi đè nhau.
5. Nạp **auto memory**: 200 dòng đầu (hoặc 25KB) của `MEMORY.md` của dự án.
6. Liệt kê **skills, subagents, commands, MCP servers** từ cả tầng user và dự án (để gọi khi cần, không nạp hết nội dung).

## Đọc tiếp

- *Cơ chế từng thành phần*: CLAUDE.md, skills, hooks, MCP… mỗi thứ vào context lúc nào, ai kích hoạt, bắt buộc hay hướng dẫn.
- *Cấu hình cấp user*: từng file trong `~/.claude` làm gì.
- *Cấu hình theo dự án*: `.claude/` trong dự án.
- *Thứ tự ưu tiên & gộp*: khi cùng một thứ có ở nhiều nơi.
- *Nhiều account & switch*: cách setup 2 account này vận hành.
