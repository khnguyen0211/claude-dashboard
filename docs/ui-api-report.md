# UI / API Report — Claude Account Dashboard

> [!NOTE] Mục tiêu: Review toàn bộ UI → API → Phụ thuộc Claude để làm nền cho việc enhance UI.
> Data source: đọc trực tiếp controllers, use cases, frontend data classes. Không có prose — chỉ có bảng + bullet.

---

## PHẦN A — Overview Tables (nhóm theo Page)

### Page 1 · Home `/` (public — chưa đăng nhập)

| Component | API | Phụ thuộc Claude? |
|---|---|---|
| Auth status banner | `GET /api/auth/status` | ❌ Không |
| Nút Đăng nhập (passkey) | `POST /api/auth/login/options` → `POST /api/auth/login/verify` | ❌ Không |
| Nút Đăng ký lần đầu (setup code) | `POST /api/auth/register/options` → `POST /api/auth/register/verify` | ❌ Không |
| Nút Khoá màn hình (đã đăng nhập) | `POST /api/auth/logout` | ❌ Không |

---

### Page 2 · Dashboard (Accounts) `/manage/`

| Component | API | Phụ thuộc Claude? |
|---|---|---|
| Danh sách tài khoản | `GET /api/accounts` | ✅ Đọc file `~/.claude.json`, `~/.claude-<id>/.credentials.json` |
| Badge trạng thái tương thích | `GET /api/system/compatibility` | ✅ Chạy `claude agents --json` |
| Panel Giới hạn sử dụng (Usage Limits) | `GET /api/accounts/:id/limits[?fresh=1]` | ✅ Chạy `claude -p "/usage"` (Haiku) |
| Last-known limits (dimmed) | `GET /api/accounts/limits/latest` | ❌ Không — đọc cache SQLite |
| Panel Token Usage (active account) | `GET /api/accounts/:id/usage` | ✅ Đọc `~/.claude/projects/**/*.jsonl` |
| Nút ↻ Làm mới | Gọi lại `/limits?fresh=1` + `/usage` | ✅ (gọi lại 2 API trên) |
| Danh sách Memory Shares (Projects panel) | `GET /api/memory-shares` | ✅ Đọc folder `~/.claude/projects/` |
| Nút Switch tài khoản (preview) | `GET /api/accounts/:id/switch-preview` | ❌ Không — list process OS |
| Nút Switch tài khoản (execute) | `POST /api/accounts/:id/switch` | ✅ Kill Claude processes; move token files |
| Nút Bắt đầu phiên (Activate) | `POST /api/accounts/:id/activate` | ✅ Chạy `claude -p "Hi"` (Haiku) |
| Nút Open Claude / Resume a session | `POST /api/folders/open` | ✅ Hỏi thư mục + account, rồi mở terminal với `claude --dangerously-skip-permissions` |
| Popup Connect Account (thêm tài khoản) — bắt đầu draft | `POST /api/accounts` | ❌ Không |
| Popup Connect Account — login | `POST /api/accounts/:id/login` + `GET /api/accounts/:id/login` + `POST /api/accounts/:id/login/code` + `POST /api/accounts/:id/login/cancel` | ✅ Chạy `claude auth login` |
| Popup Connect Account — commit/discard | `POST /api/accounts/:id/commit` / `POST /api/accounts/:id/discard` | ❌ Không |
| Nút Xoá tài khoản | `POST /api/accounts/:id/delete` | ❌ Không (Windows Hello step-up) |
| Nút Logout | `POST /api/accounts/:id/logout` | ✅ Chạy `claude auth logout` |
| Status realtime (polling) | `GET /api/accounts/:id/status` | ✅ Đọc file credentials |

---

### Page 3 · Projects `/manage/projects/`

