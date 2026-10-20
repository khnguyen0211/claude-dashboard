# Plan 03 — SQLite · Projects · Conversations

> Viết 18/10/2026 · Claude Code đã kiểm: **2.1.302** · Node 24.13.0 (SQLite 3.50.4 qua `node:sqlite`).
> Phạm vi (chủ dự án chốt 18/10/2026): **Phase 0 SQLite, Phase 1 Projects, Phase 2 Conversations**.
> Harness (skills, hooks, MCP…) **không** làm trong giai đoạn này. Memory dùng chung giữ nguyên hành vi.
> Mockup: `mockups/project-management-v2.html` (chủ dự án review UI sau; tab Harness trong mockup bỏ qua).
> Trạng thái: chủ dự án **chấp nhận mọi khuyến nghị §6** (18/10/2026, `docs/decisions.md` #34–39). Thiết kế backend + task: `plans/04-backend-architecture-and-tasks.md`. Chưa có code.
> Thay thế `plans/01-sqlite-integration.md` (lỗi thời).

## 1. Bài toán
Chủ máy có nhiều dự án. Mỗi lần làm việc: tìm thư mục → mở terminal → `cd` → `claude --resume` → lục danh sách.
Mục tiêu: chọn project trên web → mở Claude Code đúng chỗ; trong project xem danh sách conversation, bấm vào để
đọc lại và **tiếp tục**. Nền: dữ liệu của app chuyển từ JSON rời sang SQLite.

### Không làm
- Không sửa / xoá transcript của Claude Code (chỉ đọc; "ẩn" là dữ liệu của dashboard).
- Không quản lý git, không harness, không đồng bộ nhiều máy.
- Không suy đoán: account nào đã chat trong conversation nào **không** có trong transcript → chỉ biết với lần mở
  từ dashboard (bảng `launches`).

## 2. Nguyên tắc
| Nguyên tắc | Áp dụng |
|---|---|
| Claude Code là chủ conversation | Nội dung luôn đọc từ transcript. SQLite chỉ giữ **cache có thể dựng lại** (`conversations`) và **dữ liệu riêng của dashboard** (★, ẩn, nhãn, lịch sử mở) |
| Một account cho cả máy | Mọi terminal mở bằng account đang dùng; trang hiện account đó + hạn mức |
| Luật 1 | Mở terminal bị từ chối khi đang switch (`SwitchLock`) — sửa luôn chỗ `openTerminal` cũ chưa kiểm |
| Luật 4 | Luôn `--dangerously-skip-permissions`; dòng lệnh chỉ chứa UUID đã kiểm + cờ cố định, không bao giờ text người dùng |
| Luật 5 | Lệnh đã kiểm trên 2.1.302: `--resume <id>`, `--fork-session`, `--session-id <uuid>`, `claude agents --json`. Định dạng transcript **không có tài liệu** → đọc trong ACL, fixture theo version, không nhận ra thì "không đọc được" |
| Luật 6 | `ProjectPolicy` + `allowedActions` giống account; UI chỉ render theo đó |
| Luật 7 | `node:sqlite` chỉ trong `src/infrastructure/persistence/sqlite/`; thêm `sqlite` vào `IO_MODULES` của depcruise |

## 3. Phase 0 — SQLite

### 3.1 Công nghệ
- `node:sqlite` (`DatabaseSync`), có sẵn → **không thêm dependency**. Experimental: `npm test` thêm `--disable-warning=ExperimentalWarning`.
- Một class `SqliteDatabase` (mở file, PRAGMA, `transaction(fn)`, `migrate()`) là nơi duy nhất import `node:sqlite`.
- PRAGMA: `journal_mode=WAL` (server + CLI cùng mở), `busy_timeout=5000`, `foreign_keys=ON`, `synchronous=FULL`.
- File `<data>/app.db` (`%LOCALAPPDATA%\claude-account-dashboard`, ngoài OneDrive).
- Migration: mảng bước SQL trong `migrations.ts`, `PRAGMA user_version`, chạy trong transaction khi mở. Chỉ thêm, không sửa bước cũ.

### 3.2 ERD

```mermaid
erDiagram
  accounts ||--o| activations : "lần Bắt đầu phiên gần nhất"
  accounts ||--o{ usage_limit_readings : "lịch sử /usage (D-A2)"
  accounts |o--o{ launches : "account đang dùng lúc mở"
  projects ||--o{ launches : "mở từ project"
  projects }o..o{ conversations : "TÍNH RA: conversation.cwd nằm trong project.path"
  conversations ||--o| conversation_marks : "★ / ẩn / nhãn (theo session_id)"
  launches }o..o| conversations : "session_id (biết trước nhờ --session-id / --resume)"

  accounts {
    text id PK "acc-N"
    text vault_dir
    int draft
    text account_uuid "UNIQUE khi đã lưu"
    text email
    text display_name
    text organization_name
    text subscription_type
    text rate_limit_tier
    int position "thứ tự lưu"
    text created_at "D-A1"
  }
  activations {
    text account_id PK,FK
    text at
    text model
    text reply
  }
  usage_limit_readings {
    int id PK
    text account_id FK
    text read_at
    text kind "session | week"
    text scope "null | Opus…"
    real percent
    text resets_at
  }
  audit_events {
    int id PK
    text at
    int pid
    text type
    text account_id "nullable"
    text project_id "nullable"
    text payload "JSON, không token"
  }
  app_settings {
    text key PK
    text value "JSON"
    text updated_at
  }
  memory_shares {
    text path_key PK
    text path
    text enabled_at
  }
  projects {
    text id PK
    text name
    text path
    text path_key UK
    text color
    int pinned
    text created_at
    text updated_at
  }
  launches {
    int id PK
    text project_id FK "SET NULL"
    text account_id FK "SET NULL"
    text session_id
    text mode "new | continue | resume | fork"
    text cwd
    text launched_at
  }
  conversations {
    text session_id PK
    text cwd
    text cwd_key "pathKey(cwd)"
    text file_path
    int file_size
    real file_mtime
    int indexed_bytes "đọc tới đâu"
    text cc_version
    text git_branch
    text custom_title
    text ai_title
    text first_prompt
    text last_prompt
    text started_at
    text last_activity_at
    int user_turns
    int assistant_turns
    int input_tokens
    int output_tokens
    int cache_write_tokens
    int cache_read_tokens
    text models "JSON"
    text gone_at "transcript đã bị Claude Code xoá"
  }
  conversation_marks {
    text session_id PK
    int starred
    int hidden
    text label
    text updated_at
  }
```

### 3.3 Bảng ↔ model ↔ nghiệp vụ
| Bảng | Model / port | Nghiệp vụ | Nguồn sự thật | Phase |
|---|---|---|---|---|
| `accounts` | `Account` / `AccountRepository` | danh sách account, draft của popup kết nối, snapshot hồ sơ | **DB** (thay `accounts.json`) | 0 |
| `activations` | `Activation` / `ActivationRepository` | "⚡ Bắt đầu phiên" lần cuối | DB (thay `session-activations.json`) | 0 |
| `usage_limit_readings` | `UsageLimitsReport` (port mới `UsageLimitHistory`) | số `/usage` thật kèm giờ đọc: số lần trước lấy từ server thay vì localStorage, lịch sử | DB, ghi mỗi lần đọc `/usage` thành công | 0 (nếu D-A2 = có) |
| `audit_events` | `DomainEvent` / audit subscriber | nhật ký thao tác nhạy cảm, lịch sử switch | DB (thay `audit.jsonl`) | 0 |
| `app_settings` | port `AppSettings` | lựa chọn của chủ máy (terminal PowerShell / Windows Terminal…) | DB | 0 |
| `memory_shares` | `ProjectRegistry` (đã có) | dự án bật memory dùng chung — hành vi **không đổi** | DB (thay `shared-memory-projects.json`) | 0 |
| `projects` | `Project` / `ProjectRepository` | shortcut dự án: tên gợi nhớ, đường dẫn, màu, ghim | DB | 1 |
| `launches` | `Launch` / `LaunchLog` | lịch sử mở terminal: sắp "gần đây", "mở bằng account X" | DB, ghi khi dashboard mở terminal | 1 |
| `conversations` | `ConversationSummary` / `ConversationIndex` | danh sách + tìm kiếm nhanh | **transcript**; bảng là cache dựng lại được | 2 |
| `conversation_marks` | `ConversationMark` | ★, ẩn, nhãn | DB (dữ liệu riêng của dashboard) | 2 |

**Ở lại file (không vào DB):** journal switch `operations/*.json` (phục hồi token phải chạy cả khi DB hỏng),
`account-switch.lock` (khoá theo PID), `passkeys.json` (cổng đăng nhập không phụ thuộc DB), `dev-sessions.json`, `logs/`.
**Không bao giờ lưu:** token, nội dung `.credentials.json`, "account đang dùng" (luôn tính từ `~/.claude`), nội dung conversation (ngoại lệ, quyết định 47: excerpt prompt đầu + cuối ≤ 300 ký tự để tìm kiếm).

### 3.4 Account: lưu thêm gì?
| # | Đề xuất | Giá trị | Khuyến nghị |
|---|---|---|---|
| D-A1 | `created_at` (ngày kết nối) | Hiện trong Chi tiết; sắp xếp | **Có** (rẻ). Account cũ: để trống |
| D-A2 | `usage_limit_readings`: mỗi lần đọc `/usage` thành công lưu % + giờ reset | Số lần trước có ngay cả khi đổi trình duyệt (bỏ localStorage); biểu đồ % theo thời gian; biết account nào reset sớm nhất **từ số thật** | **Có**, giữ 30 ngày, chỉ ghi khi số đổi |
| D-A3 | Tên gợi nhớ cho account ("acc công ty") | Dễ nhận | **Không** — đi ngược quyết định "danh tính lấy từ Claude"; email + tên Claude đã đủ |
| D-A4 | Lịch sử switch riêng | — | **Không** — đã có trong `audit_events` (`AccountSwitched`), truy vấn được "dùng lần cuối" |
| D-A5 | Token usage theo ngày giữ lâu hơn 30 ngày | Lịch sử dài | **Để sau** — log là của cả máy, không gán được cho account |

### 3.5 Chuyển JSON → SQLite
- Trong `startupRecovery` (server **và** CLI), trước mọi lần đọc state.
- Mỗi file: đọc (hỏng → **dừng, báo lỗi**, không coi là rỗng) → ghi trong một transaction → đọc lại so khớp →
  đổi tên `*.imported-into-app-db.json` (không xoá).
- DB đã có dữ liệu mà vẫn còn JSON chưa import → không ghi đè, cảnh báo.
- `CAD_DATA_DIR` / `CAD_ACCOUNTS_FILE` vẫn hoạt động (test, sandbox).

### 3.6 Code
```
src/infrastructure/persistence/sqlite/
  sqlite-database.ts  migrations.ts  json-to-sqlite-import.ts
  sqlite-account-repository.ts  sqlite-activation-repository.ts  sqlite-audit-log.ts
  sqlite-memory-share-registry.ts  sqlite-app-settings.ts  (sqlite-usage-limit-history.ts nếu D-A2)
```
Port không đổi → use case, controller, web không sửa (trừ D-A2). **Xong khi:** `npm run check` xanh, characterization
không đổi, ảnh UI giống hệt (`compare-screenshots.mjs`), import đúng trên bản copy dữ liệu thật (sandbox).

## 4. Phase 1 — Projects
- **Domain** `src/domain/project/`: `Project` (immutable), `ProjectState = 'ready' | 'missing'` (tính: thư mục còn
  không), `ProjectPolicy` (ready: launch, edit, remove, viewConversations · missing: edit, remove).
- Danh tính = `path_key` (đường dẫn chuẩn hoá kiểu Windows) → không thêm trùng (`PROJECT_ALREADY_ADDED`). Tên 1–60 ký tự,
  chỉ để hiển thị. Màu: 6 màu cố định.
- **Use case** `src/application/projects/`: `ProjectQueries` (list, suggestions), `AddProject`, `UpdateProject`,
  `RemoveProject` (chỉ xoá shortcut), `LaunchProject`.
- **LaunchProject**: policy → có account đang dùng → khoá switch rảnh → chọn session → `TerminalLauncher` → ghi `launches`
  → sự kiện `ProjectLaunched`. **Mọi lần mở đều biết `session_id`**:
  | Mode | Lệnh | session_id |
  |---|---|---|
  | new | `claude … --session-id <uuid mới>` | uuid dashboard sinh |
  | continue | `claude … --resume <id>` (conversation gần nhất **có trả lời**, logic `pickLatestConversation`) | id đó; không có thì như new |
  | resume (Phase 2) | `claude … --resume <id>` trong **`cwd` của conversation** | id |
  | fork (Phase 2) | `claude … --resume <id> --fork-session` | id gốc (id mới do Claude tạo) |
- **API** (controller `project-routes.ts`; route memory hiện tại đổi tên sang `/api/memory-shares/*`, hành vi giữ nguyên):
  `GET /api/projects` · `GET /api/projects/suggestions` · `POST /api/projects` · `POST /api/projects/:id/update` ·
  `POST /api/projects/:id/remove` · `POST /api/projects/:id/launch {mode, sessionId?}`.
- **UI**: mockup `mockups/project-management-v2.html` (v2 sau review 18/10/2026: thẻ thẳng hàng, một dòng mỗi thông tin,
  chip account trên thanh trên cùng, trang chi tiết = header gọn + tab + conversation lấp đầy màn hình). Trang
  `/manage/projects/`, nav `Accounts | Projects`, ô Projects ở trang chủ, Ctrl+K. Checklist: `docs/design-guidelines.md` §7.

### 4.1 Mỗi ô trên giao diện lấy từ đâu (checklist §7 mục 6)
| Ô | Nguồn | Phase | Chi phí |
|---|---|---|---|
| Tên, đường dẫn, màu, ★ ghim | bảng `projects` | 1 | — |
| Lần cuối HH:MM | max(mtime transcript mới nhất trong thư mục project — chỉ `stat`, tính cả lần mở ngoài dashboard; lần mở cuối trong `launches`) | 1 | `readdir` + `stat`, cache theo mtime thư mục |
| Lần cuối (Phase 2) | `conversations.last_activity_at` (giờ dòng cuối) | 2 | đọc DB |
| ⎇ nhánh | `.git/HEAD` (cả worktree) | 1 | đọc 1 file |
| ● số session đang chạy | `ClaudeSessionManager.list()` (`cwd` nằm trong project) | 1 | ~0,3–1 s → cache 5 s, nạp **sau** danh sách |
| ⚠ Không tìm thấy thư mục | `fs.existsSync(path)` | 1 | — |
| Số conversation | **không hiện ở Phase 1**: đếm file sẽ tính cả phiên rỗng (`/usage`…) → sai nghĩa. Có từ index Phase 2 (chỉ phiên có trả lời) | 2 | đọc DB |
| Chip account + Phiên/Tuần % | `AccountReader.configOwner()` + `usage_limit_readings` (lần đọc cuối) | 0–1 | đọc DB |
| Danh sách conversation: tiêu đề, giờ, nhánh, ★, ● | `conversations` + `conversation_marks` + `RunningSessions` | 2 | đọc DB |
| Nội dung conversation | đọc transcript theo trang lượt | 2 | §5.4 |
| Gợi ý "Claude Code từng mở" + giờ | `launchedFolders()` + mtime transcript | 1 | `stat` |

## 5. Phase 2 — Conversations

### 5.1 Dữ kiện (đo trên 63 transcript thật, Claude Code 2.1.295–2.1.302, chỉ đọc cấu trúc)
| Dữ kiện | Dùng cho |
|---|---|
| `<config>/projects/<slug>/<sessionId>.jsonl`, 1 file = 1 conversation | danh tính, liệt kê |
| Dòng `custom-title.customTitle` (`/rename`, `--name`) | tiêu đề, ưu tiên 1 |
| Dòng `ai-title.aiTitle` (Claude Code tự đặt, ghi lại nhiều lần; bản mới nhất trong ~30 KB cuối) | tiêu đề, ưu tiên 2 |
| Dòng `last-prompt.lastPrompt` (~4 KB cuối) | dòng phụ "prompt cuối"; tiêu đề ưu tiên 3 |
| Prompt đầu (`user`, `message.content` là chuỗi, không `isMeta`) — có khi nằm sâu 24 MB | tiêu đề ưu tiên 4, tìm kiếm |
| `cwd`, `gitBranch`, `version`, `timestamp` trên mỗi dòng | thư mục để resume, nhánh, thời gian |
| `assistant.message.usage` (đã đọc cho token usage) | token của conversation |
| Không có dòng `assistant` | "chưa có trả lời" → mờ, không bao giờ được chọn cho Tiếp tục |
| Kích thước: trung vị 4,8 MB, lớn nhất 54 MB; file chỉ ghi nối thêm | index tăng dần theo byte |
| Thư mục `<sessionId>/tool-results/` cạnh file | không đọc (kết quả tool) |

10/63 conversation không có `ai-title` (thường là phiên chỉ chạy lệnh) → dùng prompt cuối/đầu, không có thì "(không có prompt)".

### 5.2 Index (cache trong bảng `conversations`)
- Quét thư mục slug của project (và slug thư mục con nếu D-C1 = có), so `(size, mtime)` với bảng.
- File mới hoặc nhỏ đi → đọc lại từ đầu. File lớn lên → **chỉ đọc từ `indexed_bytes`** (phần mới), cập nhật đếm, tiêu đề,
  token, giờ cuối. Dòng cuối chưa ghi xong (không có `\n`) → để lần sau.
- 54 MB đọc một lần ~0,5–1 s, sau đó mỗi lần chỉ vài KB. Lần đầu mở project nhiều file: index chạy nền, danh sách hiện
  dần (không chờ trống, theo design guideline).
- File biến mất (Claude Code xoá sau ~30 ngày) → `gone_at` (D-C4).
- Bảng là cache: xoá đi thì dựng lại từ transcript, không mất gì của chủ máy (★/ẩn/nhãn ở bảng riêng).

### 5.3 Danh sách conversation trong project
- Nhóm theo ngày (Hôm nay / Hôm qua / Tuần này / Cũ hơn), mới nhất trên.
- Mỗi dòng: tiêu đề · prompt cuối (mờ) · giờ cuối · số lượt · nhánh · model · token · **Đang chạy** · ★.
- Lọc: Tất cả / ★ / Đang chạy / Đã ẩn; tìm trên tiêu đề + prompt đầu + prompt cuối (SQL `LIKE`, không phân biệt dấu nếu D-C6).
- "Đang chạy": `claude agents --json` + tiến trình OS (đã có, có `sessionId`, `cwd`).

### 5.4 Xem một conversation
- Đọc **luồng** file (stream), dựng "lượt": prompt người dùng → câu trả lời của Claude (gộp các dòng cùng `message.id`).
- Hiển thị: prompt của bạn, chữ của Claude, tool gom thành một dòng (`🔧 Bash × 6 · Edit × 2`, bấm mở xem tên tool + tham số
  ngắn: lệnh Bash, đường dẫn file). **Ẩn**: `thinking`, kết quả tool, dòng `isMeta`. Compact → một dòng "— đã tóm tắt hội thoại —".
- Phân trang **từ cuối**: mở là thấy các lượt mới nhất; "Xem cũ hơn" tải thêm. Server giữ chỉ mục byte của từng lượt
  (RAM, LRU vài file) để không đọc lại 54 MB.
- Chữ hiển thị bằng template Lit (không dựng HTML từ chuỗi). Markdown: D-C3.

### 5.5 Tiếp tục
| Nút | Lệnh (trong `cwd` của conversation) | Khi nào |
|---|---|---|
| **Tiếp tục** | `claude --dangerously-skip-permissions --resume <id>` | mặc định |
| **Mở bản sao** | `… --resume <id> --fork-session` | thử hướng khác, giữ bản gốc |
| Đang chạy ở nơi khác | hỏi (D-C2) | tránh 2 tiến trình cùng ghi một transcript |

Mở xong: ghi `launches`, toast "Đã mở terminal tại … · account …".

### 5.6 Kiến trúc
```
domain/conversation/       ConversationSummary, Turn (view model thuần), title-priority (custom > ai > last > first)
application/conversations/ ConversationQueries (list, search, read page), MarkConversation, (resume = LaunchProject)
ports/                     ConversationIndex (cache), TranscriptReader (đọc tăng dần + đọc lượt), ConversationMarks, RunningSessions
infrastructure/claude-code/conversations/   transcript-line-parser, transcript-incremental-reader, transcript-turn-reader  (ACL, fixture theo version)
infrastructure/persistence/sqlite/          sqlite-conversation-index, sqlite-conversation-marks
interfaces/http/controllers/conversation-routes.ts
  GET  /api/projects/:id/conversations?q=&filter=
  GET  /api/projects/:id/conversations/:sid?before=<turn>
  POST /api/projects/:id/conversations/:sid/mark {starred?, hidden?, label?}
  POST /api/projects/:id/launch {mode:'resume'|'fork', sessionId}
web/projects/components/   conversation-list, conversation-row-view (thuần), conversation-viewer, turn-view
```
Probe tương thích (`CompatibilityProbe`) thêm kiểm: transcript mới nhất có các loại dòng đã biết; không → tab
Conversations hiện "Claude Code đổi định dạng transcript", không hiện số sai.

## 6. Quyết định cần chủ dự án chốt
### Nghiệp vụ
| # | Câu hỏi | Khuyến nghị |
|---|---|---|
| D-A1 | Lưu ngày kết nối account | Có |
| D-A2 | Lưu lịch sử `/usage` (thay localStorage, có biểu đồ) | Có, 30 ngày |
| D-A3 | Tên gợi nhớ cho account | Không |
| D-P1 | Project thư mục con trong repo: dùng đúng thư mục chọn hay ép gốc git | Đúng thư mục chọn, chỉ gợi ý gốc git |
| D-P2 | Bỏ project khỏi danh sách cần Windows Hello? | Không (không đụng file) |
| D-P3 | Ghi lịch sử mở (`launches`) và hiện "mở lần cuối bằng account X" | Có |
| D-C1 | Conversation mở ở **thư mục con** của project có tính vào project? | Có, ghi rõ thư mục con; resume trong đúng thư mục đó |
| D-C2 | Conversation **đang chạy** ở terminal khác mà bấm Tiếp tục | Hỏi: "Mở bản sao" (khuyên) / "Vẫn mở" / Huỷ |
| D-C4 | Transcript bị Claude Code xoá (~30 ngày): giữ dòng (tiêu đề, ngày) mờ "đã bị xoá" hay bỏ | Giữ, không mở được; ★/nhãn còn |
| D-C5 | Xoá conversation | Không làm, chỉ "Ẩn" (Claude Code không có lệnh xoá một conversation) |
### Kỹ thuật
| # | Câu hỏi | Khuyến nghị |
|---|---|---|
| D-T1 | Index conversation lưu trong SQLite (tăng dần theo byte) hay chỉ RAM | SQLite: mở trang tức thì, tìm kiếm được |
| D-C3 | Markdown trong câu trả lời: chữ thuần + khối code, hay renderer Markdown đầy đủ (tự viết, an toàn với Lit) | Chữ thuần + khối code + `inline code` ở Phase 2; đầy đủ để sau |
| D-C6 | Tìm kiếm không phân biệt dấu tiếng Việt | Có (lưu thêm cột đã bỏ dấu) |
| D-T2 | Terminal: PowerShell (như nay) hay Windows Terminal (tab) | Cài đặt trong `app_settings`, mặc định PowerShell |
| D-T3 | Làm mới danh sách: khi quay lại tab + mỗi 30 s, hay theo dõi file (fs.watch) | Quay lại tab + 30 s (đơn giản, đủ) |

## 7. Lộ trình
| Phase | Nội dung | Xong khi |
|---|---|---|
| 0 | §3 | check xanh, UI giống hệt, import đúng trên bản copy |
| 1 | §4 + mở terminal kiểm khoá switch | thêm/sửa/xoá/mở; test UI 4 độ rộng; mở terminal thật trên sandbox |
| 2a | Index + danh sách + tìm + ★/ẩn + Tiếp tục/Mở bản sao | fixture transcript 2.1.302 (tạo bằng `test:real-claude`, không lấy từ máy chủ dự án); test 500 file / file 50 MB |
| 2b | Xem nội dung (lượt, phân trang từ cuối) | file 54 MB mở < 1 s lần đầu, < 100 ms lần sau |
Mỗi phase: code → `npm run check` → xem ảnh → docs → báo cáo → chủ dự án duyệt.

## 8. Rủi ro
| Rủi ro | Giảm thiểu |
|---|---|
| `node:sqlite` experimental đổi API | Một wrapper; test repository trên DB thật trong thư mục tạm |
| Định dạng transcript đổi (`ai-title`, `last-prompt` không có tài liệu) | Đọc trong ACL, ưu tiên tiêu đề có fallback, fixture theo version, probe báo; không hiện số sai |
| Transcript chứa bí mật (output lệnh, env) | Không hiện kết quả tool; API chỉ sau đăng nhập passkey; không ghi nội dung vào DB ngoài tiêu đề/prompt |
| Hai tiến trình resume cùng conversation | D-C2 |
| Server + CLI cùng ghi DB | WAL + `busy_timeout`, transaction ngắn |
| DB hỏng | Lỗi rõ; JSON cũ còn; journal/khoá/passkey không phụ thuộc DB; bảng `conversations` dựng lại được |
