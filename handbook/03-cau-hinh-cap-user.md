# Cấu hình cấp user (~/.claude)

Tầng user áp dụng cho **mọi dự án** bạn mở trên máy này. Nó gồm thư mục `~/.claude/` và file `~/.claude.json` (nằm **ngoài** thư mục, ngay trong `C:\Users\<tên>\`).

## Do bạn viết / chỉnh

| Đường dẫn | Vai trò | Ghi chú |
|---|---|---|
| `settings.json` | Settings cá nhân: `model`, `permissions`, `hooks`, `env`, `theme`, `statusLine`… | Thấp nhất trong thứ tự ưu tiên; dự án ghi đè được. `/config`, `/model` ghi vào đây |
| `CLAUDE.md` | Hướng dẫn cá nhân cho mọi dự án | Nạp đầu mỗi session |
| `rules/*.md` | Rule cá nhân, chia theo chủ đề | Như CLAUDE.md; có `paths:` thì chỉ nạp khi đụng file khớp |
| `skills/<tên>/SKILL.md` | Skill cá nhân, gọi bằng `/tên` | Trùng tên với skill dự án thì **skill cá nhân thắng** |
| `agents/*.md` | Subagent cá nhân | Trùng tên thì **agent dự án thắng** |
| `commands/*.md` | Lệnh `/tên` kiểu cũ | Nên chuyển sang skills; trùng tên thì skill thắng |
| `output-styles/*.md` | Kiểu trả lời tuỳ chỉnh | Chọn bằng `outputStyle` |
| `hooks/` | **Không phải** nơi Claude Code tự đọc | Hook được khai báo trong `settings.json` → `hooks`; thư mục này chỉ là nơi bạn để script |
| `keybindings.json`, `themes/` | Phím tắt, theme | |

## Claude Code tự ghi (thường không cần sửa)

| Đường dẫn | Chứa gì |
|---|---|
| `.credentials.json` | Token đăng nhập (Windows/Linux; macOS dùng Keychain). **Không chia sẻ, không commit** |
| `~/.claude.json` | Hồ sơ OAuth (email, tên, tổ chức), trust từng thư mục (`projects[path].hasTrustDialogAccepted`), MCP server cấp user/local, trạng thái onboarding, toggle UI |
| `projects/<slug>/*.jsonl` | Transcript từng session (dashboard đọc usage từ đây). Bị xoá sau `cleanupPeriodDays` (mặc định 30 ngày) |
| `projects/<slug>/memory/` | **Auto memory** của dự án: `MEMORY.md` + file chủ đề. **Không** bị xoá theo 30 ngày |
| `plugins/` | Plugin + marketplace đã cài (`claude plugin …`) |
| `history.jsonl` | Mọi prompt bạn đã gõ (mũi tên lên, `Ctrl+R`) |
| `file-history/` | Snapshot file trước khi sửa, dùng cho checkpoint / rewind |
| `plans/`, `tasks/`, `shell-snapshots/`, `session-env/`, `debug/`, `backups/`, `cache/` | Dữ liệu tạm theo session, tự dọn |

`<slug>` = đường dẫn thư mục dự án, thay mọi ký tự không phải chữ/số bằng `-`. Ví dụ `C:\Users\pnkng\OneDrive\Desktop\Hiptech\claude-custom` → `C--Users-pnkng-OneDrive-Desktop-Hiptech-claude-custom`. Trong git repo, auto memory dùng **gốc repo**, nên mọi thư mục con và worktree của repo chung một memory.

## Lệnh xem nhanh

```powershell
claude auth status --text     # đang đăng nhập account nào (theo CLAUDE_CONFIG_DIR hiện tại)
claude doctor                 # kiểm tra cài đặt + lỗi settings
```

Trong Claude Code:

- `/status`: account, model, **Setting sources** (file settings nào đang được dùng).
- `/memory`: mở các file CLAUDE.md + auto memory, bật/tắt auto memory.
- `/config`: chỉnh settings (ghi vào `~/.claude/settings.json`).
- `/hooks`, `/agents`, `/mcp`, `/plugin`: xem/quản lý từng loại.

> [!WARNING]
> `~/.claude.json` chứa trạng thái nội bộ. Hỏng file này Claude Code sẽ hỏi reset (có backup trong `~/.claude/backups/`). Chỉ sửa khi biết rõ mình làm gì.