| Component | API | Phụ thuộc Claude? |
|---|---|---|
| Danh sách projects | `GET /api/projects` | ❌ Không — SQLite only |
| Dấu chấm "đang chạy" (running dots) | `GET /api/projects/running` | ❌ Không — list OS processes |
| Banner account + last known limits | `GET /api/accounts` + `GET /api/accounts/limits/latest` | ✅ Đọc `~/.claude.json` (accounts) |
| Nút Thêm project — chọn folder (dialog) | `POST /api/projects/pick-folder` | ❌ Không — Windows folder dialog |
| Nút Thêm project — inspect path | `POST /api/projects/inspect` | ❌ Không — filesystem + git check |
| Nút Thêm project — suggestions | `GET /api/projects/suggestions` | ✅ Đọc `~/.claude/projects/` directory |
| Nút Thêm project — lưu | `POST /api/projects` | ❌ Không — SQLite |
| Nút Sửa project | `POST /api/projects/:id/update` | ❌ Không — SQLite |
| Nút Xoá project | `POST /api/projects/:id/remove` | ❌ Không — SQLite |
| Settings dialog (terminal app, etc.) | `GET /api/settings` / `POST /api/settings` | ❌ Không — SQLite |

---

### Page 4 · Project Detail `/manage/projects/detail/?id=`

#### Tab: Conversations

| Component | API | Phụ thuộc Claude? |
|---|---|---|
| Danh sách conversations (list) | `GET /api/projects/:id/conversations[?q=&starred=&running=]` | ✅ Đọc `.jsonl` transcripts (index) |
| Nội dung conversation (turns) | `GET /api/projects/:id/conversations/:sid[?before=N]` | ✅ Đọc `.jsonl` transcript file |
| Mark ★ / ẩn | `POST /api/projects/:id/conversations/:sid/mark` | ❌ Không — SQLite marks |
| Nút Resume / Fork session | `POST /api/projects/:id/launch` | ✅ Mở terminal với `claude --resume` / `--fork-session` |
| Popup "đang chạy ở nơi khác" | (UI xử lý `CONVERSATION_RUNNING` error từ `/launch`) | — |

#### Tab: Source (File Explorer)

| Component | API | Phụ thuộc Claude? |
|---|---|---|
| Cây thư mục (tree) | `GET /api/projects/:id/tree?dir=` | ❌ Không — filesystem read |
| Nội dung file | `GET /api/projects/:id/file?path=` | ❌ Không — filesystem read |
| Mở VS Code / Explorer | `POST /api/projects/:id/open` | ❌ Không — spawn editor/explorer |

#### Tab: Harness (Claude context)

| Component | API | Phụ thuộc Claude? |
|---|---|---|
| Danh sách files Claude đọc | `GET /api/projects/:id/tree?dir=` (root, trả về `claude` field) | ✅ Đọc `.claude/settings.local.json` để biết context |
| File viewer (same as Source) | `GET /api/projects/:id/file?path=` | ❌ Không |

#### Memory Sharing (modal từ Dashboard, áp dụng cho project cụ thể)

| Component | API | Phụ thuộc Claude? |
|---|---|---|
| Xem trạng thái memory share | `POST /api/memory-shares/status` | ❌ Không — đọc file `.claude/settings.local.json` |
| Bật memory share | `POST /api/memory-shares/enable` | ✅ Ghi `autoMemoryDirectory` vào `settings.local.json` → Claude đọc |
| Tắt memory share | `POST /api/memory-shares/disable` | ✅ Xoá `autoMemoryDirectory` khỏi `settings.local.json` |

---

## PHẦN B — Chi tiết Algorithm từng API (step-by-step)

---

### AUTH APIs (Public — không cần session)

#### `GET /api/auth/status`
- Đọc session cookie
- Kiểm tra: `registered = có passkey trong DB không`, `authenticated = session còn hiệu lực không`
- Return `{ registered: boolean; authenticated: boolean }`

#### `POST /api/auth/login/options` → `POST /api/auth/login/verify`
- **options**: Tạo `PublicKeyCredentialRequestOptions` (WebAuthn challenge), lưu challenge vào session
- **verify**: Nhận assertion từ browser (Windows Hello), xác thực chữ ký với stored public key
- Nếu pass: tạo session cookie `HttpOnly + SameSite=Strict`, idle 30min, max 8hr
- Return `{ ok: true }`

