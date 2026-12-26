# Tích hợp Claude Code — 2 tiêu chí bắt buộc

Mọi tính năng đụng tới Claude Code (account, switch, conversation, **Harness**: CLAUDE.md, rules, skills, agents, commands,
hooks, settings, MCP…) phải theo đúng 2 tiêu chí dưới đây. Mục tiêu của chủ dự án: khi Claude Code đổi (bản mới gần như mỗi
ngày) thì dashboard **không phải đổi, hoặc đổi ít nhất có thể, và chỉ ở một chỗ**. Đây là luật 11 của `AGENTS.md`; có test máy
kiểm (`test/unit/project/claude-code-boundary.test.ts`). Ví dụ đầy đủ đã làm theo: conversation (`plans/05-conversations-implementation.md`).

## Tiêu chí 1 — Dựa trên thứ Claude Code **có tài liệu** trước; thứ không có tài liệu chỉ để hiển thị và nằm sau ACL
Chia mọi phụ thuộc vào Claude Code thành 2 tầng, ghi rõ trong plan của tính năng:

| Tầng | Là gì | Được dùng để | Khi Claude Code đổi |
|---|---|---|---|
| **A — có tài liệu** | Thứ có trên code.claude.com/docs hoặc `claude --help`: vị trí file, tên setting, cờ dòng lệnh, lệnh con (`claude agents --json`, `claude mcp …`), schema settings / hooks / frontmatter skill | Quyết định hành vi: mở được không, ghi gì, đọc gì | Hiếm; có changelog |
| **B — nội bộ** | Thứ chỉ quan sát được: nội dung dòng transcript, khoá lạ trong `~/.claude.json`, giá trị `entrypoint`… | **Chỉ để hiển thị** / gợi ý; hỏng thì xuống cấp êm, không bao giờ chặn tính năng chính | Bất kỳ lúc nào, không báo trước |

Bắt buộc:
1. **Mọi hiểu biết về Claude Code chỉ nằm trong `src/infrastructure/claude-code/`** (ACL). Domain, application, interfaces, web
   và DB **không** chứa từ vựng của Claude Code (tên file, khoá JSON, loại dòng, giá trị, cờ, biến môi trường): ACL đổi chúng
   sang khái niệm của dashboard (ví dụ `entrypoint: "sdk-cli"` → `SessionOrigin 'script'` ở `session-origin.ts`). Test máy kiểm
   danh sách từ vựng; dùng thêm từ mới của Claude Code thì thêm vào `CLAUDE_CODE_VOCABULARY` của test đó.
2. **Ghi nguồn và version**: comment trong ACL ghi trang tài liệu hoặc "seen <version>" cho mỗi hiểu biết.
3. **Danh sách là dữ liệu, không phải `if`**: loại dòng biết / bỏ qua, khoá theo account… để trong file JSON có ngày + version kiểm
   (`transcript-line-types.json`, `account-scoped-state-keys.json`, `excluded-entries.json`).
4. **Xuống cấp êm**: tầng B hỏng → hiện "(Claude Code đổi định dạng)" / bỏ qua, tầng A vẫn chạy (Tiếp tục, mở, switch).
5. **Có phiên bản bộ đọc** khi kết quả đọc tầng B được cache: sửa parser thì tăng `READER_VERSION` → đọc lại. Không có thì cache
   giữ mãi kết quả sai.
6. **Probe**: thứ tầng B quan trọng thì có kiểm tra trong `CompatibilityProbe` (cảnh báo qua `claude-switch doctor`; chỉ hiện banner
   khi một luật an toàn bị khoá).
7. **Ghi vào file của Claude Code** chỉ qua setting / lệnh có tài liệu (vd `autoMemoryDirectory` trong `settings.local.json`,
   `claude mcp add`), giữ nguyên mọi thứ khác trong file, nhiều file = saga. Không sửa transcript, không tự đặt khoá lạ.

## Tiêu chí 2 — **Làm giống Claude Code**, không tự sáng tạo cơ chế song song
Cái gì Claude Code đã có cách làm thì dashboard làm **y như vậy**; dashboard chỉ **thêm** thứ Claude Code không có (★, ẩn, tìm không
dấu, xem nhanh, mở bằng một cú bấm) và không bao giờ thay hay cạnh tranh với cơ chế của Claude Code.

Bắt buộc trong plan, trước khi code: **bảng đối chiếu** "Claude Code làm gì (dẫn tài liệu) → dashboard làm gì". Ví dụ (plan 05 §2.1,
quyết định 48–49):

