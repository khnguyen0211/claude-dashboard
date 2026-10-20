# Plan 04 — Backend: kiến trúc + task (SQLite · Projects · Conversations)

> Viết 18/10/2026 · Claude Code 2.1.302 · Node 24.13.0 · SQLite 3.50.4 (`node:sqlite`).
> Sản phẩm, quyết định: `plans/03-project-management.md` §6 + `docs/decisions.md` #34–39 (chủ dự án chấp nhận hết).
> Phạm vi: **backend + DB**. Giao diện chờ chủ dự án review mockup (`mockups/project-management-v2.html`); plan này chỉ
> định nghĩa **hợp đồng API** cho giao diện dùng sau.
> Trạng thái: **Phase 0 + 1 xong** (18/10/2026, lô A + B). Khác plan một chút: số `/usage` lần trước là
> `AccountUsage.lastKnownLimits()` (không phải `AccountQueries`); các store JSON bị gỡ, phần đọc file cũ cho bước chuyển
> nằm ở `sqlite/legacy-json-state.ts`; cài đặt có use case `ManageSettings`. Phase 1 xong (20/10/2026, lô C + D + UI-1: trang `/manage/projects/`). **Phase 2 (lô E + F) được thay bằng
> `plans/05-conversations-implementation.md`** (20/10/2026: kế hoạch triển khai chi tiết, theo UI v4 3 tab, thêm lô G giao diện).

## 0. Tóm tắt
- 3 bounded context: **accounts** (đã có, chỉ đổi kho lưu), **projects** (mới), **conversations** (mới, đọc transcript).
- Ports & Adapters giữ nguyên: thêm port mới ở `application/ports`, adapter SQLite ở `infrastructure/persistence/sqlite`,
  hiểu biết về transcript ở ACL `infrastructure/claude-code/conversations`. Use case account **không sửa** (trừ ghi
  lịch sử `/usage` và kiểm khoá khi mở terminal).
- 44 task (Phase 0: 14 · Phase 1: 14 · Phase 2: 16) + 4 task cổng UI/UX (§3.4), nhiều nhánh làm song song; đường găng: DB nền → repositories → composition → projects API → conversations API.

---

## 1. Kiến trúc

### 1.1 Tầng và module mới
```
interfaces/http/controllers   + project-routes.ts  + conversation-routes.ts  + settings-routes.ts
                              ~ account-routes.ts (GET /api/accounts/limits/latest)
                              ~ project-memory-routes.ts → /api/memory-shares/*  (hành vi giữ nguyên)
application/projects          ProjectQueries · AddProject · UpdateProject · RemoveProject · LaunchProject
application/conversations     ConversationIndexer · ConversationQueries · MarkConversation
application/accounts          ~ AccountUsage (ghi UsageLimitHistory) · ~ AccountSessionActions (kiểm khoá)
application/ports             + project-repository · project-folders · launch-log · terminal-launcher (LaunchSpec)
                              + conversation-index · conversation-marks · transcript-store · running-sessions
                              + usage-limit-history · app-settings
domain/project                Project · ProjectState · ProjectPolicy · project-rules (tên, màu)
domain/conversation           ConversationSummary · fold facts → summary · title priority · Turn · search-text
infrastructure/persistence/sqlite   sqlite-database · migrations · json-to-sqlite-import · 1 adapter / bảng
infrastructure/claude-code/conversations   transcript-line-parser · transcript-incremental-reader · transcript-turn-reader
                                           fs-transcript-store (liệt kê file theo slug)
infrastructure/claude-code    ~ claude-terminal-launcher (LaunchSpec, Windows Terminal) · ~ compatibility-probe (transcript)
infrastructure/system         + fs-project-folders (thư mục, gốc git, nhánh đọc .git/HEAD, không chạy git)
composition                   ~ app-services (mở DB, dispose) · ~ startup (import JSON)
```
Luật mới trong `.dependency-cruiser.cjs`: thêm `sqlite` vào `IO_MODULES` (chỉ infrastructure được import `node:sqlite`).

### 1.2 Vòng đời DB
- `SqliteDatabase.open(file)` ở composition root (server **và** CLI), một instance mỗi tiến trình; `migrate()` ngay khi mở.
- `AppServices.dispose()` / `ServerApp.stop()` đóng DB — cần cho test Windows (file bị khoá thì không xoá được thư mục tạm).
- WAL: server + CLI cùng mở an toàn; mọi ghi là một câu lệnh hoặc `db.transaction(fn)` ngắn; `busy_timeout=5000`.
- Không có "unit of work" xuyên repository: ràng buộc chéo bảng dùng khoá ngoại (`ON DELETE CASCADE / SET NULL`).
- DB không mở được / schema mới hơn code (`user_version` > bản biết) → `APP_DB_UNAVAILABLE` rõ ràng, không bao giờ tạo DB rỗng đè lên.