#### `POST /api/auth/register/options` → `POST /api/auth/register/verify`
- **options**: Nhận `setupCode` từ user → server xác minh code (dùng 1 lần) → tạo `PublicKeyCredentialCreationOptions`
- **verify**: Nhận attestation từ browser → lưu public key + credential ID vào SQLite
- Return `{ ok: true }`

#### `POST /api/auth/logout` (lock screen)
- Xoá/expire session cookie
- Return `{ ok: true }`

#### `POST /api/auth/step-up/options`
- Tạo WebAuthn challenge gắn với `action + accountId` (dùng cho delete / memory enable/disable)
- Challenge được embed vào response, browser dùng để ký
- Không verify ở đây — verify xảy ra ở endpoint mục tiêu (delete / memory)

---

### ACCOUNT APIs

#### `GET /api/accounts`
- **Step 1**: Đọc `~/.claude.json` → lấy `oauthAccount` (active account)
- **Step 2**: Scan thư mục vault (`~/.claude-<id>/`) → mỗi folder là 1 account saved
- **Step 3**: Đọc `.credentials.json` trong mỗi vault → lấy `email`, `expiry`
- **Step 4**: Build `AccountView` với: `id`, `email`, `state` (`active | inactive | draft | ...`), `allowedActions`
- **Step 5**: Sort: active first, rồi alphabetical
- Return `AccountView[]`

#### `GET /api/accounts/:id/status`
- Tương tự `GET /api/accounts` nhưng chỉ 1 account
- Dùng cho polling realtime sau switch/login

#### `POST /api/accounts` (startDraft)
- Tạo account object tạm với `draft: true` trong memory
- Generate UUID làm `id`
- Return `{ id: string }` → frontend dùng để navigate login flow

#### `POST /api/accounts/:id/commit`
- Gọi `connect.commit(id)` → persist draft account vào SQLite
- Kiểm tra credentials tồn tại (account đã login xong)
- Return `AccountView` final

#### `POST /api/accounts/:id/discard`
- Xoá draft khỏi memory
- Return `{ ok: true }`

#### `POST /api/accounts/:id/delete`
- **Step 1**: Nhận `assertion` → `stepUp.verify(assertion, "delete:<id>")` → Windows Hello
- **Step 2**: Nếu `deleteDir: true` → xoá vault directory `~/.claude-<id>/`
- **Step 3**: Xoá account record khỏi SQLite
- Không phụ thuộc Claude CLI

#### `GET /api/accounts/:id/limits[?fresh=1]`
- **Step 1**: Kiểm tra cache SQLite (TTL ~90s); nếu còn hạn và không có `?fresh=1` → return cache
- **Step 2**: Chạy `claude -p "/usage"` với `CLAUDE_CONFIG_DIR=<envConfigDir>` (account env)
  - Model: Haiku (0 actual token cost ngoài prompt)
  - Parse JSON output từ claude
- **Step 3**: Lưu kết quả vào `UsageLimitHistory` (SQLite) với timestamp
- **Step 4**: Return `UsageLimitsReport { limits[], fetchedAt, error? }`

#### `GET /api/accounts/limits/latest`
- Đọc `UsageLimitHistory.latest()` từ SQLite
- Return `Record<accountId, LimitsReading>` — không gọi claude

#### `GET /api/accounts/:id/limits/history`
- `assertAllowed(state, 'readLimits')`, đọc `UsageLimitHistory.since()` 7 ngày từ SQLite (biểu đồ của "Quản trị")
- Return `LimitsReading[]`, cũ trước — không gọi claude

