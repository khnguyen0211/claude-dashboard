# Nhiều account & cách switch

## Nguyên lý: một account = một thư mục config

Claude Code **không có lệnh switch account**. Chỉ có `/login`, `/logout`, `/status` cho account của thư mục config hiện tại. Cách chạy nhiều account song song là biến môi trường `CLAUDE_CONFIG_DIR`:

| | Account mặc định | Account phụ |
|---|---|---|
| Thư mục config | `~/.claude` (không đặt biến) | `~/.claude-acc-2` (`CLAUDE_CONFIG_DIR`) |
| Token | `~/.claude/.credentials.json` | `~/.claude-acc-2/.credentials.json` |
| Trạng thái (profile, trust, MCP user) | `~/.claude.json` | `~/.claude-acc-2/.claude.json` |
| Transcript + auto memory mặc định | `~/.claude/projects/` | `~/.claude-acc-2/projects/` |

"Switch" chỉ đơn giản là **mở `claude` với `CLAUDE_CONFIG_DIR` khác**. Mỗi cửa sổ terminal giữ account của nó, nên 2 account chạy song song được.

## Switch trong terminal

```powershell
# PowerShell – chỉ áp dụng cho cửa sổ này
$env:CLAUDE_CONFIG_DIR = "$HOME\.claude-acc-2"; claude
# Quay về account mặc định
Remove-Item Env:CLAUDE_CONFIG_DIR; claude
```

```bat
:: cmd – có dấu ngoặc kép để không dính dấu cách cuối
set "CLAUDE_CONFIG_DIR=%USERPROFILE%\.claude-acc-2"
claude
:: Quay về account mặc định
set "CLAUDE_CONFIG_DIR="
claude
```

Hoặc dùng dashboard: **Mở Claude** trên account → mở PowerShell có sẵn biến, tiêu đề cửa sổ là email account.

## Kiểm tra đang dùng account nào

```powershell
$env:CLAUDE_CONFIG_DIR          # trống = account mặc định
claude auth status --text       # email + gói của account theo biến hiện tại
```

Trong Claude Code: `/status` → dòng Account/Email.

## Cái gì dùng chung, cái gì riêng (setup của dashboard)

| Thành phần | Account phụ | Hệ quả |
|---|---|---|
| `skills/`, `hooks/`, `plugins/` (và `rules/`, `agents/`, `commands/`, `output-styles/` **nếu đã có lúc tạo account**) | **Junction** trỏ về `~/.claude/...` | Sửa một nơi, cả hai thấy |
| `settings.json`, `CLAUDE.md` | **Bản copy** lúc tạo account | **Không tự đồng bộ.** Sửa ở `~/.claude` thì phải sửa cả bên kia |
| `.credentials.json`, `.claude.json` | Riêng | Login, hồ sơ, **trust thư mục**, MCP cấp user: riêng từng account |
| `projects/` (transcript, auto memory mặc định) | Riêng | Usage tách được; memory mặc định **không** chia sẻ |
| Mọi thứ trong **thư mục dự án** (`CLAUDE.md`, `.claude/…`, `.mcp.json`) | Dùng chung tự nhiên | Không phụ thuộc account |
| Memory dự án khi bật trên dashboard | `<dự án>/.claude/memory` | Mọi account dùng chung (cần trust mỗi account một lần) |

> [!WARNING]
> Ví dụ thật trên máy này: `~/.claude/settings.json` có `"model": "opus"` còn `~/.claude-acc-2/settings.json` có `"model": "opus[1m]"`. Hai bản copy đã lệch nhau. Muốn chung thì sửa cả hai, hoặc đưa setting vào `.claude/settings.json` của dự án.

> [!NOTE]
> Thư mục `rules/`, `agents/`… tạo **sau** khi account phụ đã setup sẽ **không** tự có junction. Cần tạo junction thủ công:
> `New-Item -ItemType Junction -Path "$HOME\.claude-acc-2\agents" -Target "$HOME\.claude\agents"`

## Các lỗi hay gặp

- **Account phụ hỏi "Select login method" dù đã login**: `.claude.json` của account thiếu `hasCompletedOnboarding`. Dashboard tự sửa khi khởi động.
- **Memory "biến mất" khi đổi account**: auto memory mặc định nằm trong `projects/` riêng. Bật *Memory dùng chung theo dự án* trên dashboard.
- **MCP server có ở account này mà không có ở account kia**: MCP cấp user/local lưu trong `.claude.json` riêng. Add lại cho account kia, hoặc dùng `.mcp.json` trong dự án.
- **Hook/`autoMemoryDirectory` của dự án không chạy ở account mới**: account đó chưa trust thư mục. Mở `claude` ở đó và chọn trust.

## Hạn mức (rate limit)

Mỗi account có hạn mức 5 giờ / tuần riêng, tính trên **mọi nơi dùng account đó** (claude.ai, Claude Code, máy khác). Xem chính xác bằng `/usage` trong Claude Code. Dashboard chỉ đếm token từ log trên máy này, **không** phải hạn mức.