### 1.3 Schema (migration v1 → v3)
```sql
-- v1 (Phase 0)
CREATE TABLE accounts (
  id TEXT PRIMARY KEY, vault_dir TEXT NOT NULL,       -- dạng "~/.claude-<id>" như accounts.json (không phụ thuộc home)
  draft INTEGER NOT NULL DEFAULT 0, account_uuid TEXT, email TEXT, display_name TEXT,
  organization_name TEXT, subscription_type TEXT, rate_limit_tier TEXT,
  position INTEGER NOT NULL, created_at TEXT);          -- created_at: lúc commit (account cũ: NULL)
CREATE UNIQUE INDEX accounts_uuid ON accounts(account_uuid) WHERE draft = 0 AND account_uuid IS NOT NULL;
CREATE TABLE activations (account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  at TEXT NOT NULL, model TEXT NOT NULL, reply TEXT NOT NULL);
CREATE TABLE usage_limit_readings (id INTEGER PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, read_at TEXT NOT NULL,
  kind TEXT NOT NULL, scope TEXT, label TEXT NOT NULL, percent REAL NOT NULL, resets_text TEXT, resets_at TEXT);
CREATE INDEX usage_limit_readings_account ON usage_limit_readings(account_id, read_at);
CREATE TABLE audit_events (id INTEGER PRIMARY KEY, at TEXT NOT NULL, pid INTEGER NOT NULL, type TEXT NOT NULL,
  account_id TEXT, project_id TEXT, payload TEXT NOT NULL);           -- không FK: nhật ký giữ cả khi đối tượng đã xoá
CREATE TABLE app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE memory_shares (path_key TEXT PRIMARY KEY, path TEXT NOT NULL, enabled_at TEXT);
-- v2 (Phase 1)
CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT NOT NULL, path_key TEXT NOT NULL UNIQUE,
  color TEXT NOT NULL, pinned INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE launches (id INTEGER PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
  session_id TEXT NOT NULL, mode TEXT NOT NULL, cwd TEXT NOT NULL, launched_at TEXT NOT NULL);
CREATE INDEX launches_project ON launches(project_id, launched_at);
CREATE INDEX launches_session ON launches(session_id, launched_at);
-- v3 (Phase 2)
CREATE TABLE conversations (session_id TEXT PRIMARY KEY, file_path TEXT NOT NULL,
  cwd TEXT, cwd_key TEXT, file_size INTEGER NOT NULL, file_mtime REAL NOT NULL, indexed_bytes INTEGER NOT NULL,
  format TEXT NOT NULL,                                  -- 'known' | 'unknown' (ACL không nhận ra) → không hiện số
  cc_version TEXT, git_branch TEXT, custom_title TEXT, ai_title TEXT, first_prompt TEXT, last_prompt TEXT,
  search_text TEXT NOT NULL DEFAULT '',                  -- tiêu đề + prompt, chữ thường, bỏ dấu (D-C6)
  started_at TEXT, last_activity_at TEXT, user_turns INTEGER NOT NULL DEFAULT 0, assistant_turns INTEGER NOT NULL DEFAULT 0,
  input_tokens INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0,
  cache_write_tokens INTEGER NOT NULL DEFAULT 0, cache_read_tokens INTEGER NOT NULL DEFAULT 0,
  models TEXT NOT NULL DEFAULT '[]', gone_at TEXT);
CREATE INDEX conversations_cwd ON conversations(cwd_key, last_activity_at);
CREATE TABLE conversation_marks (session_id TEXT PRIMARY KEY, starred INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0, label TEXT, updated_at TEXT NOT NULL);   -- không FK: index dựng lại được
```