#### `GET /api/accounts/:id/usage`
- **Step 1**: Xác định `projectsDir` = `~/.claude/projects/` (active account only — transcripts không có account tag)
- **Step 2**: `assertAllowed(state, 'readTokenUsage')` — chỉ active account mới có transcripts
- **Step 3**: Scan toàn bộ `*.jsonl` files trong `projectsDir`
- **Step 4**: Parse từng file: lấy `usage` field trong mỗi turn (input_tokens, output_tokens, cache_tokens)
- **Step 5**: `summarizeUsage()` → tổng hợp theo: today, last 7 days, last 30 days, by model
- Return `TokenUsageSummary`

#### `GET /api/accounts/:id/switch-preview`
- **Step 1**: Tìm account trong registry
- **Step 2**: Nếu đã active → return `{ alreadyActive: true, sessions: [] }`
- **Step 3**: `assertTokensMovable()` → kiểm tra format token file tương thích
- **Step 4**: `sessions.list()` → list OS processes có tên `claude` / `node` running `claude`
- Return `SwitchPreview { targetId, alreadyActive, sessions: [{ pid, name }] }`

#### `POST /api/accounts/:id/switch`
- **Step 1**: Nhận `{ confirmedPids: number[] }`
- **Step 2**: `lock.acquire("switch to <id>")` → machine lock (block terminal open, other switch)
- **Step 3**: `sessions.list()` → list lại current sessions
  - Nếu sessions thay đổi so với `confirmedPids` → throw `SESSIONS_CHANGED` (409)
- **Step 4**: `sessions.stop(sessions)` → kill processes by PID
- **Step 5**: `legacy.mergePending()` → merge vault folders format cũ (nếu có)
- **Step 6**: Journal `begin<SwitchRecord>` → ghi điểm recover vào SQLite
- **Step 7**: Run saga `TOKEN_MOVE_STEPS` (journaled, all-or-nothing):
  - Backup `~/.claude.json` live state
  - Copy token từ vault của target account → `~/.claude.json`
  - Xoá token cũ
  - Verify integrity
- **Step 8**: `lock.release()`
- **Step 9**: Publish `AccountSwitched` event
- Return `SwitchResult { changed, from, to, stopped }`

#### `POST /api/accounts/:id/activate`
- **Step 1**: `assertAllowed(state, 'activate')`
- **Step 2**: Chạy `claude -p "Hi"` với env account đó
  - Mục đích: warm up session, verify account còn active
- **Step 3**: Parse response; lưu activation record
- Return `Activation { ...}`

#### `POST /api/folders/open`
- **Step 1**: Kiểm thư mục (`ProjectFolders.inspect`): từ chối home, thư mục chứa home, cả ổ đĩa, thư mục không có
- **Step 2**: Account (`LaunchAccounts.resolve`): của máy, hoặc account khác chạy song song
- **Step 3**: `lock.holder()` → từ chối nếu đang switch
- **Step 4**: `terminal.open`: `new` → conversation mới; `choose` → `claude --resume` (picker của Claude Code)
- Return `OpenFolderResult { cwd, accountEmail }`

#### Login flow: `POST /api/accounts/:id/login`
- **Step 1**: `assertAllowed(state, 'login')`
- **Step 2**: Start `ClaudeLogins.start(target, email)`:
  - Spawn `claude auth login` (hoặc `claude auth login --email <email>`)
  - Process chạy nền, đợi OAuth redirect
- Return `LoginView { status: 'pending' | 'waiting-code' | 'done' | 'error', url? }`

#### `GET /api/accounts/:id/login` (poll status)
- Đọc trạng thái hiện tại của login process đang chạy
- Return `LoginView`

#### `POST /api/accounts/:id/login/code`
- Nhận `{ code }` từ user
- Submit code vào stdin của `claude auth login` process đang chờ
- Return `LoginView`

#### `POST /api/accounts/:id/login/cancel`
- Kill `claude auth login` process
- Return `{ status: 'idle' }`