| Claude Code (tài liệu) | Dashboard |
|---|---|
| `/resume` ẩn session `-p` / SDK / mở đầu bằng `/loop` | Danh sách ẩn y như vậy |
| Tiêu đề: tên đặt > tiêu đề AI > tóm tắt > prompt đầu | Cùng thứ tự |
| `--resume` không id = picker `/resume` để người dùng tự chọn | Dashboard không tự đoán "mới nhất"; khi chưa biết sid thì chạy đúng lệnh đó (quyết định 53) |
| Xoá transcript sau `cleanupPeriodDays` | Xoá theo, không lưu riêng |
| `/cd` chuyển session | Index đi theo |

Áp dụng cho Harness và các tính năng sau: precedence của settings (managed > CLI > local > project > user), cách Claude Code nạp
CLAUDE.md (thư mục cha, `@import`), rules theo `paths:`, skills / agents / commands theo frontmatter, hooks theo sự kiện, MCP theo
scope… đều **lấy đúng luật của Claude Code** (trang docs tương ứng), hiển thị theo luật đó, và khi cần thay đổi thì gọi lệnh / setting
chính thức thay vì tự ghi định dạng.

## Agent SDK (plan 09): nâng version
Rẽ nhánh từ một lượt dùng `@anthropic-ai/claude-agent-sdk` (`forkSession`, tầng A: có tài liệu + `.d.ts`). SDK chỉ được import trong
`src/infrastructure/claude-code/turn-branching/sdk-turn-branch-worker.ts` (guard trong `test/unit/project/project-guardrails.test.ts`;
dependency-cruiser không kiểm được vì nó loại các dependency vào `node_modules`). Nâng SDK:
1. `npm i -E @anthropic-ai/claude-agent-sdk@<version>` (luôn pin chính xác, không `^`).
2. `npm test` (`sdk-turn-brancher.test.ts` chạy SDK thật, offline, trên home tạm).
3. `node --test test/real-claude/turn-branch.real.js` (Claude thật, Haiku, vài cent): K1–K7 phải xanh.
4. Thêm dòng `{ sdk, claudeCode, checkedAt }` vào `verified-turn-branch-versions.json`. Chưa thêm thì vẫn chạy, doctor cảnh báo
   `turn-branch-version-not-verified`; SDK hỏng / đổi API thì probe báo `unavailable`, nút tự ẩn, Tiếp tục / Bản sao không bị ảnh hưởng.

## Quy trình cho một tính năng mới liên quan Claude Code
1. **Đọc tài liệu chính thức** (code.claude.com/docs, `claude --help`, changelog) — ghi link + version vào plan.
2. **Phân tầng A / B** từng phụ thuộc; viết bảng đối chiếu tiêu chí 2.
3. **Câu hỏi chưa chắc → kiểm bằng Claude thật trước khi code** (bảng K như plan 05 §2.3–2.4): test opt-in trong
   `test/real-claude/` (Haiku, thư mục tạm **đã trust và ngoài repo**, chỉ dọn thứ test tạo ra), khẳng định từng câu trả lời.
4. **Fixture theo version** trong `test/fixtures/claude-code/<version>/`, **luôn qua `test/real-claude/fixture-sanitizer.js`** (bản thô chứa
   system prompt, memory, email); grep tên user và `@` trước khi commit.
5. Code: ACL (đọc / ghi + đổi sang khái niệm của dashboard) → domain (luật, thuần) → use case → API → UI.
6. Test: parser / adapter trên fixture thật, test hợp đồng với Claude thật, guard từ vựng xanh.
7. Docs: `docs/decisions.md` (hành vi mirror Claude Code), `docs/user-guide.md` § "Độ chính xác dữ liệu" (nguồn + độ tin cậy).

## Bẫy đã gặp khi chạy Claude Code thật
- Thư mục chưa trust → kẹt hộp thoại trust; thư mục trong repo → `CLAUDE.md` `@AGENTS.md` bị coi là import ngoài → kẹt hộp thoại.
- `claude` mở từ bên trong một session Claude Code kế thừa biến môi trường (`CLAUDE_CODE_CHILD_SESSION`…) → không ghi transcript:
  luôn qua `claudeEnvFor` / `ClaudeCliRunner`.
- `claude --bg` in mã ngắn; lấy id đầy đủ ở `claude agents --json`; luôn `claude stop` trong `finally`.
- Không chụp cả màn hình của chủ máy để gỡ lỗi; chỉ cửa sổ cần xem, xoá ảnh ngay.