### 1.4 Ports mới (application/ports)
```ts
interface ProjectRepository { findAll(): Project[]; findById(id): Project | null; findByPathKey(key): Project | null;
  save(p: Project): void; remove(id): void }
interface ProjectFolders {                       // thư mục trên đĩa (adapter: system + claude-code)
  inspect(path): { path; pathKey; exists; usable: true } | throws PROJECT_DIR_*;   // dùng lại assertUsableProjectDir
  gitInfo(path): { root: string | null; branch: string | null };                   // đọc .git, không chạy git
  launchedFolders(): string[];                                                     // thư mục Claude Code từng mở (đã có)
  exists(path): boolean }
interface LaunchLog { record(l: Launch): void; lastByProject(): Map<projectId, Launch>; lastBySession(ids): Map<sid, Launch> }
type LaunchSpec = { kind: 'new'; sessionId } | { kind: 'resume'; sessionId; fork: boolean } | { kind: 'login' }
interface TerminalLauncher { launch(target, spec: LaunchSpec, cwd): TerminalLaunch }        // thay TerminalMode
interface UsageLimitHistory { record(accountId, report): void; latest(): Map<accountId, UsageLimitsReport>; prune(before) }
interface AppSettings { get<K>(key: K): Settings[K]; set<K>(key: K, value: Settings[K]): void }   // Settings: terminal: 'powershell' | 'windows-terminal'
// Phase 2
interface TranscriptStore {                      // ACL: biết slug, thư mục projects/
  list(folderKeys: candidates): TranscriptFile[] /* {sessionId, file, size, mtime} */;
  readFacts(file, fromByte): { facts: TranscriptFact[]; endByte; format: 'known' | 'unknown' };  // đọc tăng dần
  readTurns(file, page: { before?: number; limit }): TurnPage }
interface ConversationIndex { upsert(s: ConversationSummary): void; get(sid); byFolders(keys, q?): ConversationSummary[];
  markGone(sids, at): void; knownFiles(): Map<file, {size, mtime, indexedBytes}> }
interface ConversationMarks { get(sids): Map<sid, Mark>; set(sid, patch): Mark }
interface RunningSessions { bySessionId(): Promise<Map<sid, ClaudeSession>> }               // ClaudeSessionManager.list + cache 5 s
```
`TranscriptFact` (kiểu ở port, sinh từ ACL, domain chỉ nhận dữ liệu thuần):
`customTitle | aiTitle | lastPrompt | userPrompt{text, at} | assistantText{msgId, text, at} | toolUse{msgId, name, brief, at}
| usage{key, model, tokens, at} | meta{cwd, gitBranch, version, at} | compact{at}` — mọi loại dòng khác bị bỏ qua.

### 1.5 Domain mới
- `Project` (immutable như `Account`): `id` (`p-` + 8 hex ngẫu nhiên), `name` (1–60 ký tự, trim), `path`, `color`
  (`PROJECT_COLORS`, 6 giá trị), `pinned`, `createdAt`, `updatedAt`. `ProjectState = 'ready' | 'missing'` tính từ `exists`.
- `ProjectPolicy`: `ready → launch, viewConversations, edit, remove` · `missing → edit, remove`. `assertAllowed` + `REFUSAL` như account.
- `ConversationSummary` + `foldFacts(summary, facts): ConversationSummary` (thuần, test bằng fixture): đếm lượt, giữ tiêu đề mới
  nhất mỗi loại, prompt đầu/cuối, giờ, token (dedupe theo key như usage), model.
- `conversationTitle(s)`: `custom > ai > lastPrompt > firstPrompt > null`. `searchText(...)`: chữ thường, bỏ dấu (dùng `text.ts` đã có).
- `owningProject(conversation.cwdKey, projects)`: project có `pathKey` **dài nhất** là tiền tố (`key === p` hoặc `key.startsWith(p + '/')`)
  → project lồng nhau không trùng conversation.
- `Turn`: `{ index, at, prompt, reply: string[], tools: {name, count, briefs[]}[], compacted }`.

### 1.6 Use cases
| Use case | Deps | Hành vi |
|---|---|---|
| `ProjectQueries.list()` | ProjectRepository, ProjectFolders, LaunchLog, ConversationIndex*, RunningSessions*, ConversationIndexer* | project + `state` + `allowedActions` + nhánh git + lần mở cuối (giờ, account) + (Phase 2) số conversation, conversation gần nhất, số đang chạy. Ghim trước, rồi lần mở cuối, rồi tên |
| `ProjectQueries.suggestions()` | ProjectFolders, ProjectRepository | thư mục Claude Code từng mở, chưa là project, còn tồn tại |
| `ProjectQueries.inspectPath(path)` | ProjectFolders, ProjectRepository | kiểm form: tồn tại, dùng được, đã thêm chưa, gốc git gợi ý, tên gợi ý |
| `AddProject` | ProjectRepository, ProjectFolders, events | kiểm → trùng `path_key` → `PROJECT_ALREADY_ADDED` → lưu → `ProjectAdded` |
| `UpdateProject` | same | đổi tên / màu / ghim / đường dẫn (kiểm lại + trùng) → `ProjectUpdated` |
| `RemoveProject` | ProjectRepository, events | chỉ xoá dòng (launches → SET NULL) → `ProjectRemoved` |
| `LaunchProject` | ProjectRepository, ProjectFolders, AccountReader, MachineLockPort, TerminalLauncher, LaunchLog, ConversationPicker, ConversationQueries*, RunningSessions*, AppSettings, events | §2.2 |
| `ConversationIndexer.refresh(projectIds)` | TranscriptStore, ConversationIndex, ProjectRepository | §2.3; một lượt chạy / lúc; báo tiến độ |
| `ConversationQueries.list(projectId, {q, filter})` | ConversationIndex, ConversationMarks, RunningSessions, LaunchLog, ProjectRepository | lọc theo project sở hữu, ẩn/★/đang chạy, tìm `search_text LIKE`, nhóm ngày làm ở UI |
| `ConversationQueries.read(projectId, sid, page)` | TranscriptStore, ConversationIndex | trang lượt từ cuối; conversation phải thuộc project (chặn đọc file bất kỳ) |
| `MarkConversation` | ConversationMarks, ConversationIndex | ★ / ẩn / nhãn (≤ 80 ký tự) |
| `AccountUsage.limits` (~) | + UsageLimitHistory | đọc thành công → `record` (chỉ khi khác lần trước) |
| `AccountQueries.latestLimits()` | UsageLimitHistory | số lần trước của mọi account (thay localStorage) |
| `AccountSessionActions.openTerminal` (~) | + MachineLockPort | từ chối khi đang switch (luật 1) |
`*` = Phase 2. `ConversationPicker` (Phase 1) = `pickLatestConversation` hiện có, bọc thành port; Phase 2 thay bằng index.