#### `POST /api/accounts/:id/logout`
- **Step 1**: `assertAllowed(state, 'logout')`
- **Step 2**: Chạy `claude auth logout` với `CLAUDE_CONFIG_DIR=<envConfigDir>`
- **Step 3**: Publish `AccountLoggedOut` event
- Return `{ message: string }` (claude's output)

---

### SYSTEM APIs

#### `GET /api/system/compatibility`
- **Step 1**: Chạy `claude agents --json`
- **Step 2**: Parse JSON → lấy version, list available agents
- **Step 3**: Xác định `compatible: boolean` dựa trên format token files (nếu claude đổi cách lưu token → incompatible)
- Return `CompatibilityView { compatible, claudeVersion, ... }`

---

### PROJECT APIs

#### `GET /api/projects`
- Đọc `projects` table trong SQLite
- Return `ProjectView[]` (không gọi claude, không đọc filesystem)

#### `GET /api/projects/running`
- List OS processes
- Filter: processes có working dir trùng với project paths trong DB
- Return `Record<projectId, pid>` — `{ "<id>": 1234 }`

#### `POST /api/projects/pick-folder`
- Gọi Windows `SHBrowseForFolder` API (native folder picker dialog)
- Return `{ path: string | null }`

#### `POST /api/projects/inspect`
- **Step 1**: Kiểm tra `path` tồn tại trên filesystem
- **Step 2**: Kiểm tra `path` có `.git/` → `isGit: boolean`
- **Step 3**: Kiểm tra `.claude/` folder → `hasClaude: boolean`
- Return `PathInspection { exists, isGit, hasClaude }`

#### `GET /api/projects/suggestions`
- Scan `~/.claude/projects/` directory
- Mỗi folder trong đó là 1 project Claude từng chạy
- Normalize paths, loại bỏ trùng lặp
- Return `FolderSuggestion[]` (path + name)

#### `POST /api/projects` (add)
- Validate `input.path` tồn tại
- Insert vào SQLite `projects` table
- Return `ProjectView`

#### `POST /api/projects/:id/update`
- Update record trong SQLite
- Return `ProjectView`

#### `POST /api/projects/:id/remove`
- Delete record khỏi SQLite
- Return `{ ok: true }`

#### `POST /api/projects/:id/launch`
- **Step 1**: `projects.findById(id)` → kiểm tra project tồn tại
- **Step 2**: `assertProjectAllowed(state, 'launch')` → folder còn tồn tại không
- **Step 3**: `owner()` → lấy active account (phải có account đang login)
- **Step 4**: `lock.holder()` → từ chối nếu đang switch
- **Step 5**: Xác định conversation & mode:
  - `new`: generate `sessionId` = UUID, cwd = project path
  - `resume`: tìm conversation trong index, mode = `resume` hoặc nếu đang running thì hỏi `ifRunning`
  - `fork`: copy session → `copyId` = UUID mới; cwd = conversation's homeCwd (nếu còn tồn tại)
- **Step 6**: `launcher.open(...)`:
  - `resume` → `claude --resume <sessionId>`
  - `new` → `claude --session-id <newId>`
  - `fork` → `claude --fork-session <originalId> --session-id <copyId>`
- **Step 7**: `launches.record(...)` → lưu vào SQLite launch log
- **Step 8**: Publish `ProjectLaunched` event
- Return `LaunchResult { mode, sessionId, cwd, terminal, accountEmail, forkedFrom }`

#### `GET /api/projects/:id/tree?dir=`
- **Step 1**: Resolve path = `project.path + "/" + dir`
- **Step 2**: `readdir()` → list files/folders in dir
- **Step 3**: Nếu `dir === ""` (root): đọc `.claude/settings.local.json` + `CLAUDE.md` → trả về `claude` field
- **Step 4**: Truncate nếu > 500 entries
- Return `ProjectDirView { entries[], truncated, claude? }`

#### `GET /api/projects/:id/file?path=`
- Validate path nằm trong project folder (no path traversal)
- Đọc file content
- Detect ngôn ngữ từ extension → `language` field
- Return `ProjectFileView { content, language, size }`

#### `POST /api/projects/:id/open`
- Nhận `{ path, app }` — `app` ∈ `{ code, explorer }`
- `code`: spawn `code <path>`
- `explorer`: spawn `explorer <path>`
- Return `{ ok: true }`

---

### CONVERSATION APIs

#### `GET /api/projects/:id/conversations[?q=&starred=&running=]`
- **Step 1**: Validate project tồn tại + `assertProjectAllowed('viewConversations')`
- **Step 2**: `indexer.refresh(project.id)` → background task đọc `.jsonl` files mới (nếu có)
- **Step 3**: `index.under(folderKey, search)` → lấy conversations từ index SQLite theo prefix path
- **Step 4**: Filter ownership: conversation thuộc project nào sâu nhất (nested projects)
- **Step 5**: Apply filters: `q` (search title/content), `starred`, `running`
- **Step 6**: Build `ConversationView` mỗi item:
  - `state` từ `conversationState()` (domain function)
  - `allowedActions` = `{ resume, fork, ... }`
  - `running` = check OS process list
  - `starred/hidden` = từ SQLite marks
  - `lastLaunch` = từ SQLite launch log
- **Step 7**: Trả kèm `indexing: boolean` (true nếu indexer vẫn đang chạy)
- Return `ConversationListView { items[], indexing }`

#### `GET /api/projects/:id/conversations/:sid[?before=N]`
- **Step 1**: `index.get(sessionId)` → tìm trong index
- **Step 2**: Validate `belongs(project, row)` → conversation đúng project
- **Step 3**: Kiểm tra `readable` (format biết đọc không)
- **Step 4**: `transcripts.readPage(file, before, PAGE_SIZE)` → đọc `.jsonl` file:
  - Parse từng dòng JSON
  - Chỉ lấy active branch (bỏ forked-away turns)
  - Lấy `PAGE_SIZE` turns cuối (hoặc trước `before`)
- **Step 5**: `foldTurns(facts)` → merge assistant chunks thành 1 turn, extract tool calls
- Return `TurnPageView { turns[], total, hasMore }`

#### `POST /api/projects/:id/conversations/:sid/mark`
- Nhận `{ starred?: boolean, hidden?: boolean }`
- Update `conversation_marks` table trong SQLite
- Return `ConversationView` (updated)

---

### SETTINGS APIs

#### `GET /api/settings`
- Đọc `settings` table từ SQLite
- Return `Settings { terminal: 'wt' | 'powershell', ... }`

#### `POST /api/settings`
- Validate `changes` (Partial\<Settings\>)
- Merge + update SQLite
- Return `Settings` (full, updated)

---

### MEMORY SHARE APIs

#### `GET /api/memory-shares`
- `ProjectMemory.listKnown()`:
  - **Step 1**: `registry.list()` → lấy các folders đã bật từ SQLite registry
  - **Step 2**: `files.launchedFolders()` → lấy folders từ Claude's `~/.claude/projects/` (từng mở)
  - **Step 3**: Deduplicate theo `status.id` (canonical path key)
  - **Step 4**: Mỗi folder: đọc `.claude/settings.local.json` → `autoMemoryDirectory` field
  - **Step 5**: Split thành `enabled[]` + `suggestions[]`
- Return `KnownProjects { enabled: ProjectMemoryStatus[]; suggestions: string[] }`

#### `POST /api/memory-shares/status`
- Nhận `{ path }` → `files.locate(path)` → normalize path
- Đọc `<root>/.claude/settings.local.json`
- Kiểm tra `autoMemoryDirectory` field
- Return `ProjectMemoryStatus { enabled, root, id, ... }`

#### `POST /api/memory-shares/enable`
- **Step 1**: Nhận `{ path, assertion }`
- **Step 2**: `files.locate(path)` → normalize
- **Step 3**: `files.status(root, owner)` → lấy `id` cho step-up
- **Step 4**: `stepUp.verify(assertion, "memory-enable:<id>")` → Windows Hello
- **Step 5**: `files.enable(root, owner)`:
  - Tạo `<root>/.claude/settings.local.json` nếu chưa có
  - Set `autoMemoryDirectory` = shared memory folder path
- **Step 6**: `registry.add(root)` → lưu vào SQLite registry
- **Step 7**: Publish `ProjectMemoryChanged` event
- Return `ProjectMemoryEnabled { enabled: true, root, ... }`

#### `POST /api/memory-shares/disable`
- **Step 1**: Nhận `{ path, assertion }`
- **Step 2**: `files.status()` → kiểm tra đang enabled (từ chối trước khi hỏi Windows Hello)
- **Step 3**: `stepUp.verify(assertion, "memory-disable:<id>")` → Windows Hello
- **Step 4**: `files.disable(root)` → xoá `autoMemoryDirectory` khỏi `settings.local.json`
- **Step 5**: `registry.remove(root)` → xoá khỏi SQLite registry
- **Step 6**: Publish `ProjectMemoryChanged` event
- Return `ProjectMemoryStatus { enabled: false, ... }`

---

## PHẦN C — Summary Map (Claude Dependency)

```
PHỤ THUỘC TRỰC TIẾP VÀO CLAUDE CLI (spawn process):
  /api/accounts/:id/limits        → claude -p "/usage" (Haiku)
  /api/accounts/:id/activate      → claude -p "Hi" (Haiku)  
  /api/accounts/:id/terminal      → claude --dangerously-skip-permissions / --continue
  /api/accounts/:id/login (POST)  → claude auth login
  /api/accounts/:id/logout        → claude auth logout
  /api/projects/:id/launch        → claude --session-id / --resume / --fork-session
  /api/system/compatibility       → claude agents --json

ĐỌC FILES CỦA CLAUDE (không spawn):
  /api/accounts                   → ~/.claude.json, ~/.claude-<id>/.credentials.json
  /api/accounts/:id/usage         → ~/.claude/projects/**/*.jsonl
  /api/projects/suggestions       → ~/.claude/projects/ (directory listing)
  /api/projects/:id/conversations → transcript .jsonl index (SQLite + file read)
  /api/projects/:id/conversations/:sid → transcript .jsonl file read
  /api/projects/:id/tree (root)   → .claude/settings.local.json (project context)
  /api/memory-shares              → ~/.claude/projects/ + .claude/settings.local.json
  /api/memory-shares/status       → .claude/settings.local.json

WRITE SANG FILES CỦA CLAUDE:
  /api/memory-shares/enable       → ghi autoMemoryDirectory vào .claude/settings.local.json
  /api/memory-shares/disable      → xoá autoMemoryDirectory khỏi .claude/settings.local.json
  /api/accounts/:id/switch        → move token files ~/.claude.json (journaled saga)

HOÀN TOÀN KHÔNG PHỤ THUỘC CLAUDE:
  Tất cả /api/auth/*
  GET/POST /api/settings
  GET /api/projects (list)
  POST /api/projects (add/update/remove)
  POST /api/projects/pick-folder
  POST /api/projects/inspect
  GET /api/projects/running        (OS process list only)
  GET /api/projects/:id/tree       (filesystem, non-root dirs)
  GET /api/projects/:id/file       (filesystem)
  POST /api/projects/:id/open      (spawn code/explorer)
  POST /api/projects/:id/conversations/:sid/mark  (SQLite only)
  GET /api/accounts/limits/latest  (SQLite cache)
  GET /api/accounts/:id/switch-preview  (OS process list)
  POST /api/accounts/:id/commit/discard (SQLite)
  POST /api/accounts/:id/delete    (filesystem + SQLite)
```

---

> [!TIP] **Gợi ý cho UI Enhancement**
> - Các API không phụ thuộc Claude → có thể enhance UI thoải mái, response nhanh (<50ms từ SQLite)
> - Các API spawn Claude process → cần loading states rõ ràng (có thể mất 2-10s)
> - `/api/accounts/:id/limits` có TTL 90s cache → nút ↻ mới thật sự fresh, cần visual feedback
> - `/api/projects/:id/conversations` trả `indexing: true` khi đang đọc transcripts → cần polling UI (hiện đã implement 1500ms poll)
