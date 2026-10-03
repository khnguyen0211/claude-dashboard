# Thứ tự ưu tiên & cách gộp

Khi cùng một thứ có ở nhiều tầng, mỗi loại có luật riêng. Đừng mặc định "dự án luôn thắng".

## Settings (`settings.json`)

Ưu tiên từ cao xuống thấp:

1. **Managed** (tổ chức): không ai ghi đè được.
2. **Dòng lệnh**: `claude --settings <file|json>`, `--model`, `--permission-mode`… chỉ cho session đó.
3. **`.claude/settings.local.json`** (dự án, cá nhân).
4. **`.claude/settings.json`** (dự án, team).
5. **`~/.claude/settings.json`** (user).

- Giá trị đơn (vd `model`, `theme`): tầng **cao nhất** có khai báo thắng.
- **Danh sách được gộp**, không ghi đè: `permissions.allow/deny/ask`, `claudeMdExcludes`… gộp từ mọi tầng.
- Biến môi trường **không** phải một tầng; mỗi cặp biến/setting có luật riêng (vd `ANTHROPIC_MODEL` trong shell thắng `model` trong file).

> [!TIP]
> Không chắc setting nào đang áp? Gõ `/status` → dòng **Setting sources**. Hoặc `claude doctor`.

## Hướng dẫn (CLAUDE.md, rules, memory)

**Không ghi đè: tất cả được nối vào context.** Thứ tự xuất hiện: managed → user (`~/.claude/CLAUDE.md`, `~/.claude/rules/`) → các thư mục từ gốc xuống thư mục hiện tại → auto memory. Hai chỉ dẫn mâu thuẫn thì Claude có thể chọn bất kỳ cái nào, nên hãy dọn mâu thuẫn.

## Skills, subagents, MCP: trùng tên thì ai thắng

| Loại | Thứ tự (thắng trước) | Ghi chú |
|---|---|---|
| **Skills** | Enterprise → **cá nhân** (`~/.claude/skills`) → dự án (`.claude/skills`) | Ngược với trực giác! Skill plugin có namespace `/plugin:skill` nên không đụng |
| **Subagents** | Managed → `--agents` → **dự án** (`.claude/agents`) → cá nhân (`~/.claude/agents`) → plugin | |
| **Commands vs skill** | Skill thắng command cùng tên | |
| **MCP servers** | Local (`~/.claude.json` theo dự án) → Project (`.mcp.json`) → User (`~/.claude.json` top-level) → plugin → connector claude.ai | Lấy nguyên cả entry, không gộp field |

## Hooks

Hooks khai báo ở **mọi nơi** đều được **gộp và cùng chạy**: `~/.claude/settings.json`, `.claude/settings.json`, `.claude/settings.local.json`, managed, plugin (`hooks/hooks.json`), và frontmatter của skill/subagent (chỉ khi skill/agent đó đang chạy). Không tầng nào thay thế tầng kia.

- Tắt tạm toàn bộ: `"disableAllHooks": true` (không tắt được hook managed).
- Hook trong settings dự án chỉ chạy khi thư mục đã được trust.

## Tóm tắt một dòng

> [!NOTE]
> **Settings**: tầng cao ghi đè, danh sách gộp. **Hướng dẫn**: luôn nối. **Skills**: cá nhân thắng dự án. **Agents**: dự án thắng cá nhân. **Hooks**: chạy hết.