### 1.7 Sự kiện
`ProjectAdded`, `ProjectUpdated`, `ProjectRemoved` → audit. `ProjectLaunched` → **không** audit (đã có bảng `launches`).
`ConversationMarked` → không audit. `AccountConnected` (đã có) → set `created_at` làm trong `ConnectAccount.commit` (không qua event).

### 1.8 Lỗi mới (`error-codes.ts` → TypeScript bắt buộc câu tiếng Việt + HTTP status)
| Code | HTTP | Khi |
|---|---|---|
| `APP_DB_UNAVAILABLE` | 500 | không mở được DB / schema mới hơn code |
| `APP_DB_IMPORT_FAILED` | 500 | import JSON không khớp sau khi ghi (giữ JSON, không đổi tên) |
| `PROJECT_NOT_FOUND` | 404 | |
| `PROJECT_ALREADY_ADDED` | 409 | trùng thư mục (params: tên project đang có) |
| `PROJECT_NAME_INVALID` · `PROJECT_COLOR_INVALID` | 400 | |
| `NO_ACTIVE_ACCOUNT` | 409 | `~/.claude` chưa đăng nhập account nào |
| `CONVERSATION_NOT_FOUND` | 404 | không thuộc project / đã bị xoá |
| `CONVERSATION_RUNNING` | 409 | resume khi đang chạy, `details.session` để UI hỏi (D-C2) |
| `TRANSCRIPT_UNREADABLE` | 422 | ACL không nhận ra định dạng |
| `SETTING_INVALID` | 400 | |
Dùng lại: `PROJECT_DIR_*`, `WORK_DIR_NOT_FOUND`, `SWITCH_IN_PROGRESS`, `ACTION_NOT_ALLOWED`.

### 1.9 Hợp đồng API (cho UI sau này)
```
GET  /api/accounts/limits/latest                   { [accountId]: UsageLimitsReport }   (A2)
GET  /api/settings · POST /api/settings            { terminal: 'powershell' | 'windows-terminal' }
GET|POST /api/memory-shares[/status|/enable|/disable]   (đổi tên từ /api/projects*, body/hành vi giữ nguyên)
GET  /api/projects                                 ProjectView[]  (state, allowedActions, git, lastLaunch, conversations*)
GET  /api/projects/suggestions                     string[]
POST /api/projects/inspect      { path }           { path, exists, gitRoot, suggestedName, alreadyAdded }
POST /api/projects              { name, path, color, pinned }
POST /api/projects/:id/update   { name?, path?, color?, pinned? }
POST /api/projects/:id/remove
POST /api/projects/:id/launch   { mode: 'new'|'continue'|'resume'|'fork', sessionId?, ifRunning?: 'fork'|'open' }
GET  /api/projects/:id/conversations?q=&filter=all|starred|running|hidden   { items, indexing: {done, total} }
GET  /api/projects/:id/conversations/:sid?before=<turnIndex>                { summary, turns, hasMore }
POST /api/projects/:id/conversations/:sid/mark  { starred?, hidden?, label? }
```
Kiểu trả về khai báo ở port/use case, `web/shared/api-types.ts` re-export (một nguồn, như hiện tại).

---

## 2. Luồng chính

### 2.1 Khởi động (server và CLI)
```
resolveAppPaths → ensureStateMigrated (đã có) → SqliteDatabase.open + migrate
  → importJsonIfPresent (accounts, activations, audit, memory_shares) → recoverSwitch (journal file, đã có)
  → (server) passkeys.start, discardAll drafts, markVaultsOnboarded, warmUpTokenUsage, ConversationIndexer.refresh(all) nền
```

### 2.2 LaunchProject
```
project = repo.get(id) ; assertAllowed(state(project), 'launch')
account = reader.configOwner()            → id 'live' (không ai đăng nhập) ⇒ NO_ACTIVE_ACCOUNT
lock.holder() ⇒ SWITCH_IN_PROGRESS
spec, cwd:
  new      → { new, sessionId: randomUUID() }, cwd = project.path
  continue → sid = picker.latestWithReply(project)  ; có ⇒ như resume ; không ⇒ như new
  resume/fork (Phase 2) → s = conversations.get(project, sid) (thuộc project, chưa gone)
             running.has(sid) && !ifRunning ⇒ CONVERSATION_RUNNING{session}
             ifRunning='fork' ⇒ fork=true
             cwd = s.cwd (thư mục con nếu có) ; thư mục mất ⇒ WORK_DIR_NOT_FOUND
terminal = settings.terminal ; launcher.launch(target(account), spec, cwd)
launchLog.record({projectId, accountId, sessionId, mode, cwd, at}) ; events.publish(ProjectLaunched)
```

