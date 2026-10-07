# Cấu hình theo dự án

Tầng dự án nằm **ngay trong thư mục dự án**, nên nó đi theo dự án (commit vào git, team dùng chung) và **không phụ thuộc account** nào đang đăng nhập.

## Các file trong dự án

| Đường dẫn | Vai trò | Commit? |
|---|---|---|
| `CLAUDE.md` (hoặc `.claude/CLAUDE.md`) | Hướng dẫn dự án: lệnh build/test, convention, kiến trúc | ✅ |
| `CLAUDE.local.md` | Hướng dẫn cá nhân cho dự án này | ❌ (tự thêm vào `.gitignore`) |
| `.claude/settings.json` | Settings team: `permissions`, `hooks`, `env`… | ✅ |
| `.claude/settings.local.json` | Settings cá nhân cho dự án. Claude Code ghi vào đây khi bạn chọn "Yes, don't ask again" | ❌ |
| `.claude/rules/**/*.md` | Rule theo chủ đề; có `paths:` thì chỉ nạp khi đụng file khớp | ✅ |
| `.claude/skills/<tên>/SKILL.md` | Skill của dự án, `/tên` | ✅ |
| `.claude/agents/*.md` | Subagent của dự án | ✅ |
| `.claude/commands/*.md` | Lệnh kiểu cũ | ✅ |
| `.claude/output-styles/` | Output style của dự án | ✅ |
| `.mcp.json` (ở gốc dự án) | MCP server dùng chung team. Lần đầu dùng sẽ hỏi phê duyệt | ✅ |
| `AGENTS.md` | Claude đọc khi dự án **không có** CLAUDE.md | ✅ |
| `.claude/memory/` | Memory chung mọi account (chỉ khi bật trên dashboard) | ❌ (dashboard tự exclude) |

## CLAUDE.md được nạp thế nào

- Chạy `claude` trong `foo/bar/` → nạp `CLAUDE.md` + `CLAUDE.local.md` của `foo/bar/`, `foo/`, và mọi thư mục cha. Tất cả **nối lại** (thứ tự: từ gốc ổ đĩa xuống thư mục hiện tại), không ghi đè.
- `CLAUDE.md` trong **thư mục con** chỉ nạp khi Claude đọc file trong thư mục đó.
- Import file khác: viết `@duong/dan/file.md` trong CLAUDE.md (tối đa 4 cấp lồng). Import ra ngoài dự án sẽ hỏi phê duyệt lần đầu.
- Nên giữ mỗi CLAUDE.md **dưới ~200 dòng**. Phần chỉ liên quan một mảng code → chuyển sang `.claude/rules/` có `paths:`.

```markdown
---
paths:
  - "src/api/**/*.ts"
---
# API rules
- Mọi endpoint phải validate input bằng zod
```

## Auto memory của dự án

- Claude **tự ghi** khi bạn sửa nó hoặc nói "nhớ giùm…". Nằm ở `<config dir>/projects/<slug>/memory/`. Máy này chỉ có một config `~/.claude` cho mọi account (xem trang *Nhiều account*), nên đổi account vẫn giữ memory.
- Mỗi session nạp 200 dòng đầu / 25KB của `MEMORY.md` (mục lục); các file chủ đề đọc khi cần.
- Đổi vị trí bằng setting `autoMemoryDirectory` (đường dẫn tuyệt đối hoặc `~/…`). Dashboard dùng đúng cơ chế này để mọi account dùng chung `<dự án>/.claude/memory`.
- Tắt cho một dự án: `"autoMemoryEnabled": false` trong settings dự án.

> [!IMPORTANT]
> Settings trong `.claude/settings*.json` có hooks hoặc `autoMemoryDirectory` chỉ có hiệu lực **sau khi thư mục được trust**. Trust lưu trong `.claude.json` của thư mục config (máy này: `~/.claude.json`, dùng chung mọi account), nên chỉ cần trả lời "Yes, I trust this folder" một lần.

## Trust là gì

Lần đầu mở `claude` ở một thư mục, Claude Code hỏi có tin tưởng thư mục không. Lý do: repo người khác có thể chứa hook/MCP chạy lệnh trên máy bạn. Chưa trust thì những thứ có thể chạy code (hooks, MCP của `.mcp.json`…) không được bật.