### 2.3 ConversationIndexer.refresh
```
folders = projects.map(p.pathKey)                              -- + tiền tố slug cho thư mục con
files   = transcriptStore.list(folders)                        -- stat, không đọc
for f in files:
  row = index.get(f.sessionId)
  unchanged (size, mtime)            → bỏ qua
  new | size < row.indexed_bytes      → facts = readFacts(f, 0)         ; summary = fold(empty, facts)
  grew                                → facts = readFacts(f, row.indexed_bytes) ; summary = fold(row, facts)
  index.upsert(summary{ indexed_bytes: endByte })               -- endByte dừng ở '\n' cuối (dòng dở để lần sau)
index.markGone(rows không còn file)
```
Chạy nền, tuần tự từng file, trả quyền cho event loop giữa các file; API list trả dữ liệu đã có + `indexing`.

### 2.4 Đọc lượt (TranscriptStore.readTurns)
Lần đầu mở file: quét một lần ghi vị trí byte của mỗi prompt người dùng (dòng `user` chuỗi, không `isMeta`) → LRU 8 file theo
(file, size, mtime). Trang: đọc đoạn byte giữa các mốc → parse → `Turn[]`. Trang mặc định 20 lượt từ cuối.

---

## 3. Task

Ký hiệu: **S** ≤ 0,5 ngày công agent · **M** ~1 · **L** ~2. "Xong khi" luôn gồm `npm run check:fast` xanh.

### Phase 0 — SQLite (không đổi gì người dùng thấy, trừ A2 ở API)
| ID | Task | Phụ thuộc | Cỡ | Xong khi |
|---|---|---|---|---|
| T0.1 | `SqliteDatabase` (open, PRAGMA, `transaction`, `close`), runner migration theo `user_version`, `--disable-warning` cho `npm test`, depcruise `IO_MODULES += sqlite` | — | S | test: mở/đóng, migration chạy 1 lần, transaction rollback, schema mới hơn ⇒ `APP_DB_UNAVAILABLE` |
| T0.2 | Migration v1 (6 bảng §1.3) | T0.1 | S | test schema + FK cascade |
| T0.3 | `Account.createdAt` (domain) + `SqliteAccountRepository` (thứ tự `position`, `vault_dir` dạng `~`, unique uuid) + `ConnectAccount.commit` set `createdAt` | T0.2 | M | **cùng một bộ test hợp đồng** chạy cho JSON repo và SQLite repo (đảm bảo thay thế được — L của SOLID) |
| T0.4 | `SqliteActivationRepository` | T0.2 | S | test hợp đồng chung |
| T0.5 | `SqliteAuditLog` (best effort, như cũ) | T0.2 | S | ghi lỗi không làm hỏng thao tác |
| T0.6 | `SqliteMemoryShareRegistry` (`ProjectRegistry`) | T0.2 | S | test hợp đồng chung |
| T0.7 | Port `AppSettings` + adapter (mặc định `powershell`) | T0.2 | S | giá trị lạ ⇒ `SETTING_INVALID` |
| T0.8 | Port `UsageLimitHistory` + adapter (ghi khi số đổi, `prune` > 30 ngày lúc khởi động) + `AccountUsage` ghi + `AccountQueries.latestLimits` | T0.3 | M | test: lỗi `/usage` không ghi; số trùng không ghi; xoá account xoá lịch sử |
| T0.9 | `json-to-sqlite-import` (4 file, transaction, so khớp, đổi tên `*.imported-into-app-db.json`; DB có dữ liệu ⇒ không ghi đè; file hỏng ⇒ dừng) | T0.3–T0.6 | M | test: mọi nhánh; chạy 2 lần không nhân đôi |
| T0.10 | Composition: mở DB, thay adapter, `dispose()`, startup gọi import; `test/support/sandbox.js` + `test-server.js` đóng DB | T0.3–T0.9 | M | toàn bộ characterization **không sửa** vẫn xanh |
| T0.11 | Route `GET /api/accounts/limits/latest` + `/api/settings` + characterization | T0.7, T0.8, T0.10 | S | |
| T0.12 | Gỡ `json-account-repository`, `json-activation-repository`, `json-project-registry`, `jsonl-audit-log` (+ test chỉ của chúng; test hợp đồng giữ cho SQLite) | T0.10 | S | quét code chết sạch |
| T0.13 | Kiểm chứng: `npm run check`, `compare-screenshots` giống hệt, import trên **bản copy** dữ liệu thật (sandbox `CAD_DATA_DIR`), CLI `claude-switch list` trên sandbox | T0.11, T0.12 | S | báo cáo + ảnh |
| T0.14 | Docs: README "Dữ liệu trên máy", `system-architecture` §5, `codebase-summary`, roadmap | T0.13 | S | test docs-trỏ-file xanh |

### Phase 1 — Projects
| ID | Task | Phụ thuộc | Cỡ | Xong khi |
|---|---|---|---|---|
| T1.1 | Domain `project/*` (Project, State, Policy, rules tên/màu) + lỗi mới + câu tiếng Việt + HTTP | — | M | unit test policy/rules |
| T1.2 | Migration v2 (`projects`, `launches`) | T0.2 | S | |
| T1.3 | `SqliteProjectRepository` | T1.1, T1.2 | S | test hợp đồng |
| T1.4 | `ProjectFolders` adapter (dùng lại `assertUsableProjectDir`, `findProjectRoot`, `launchedFolders`; nhánh từ `.git/HEAD`, cả worktree `gitdir:`) | T1.1 | M | test thư mục tạm: repo, worktree, detached HEAD, thư mục mất, đường dẫn có dấu / > 200 ký tự |
| T1.5 | `TerminalLauncher` dùng `LaunchSpec` (`--session-id`, `--resume`, `--fork-session`), chọn "conversation gần nhất" chuyển ra port `ConversationPicker`; trang Accounts giữ nguyên hành vi | — | M | test lệnh sinh ra: chỉ UUID hợp lệ, luôn `--dangerously-skip-permissions`, không text người dùng |
| T1.6 | Windows Terminal (`wt -d <cwd> …`) theo `AppSettings`; không có `wt` ⇒ rơi về PowerShell + log | T1.5, T0.7 | S | test lệnh; thử thật trên sandbox |
| T1.7 | `AccountSessionActions.openTerminal` kiểm khoá switch | T1.5 | S | test đỏ trước (đang thiếu), rồi sửa |
| T1.8 | `LaunchLog` port + adapter | T1.2 | S | |
| T1.9 | `ProjectQueries` (list, suggestions, inspectPath) + `AddProject` / `UpdateProject` / `RemoveProject` | T1.3, T1.4, T1.8 | M | unit test với port giả |
| T1.10 | `LaunchProject` (new, continue) | T1.5, T1.8, T1.9 | M | unit: không account, đang switch, missing, continue không có conversation ⇒ new |
| T1.11 | Sự kiện + audit + composition | T1.9, T1.10, T0.10 | S | |
| T1.12 | `project-routes.ts`; đổi `/api/projects*` (memory) → `/api/memory-shares/*`; `ApiClient` + kiểu (web chỉ phần hợp đồng, UI cũ của memory gọi route mới) | T1.11 | M | characterization mọi route; UI hiện có không đổi |
| T1.13 | Kiểm chứng thật: mở terminal (new/continue) trên sandbox, PowerShell + Windows Terminal | T1.12, T1.6 | S | báo cáo |
| T1.14 | Docs | T1.13 | S | |

### Phase 2 — Conversations
| ID | Task | Phụ thuộc | Cỡ | Xong khi |
|---|---|---|---|---|
| T2.1 | Fixture transcript **tạo bằng Claude thật trên sandbox** (`test/real-claude`, Haiku, vài cent): có `/rename`, tool, thư mục con, phiên chỉ chạy lệnh, compact (nếu tạo được); lưu `test/fixtures/claude-code/2.1.302/` | — | M | fixture không chứa dữ liệu của chủ máy |
| T2.2 | ACL `transcript-line-parser` (dòng → `TranscriptFact`), bỏ qua loại lạ; đo tỉ lệ nhận ra ⇒ `format` | T2.1 | M | test trên fixture |
| T2.3 | Domain `conversation/*`: `foldFacts`, tiêu đề, `searchText`, `owningProject`, `Turn` | — (kiểu fact ở port) | M | unit thuần, gộp tăng dần = gộp một lần |
| T2.4 | `transcript-incremental-reader` (đọc từ byte, dừng ở `\n` cuối, file nhỏ đi ⇒ từ 0) | T2.2 | M | test ghi nối thêm giữa hai lần đọc, dòng dở |
| T2.5 | Migration v3 + `SqliteConversationIndex` + `SqliteConversationMarks` | T0.2, T2.3 | M | test hợp đồng |
| T2.6 | `fs-transcript-store.list` (slug project + slug thư mục con, xác nhận bằng `cwd`) | T2.2 | S | slug cắt ngắn > 200 ký tự (đã có logic) |
| T2.7 | `ConversationIndexer` (§2.3, nền, tiến độ, gone) | T2.4, T2.5, T2.6, T1.3 | M | test: mới / lớn lên / nhỏ đi / mất / project lồng nhau |
| T2.8 | `RunningSessions` (cache 5 s trên `ClaudeSessionManager.list`) | — | S | |
| T2.9 | `ConversationQueries.list` + `MarkConversation`; `ProjectQueries.list` thêm số conversation / gần nhất / đang chạy; `ConversationPicker` chuyển sang index | T2.7, T2.8 | M | unit |
| T2.10 | `transcript-turn-reader` (mốc byte, LRU, trang từ cuối, ẩn thinking / kết quả tool / meta) + `ConversationQueries.read` (chặn sid ngoài project) | T2.2, T2.3 | L | test fixture; sid không thuộc project ⇒ 404 |
| T2.11 | `LaunchProject` resume / fork + `CONVERSATION_RUNNING` + `cwd` của conversation | T1.10, T2.9 | M | unit mọi nhánh D-C2 |
| T2.12 | Probe tương thích: cảnh báo `transcript-format-unknown` (không chặn) | T2.2 | S | |
| T2.13 | `conversation-routes.ts` + characterization | T2.9, T2.10, T2.11 | M | |
| T2.14 | Hiệu năng: 500 file sinh ra + 1 file 54 MB: index lần đầu, lần sau, mở trang lượt | T2.7, T2.10 | S | lần đầu 54 MB < 1,5 s; lần sau < 100 ms; list 500 < 200 ms |
| T2.15 | Kiểm chứng thật: resume / fork một conversation trên sandbox | T2.13 | S | |
| T2.16 | Docs + README "Độ chính xác dữ liệu" thêm dòng conversation | T2.15 | S | |

### 3.1 Đồ thị phụ thuộc
```mermaid
flowchart LR
  subgraph P0[Phase 0 · SQLite]
    T01[T0.1 DB wrapper] --> T02[T0.2 schema v1]
    T02 --> T03[T0.3 accounts] & T04[T0.4 activations] & T05[T0.5 audit] & T06[T0.6 memory] & T07[T0.7 settings]
    T03 --> T08[T0.8 usage history]
    T03 & T04 & T05 & T06 --> T09[T0.9 import JSON]
    T09 & T07 & T08 --> T010[T0.10 composition]
    T010 --> T011[T0.11 routes] & T012[T0.12 gỡ JSON repo]
    T011 & T012 --> T013[T0.13 kiểm chứng] --> T014[T0.14 docs]
  end
  subgraph P1[Phase 1 · Projects]
    T11[T1.1 domain] --> T13[T1.3 repo] & T14[T1.4 folders]
    T02 --> T12[T1.2 schema v2] --> T13 & T18[T1.8 launch log]
    T15[T1.5 LaunchSpec] --> T16[T1.6 Windows Terminal] & T17[T1.7 khoá khi mở] & T110
    T07 --> T16
    T13 & T14 & T18 --> T19[T1.9 queries + CRUD] --> T110[T1.10 launch]
    T19 & T110 & T010 --> T111[T1.11 wiring] --> T112[T1.12 routes] --> T113[T1.13 kiểm chứng] --> T114[T1.14 docs]
  end
  subgraph P2[Phase 2 · Conversations]
    T21[T2.1 fixture thật] --> T22[T2.2 line parser] --> T24[T2.4 incremental] & T26[T2.6 store.list] & T210 & T212[T2.12 probe]
    T23[T2.3 domain] --> T25[T2.5 schema v3 + repo] & T210[T2.10 turn reader]
    T02 --> T25
    T24 & T25 & T26 & T13 --> T27[T2.7 indexer] --> T29[T2.9 list + mark]
    T28[T2.8 running] --> T29
    T29 & T110 --> T211[T2.11 resume/fork]
    T29 & T210 & T211 --> T213[T2.13 routes] --> T215[T2.15 kiểm chứng] --> T216[T2.16 docs]
    T27 & T210 --> T214[T2.14 hiệu năng]
  end
```

### 3.2 Đường găng và làm song song
- **Đường găng**: T0.1 → T0.2 → T0.3 → T0.9 → T0.10 → T1.11 → T1.12 → T2.13 (phần Phase 2 chờ T2.9 / T2.10 / T2.11).
- **Bắt đầu ngay, không chờ DB**: T1.1 (domain project), T1.5 (LaunchSpec) → T1.7 (sửa lỗi khoá), T2.1 → T2.2 (fixture + parser), T2.3 (domain conversation), T2.8.
- **Điểm dừng để chủ dự án review** (mỗi lần một commit nếu được phép): sau T0.14 · sau T1.14 · sau T2.16.

### 3.3 Thứ tự đề xuất (từng lô)
| Lô | Task | Ghi chú |
|---|---|---|
| A | T0.1 → T0.2 → T0.3 · T0.4 · T0.5 · T0.6 · T0.7 | nền DB + repository, test hợp đồng chung JSON ↔ SQLite |
| B | T0.8 · T0.9 → T0.10 → T0.11 · T0.12 → T0.13 → T0.14 | **review Phase 0** |
| C | T1.1 · T1.2 · T1.5 → T1.7 · T1.3 · T1.4 · T1.8 · T1.6 | |
| D | T1.9 → T1.10 → T1.11 → T1.12 → T1.13 → T1.14 | **review Phase 1** (API dùng được, UI chờ mockup) |
| E | T2.1 → T2.2 · T2.3 · T2.8 → T2.4 · T2.5 · T2.6 · T2.12 | fixture thật tốn vài cent (Haiku) |
| F | T2.7 → T2.9 · T2.10 → T2.11 → T2.13 → T2.14 → T2.15 → T2.16 | **review Phase 2** |

### 3.4 Cổng UI/UX (áp dụng cho tính năng này và mọi tính năng sau)
Rút từ review mockup v1 (18/10/2026): thẻ lệch hàng, chữ rớt dòng, quá nhiều chữ, header chiếm giữa màn hình
trong khi nội dung chính bị đẩy xuống. Checklist: `docs/design-guidelines.md` §7; AGENTS.md DoD #2 bắt buộc.

| ID | Task | Phụ thuộc | Cỡ | Xong khi |
|---|---|---|---|---|
| TU.1 | Đưa các luật đo của checklist vào `test/ui/support/layout-audit.js`: nút của thẻ cùng hàng thẳng đáy · chip/nút/tab không rớt dòng · phần tử cùng hàng không chồng nhau · thanh trên cùng một hàng · khối chính của trang trong 40% chiều cao đầu ở 1366×768. Mỗi luật chứng minh đỏ trên bản lỗi trước | — | M | chạy trên trang Accounts hiện có (sửa CSS nếu đỏ, không nới luật) |
| TU.2 | Token chuyển động dùng chung (`--ease`, `--t`, `--t-in`, `--stagger`) vào `public/theme.css`; trang Accounts, trang chủ, Projects cùng dùng; hover thẻ = nâng + phát sáng theo chuột (`web/shared/pointer-follow.ts`) | — | S | không còn thời lượng/easing viết tay trong CSS trang |
| TU.3 | Mỗi phase có UI: chạy checklist §7 trên **mockup** trước khi đưa chủ dự án, và trên **code** trước khi báo xong (ảnh 4 độ rộng × sáng/tối) | mỗi phase UI | S | báo cáo kèm kết quả từng mục |
| TU.4 | Mỗi ô dữ liệu trên mockup có dòng trong bảng nguồn (plan 03 §4.1); ô mới ⇒ thêm dòng trước khi vẽ | mỗi mockup | S | |

Trong đồ thị: TU.1, TU.2 làm song song với Phase 0 (không phụ thuộc); TU.3 là điều kiện "xong" của mọi lô có UI.

## 4. Mặc định kỹ thuật nhỏ (đã chọn, đổi được nếu chủ dự án muốn)
| # | Mặc định | Vì sao |
|---|---|---|
| m1 | Bản cài mới **không** tự tạo account rỗng `a` nữa (JSON cũ có làm) | slot rỗng bị ẩn khỏi danh sách, là di sản trước mô hình kho |
| m2 | Project lồng nhau: conversation thuộc project **sâu nhất** | không trùng một conversation ở hai project |
| m3 | Mở terminal không ghi audit (đã có bảng `launches`) | audit dành cho thao tác nhạy cảm |
| m4 | Lịch sử `/usage` chỉ cho hạn mức; token usage lần trước vẫn ở trình duyệt | token usage là của cả máy, server tính lại ~ tức thì từ cache |
| m5 | CLI `claude-switch` không có lệnh project | ngoài phạm vi; CLI vẫn mở DB để đọc account |
| m6 | `project.id` ngẫu nhiên `p-xxxxxxxx`, không sinh từ tên | tên đổi được, không vào URL/lệnh |
| m7 | Đọc nhánh git từ `.git/HEAD`, không chạy `git` | nhanh, không phụ thuộc git trên PATH |

## 5. Rủi ro
| Rủi ro | Giảm thiểu | Task |
|---|---|---|
| Đổi kho account làm mất account | Test hợp đồng chung JSON ↔ SQLite; import so khớp rồi mới đổi tên; JSON giữ lại; thử trên bản copy | T0.3, T0.9, T0.13 |
| `node:sqlite` experimental | Một wrapper; dự phòng `better-sqlite3` (phải hỏi trước khi thêm) | T0.1 |
| Khoá file DB trên Windows trong test | `dispose()` đóng DB; sandbox đợi đóng mới xoá | T0.10 |
| Định dạng transcript đổi | Parser bỏ qua loại lạ; `format='unknown'` ⇒ không hiện số; probe cảnh báo; fixture theo version | T2.2, T2.12 |
| Đọc file ngoài project qua API | `read` chỉ nhận sid có trong index **và** thuộc project; không nhận đường dẫn từ client | T2.10 |
| File 54 MB chặn event loop | Đọc stream, nhường event loop giữa các khối, LRU mốc byte | T2.7, T2.10, T2.14 |
