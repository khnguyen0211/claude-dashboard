# Plan 01 — Tích hợp SQLite (1 file `data/app.db`)

> **Lưu ý (10/10/2026):** plan này dựa trên trang Sổ tay cũ (`handbook/`, `dashboard/handbook-app.js`, sơ đồ setup), đã bị gỡ để làm lại. Phần "Ghi chú" gắn với Sổ tay cần viết lại theo plan Sổ tay mới.

> [!WARNING]
> Viết trước mô hình "một account cho cả máy" (06/10/2026). Schema bảng `accounts` dưới đây (`config_dir NULL = ~/.claude`) đã **lỗi thời**: dùng schema ở `plans/02-clean-code-refactor.md` §3.3 (vault, không lưu account đang dùng). SQLite nằm ngoài phạm vi plan 02.

> Viết ngày 04/10/2026. Đọc `README.md` + `CLAUDE.md` của project trước khi làm.
> Mục tiêu của plan: một session mới đọc file này là triển khai được ngay, không cần hỏi lại bối cảnh.

## 0. Bối cảnh & mục tiêu

Dashboard hiện lưu trạng thái bằng nhiều file JSON rời. Chuyển sang **một file SQLite** để:

1. Gom trạng thái của dashboard về một chỗ, ghi an toàn (transaction), dễ backup.
2. **Giữ lịch sử token usage lâu dài**: Claude Code tự xoá log `projects/**/*.jsonl` sau ~30 ngày (`cleanupPeriodDays`), nên hiện dashboard chỉ thấy 30 ngày.
3. Cho phép **nhập liệu trên UI** (ghi chú/tips) và lưu lại.
4. Ghi **audit log** cho thao tác nhạy cảm.

### Quyết định đã chốt (mặc định — hỏi lại user nếu muốn đổi)

| # | Câu hỏi | Mặc định |
|---|---|---|
| D1 | Trang sổ tay `handbook/*.md` có vào DB không? | **Không.** Giữ là file Markdown (có git history, sửa được bằng editor). DB chỉ chứa *ghi chú nhập trên UI* (bảng `notes`) |
| D2 | Usage lưu chi tiết hay tổng theo ngày? | **Từng phản hồi API** (`usage_messages`), dedupe theo `message.id:requestId` — vài nghìn dòng/tháng |
| D3 | Làm hết hay từng phần? | Làm **Phase 1–2**, dừng cho user review, rồi mới Phase 3–5 |

### Nguyên tắc KHÔNG được phá (từ `CLAUDE.md`)

- **Không lưu token / `.credentials.json`** của Claude vào DB. Không bao giờ trả token qua API.
- **Không cache cấu hình Claude** (`~/.claude`, `.claude/` dự án, profile live): vẫn đọc trực tiếp mỗi lần để luôn đúng.
- Chỉ hiển thị số liệu có nguồn: usage = con số API trả về trong log (cộng thẳng), **không suy đoán** hạn mức.
- Mọi text vào HTML qua `esc()` (`dashboard/html-escape.js`).
- Thao tác xoá/nhạy cảm cần step-up passkey (`<action>:<id>`, xem `lib/auth/passkey-auth-service.js`).
- File < 200 dòng, tên kebab-case mô tả, code/comment tiếng Anh, text UI tiếng Việt.
- **Không `git add` / commit** — user tự review rồi stage.
- Test UI trên **bản copy ở `PORT=4399`** (copy `accounts.json` nhưng bỏ draft), không đụng `data/` thật. Server thật port 4317 do user tự chạy.

## 1. Công nghệ

- **`node:sqlite`** (`DatabaseSync`) có sẵn trong Node 24 (máy user: v24.13.0) — **không thêm dependency**, không build native.
  - In `ExperimentalWarning`; `npm start` / `npm run dev` đã có `--disable-warning=ExperimentalWarning`. Script `test` cần thêm cờ này.
  - API đồng bộ: `db.exec(sql)`, `db.prepare(sql).run/get/all(params)`. Transaction: `db.exec('BEGIN')` … `COMMIT` / `ROLLBACK` (bọc trong helper `withTransaction`).
  - Phương án dự phòng nếu `node:sqlite` có vấn đề: `better-sqlite3` (API gần giống).
- PRAGMA khi mở: `journal_mode = WAL`, `foreign_keys = ON`, `busy_timeout = 3000`, `synchronous = NORMAL`.
- Vị trí: `data/app.db` (+ `app.db-wal`, `app.db-shm`). `data/` đã nằm trong `.gitignore`.

## 2. Hiện trạng: dữ liệu đang lưu ở đâu

| Dữ liệu | File hiện tại | Module đọc/ghi | Hàm export đang dùng |
|---|---|---|---|
| Danh sách account | `accounts.json` | `lib/accounts/account-registry.js` | `getAccounts, getAccount, addDraftAccount, saveProfile, removeAccount, getPrimaryConfigDir` |
| Passkey (public key) | `data/passkeys.json` | `lib/auth/passkey-credential-store.js` | `hasCredentials, listCredentials, findCredential, addCredential, updateCounter` |
| Dự án bật memory chung | `data/shared-memory-projects.json` | `lib/memory/project-memory-service.js` (`readRegistry/writeRegistry`) | `enableProjectMemory, disableProjectMemory, listKnownProjects` |
| Session dev | `data/dev-sessions.json` | `lib/auth/auth-session-store.js` | `enableSessionPersistence, isAuthenticated, createSession, destroySession` |
| Usage | không lưu (đọc log mỗi lần, cache RAM theo mtime) | `lib/usage/session-log-usage-scanner.js`, `usage-summary-aggregator.js` | `scanUsageEntries, parseUsageLine, summarizeUsage` |

**Chiến lược:** giữ nguyên **chữ ký các hàm export** ở trên → routes/UI hiện tại không phải sửa trong Phase 2. Chỉ thay phần lưu trữ bên trong.

## 3. Schema (migration `001-init.sql`)

```sql
-- Version tracking
CREATE TABLE schema_migrations (
  version     INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  applied_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Replaces accounts.json. configDir NULL = default ~/.claude
CREATE TABLE accounts (
  id            TEXT PRIMARY KEY,               -- 'a', 'acc-2'
  config_dir    TEXT,                           -- NULL for the default account
  is_draft      INTEGER NOT NULL DEFAULT 0,
  account_uuid  TEXT,                           -- from Claude profile snapshot
  email         TEXT,
  display_name  TEXT,
  organization  TEXT,
  subscription  TEXT,                           -- 'pro' | 'max' ...
  rate_tier     TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX accounts_uuid ON accounts(account_uuid) WHERE account_uuid IS NOT NULL;

-- Replaces data/passkeys.json (public keys only)
CREATE TABLE passkeys (
  id          TEXT PRIMARY KEY,                 -- credential id (base64url)
  public_key  TEXT NOT NULL,                    -- base64url
  counter     INTEGER NOT NULL DEFAULT 0,
  transports  TEXT,                             -- JSON array
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Replaces data/shared-memory-projects.json
CREATE TABLE memory_projects (
  root         TEXT PRIMARY KEY,                -- project root path as shown to the user
  path_key     TEXT NOT NULL UNIQUE,            -- pathKey(root): lowercase, forward slashes
  enabled      INTEGER NOT NULL DEFAULT 1,
  enabled_at   TEXT,
  disabled_at  TEXT
);

-- Dev-mode sessions only (npm start keeps sessions in RAM). sha256 of the cookie, never the cookie
CREATE TABLE sessions (
  token_hash  TEXT PRIMARY KEY,
  created_at  INTEGER NOT NULL,                 -- epoch ms
  last_seen   INTEGER NOT NULL
);

-- Long-term token usage: one row per API response (dedupe key from the log)
CREATE TABLE usage_messages (
  account_id   TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  msg_key      TEXT NOT NULL,                   -- `${message.id}:${requestId}` (parseUsageLine.key)
  ts           INTEGER NOT NULL,                -- epoch ms
  model        TEXT NOT NULL,
  session_id   TEXT,
  input        INTEGER NOT NULL DEFAULT 0,
  output       INTEGER NOT NULL DEFAULT 0,
  cache_write  INTEGER NOT NULL DEFAULT 0,
  cache_read   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id, msg_key)
) WITHOUT ROWID;
CREATE INDEX usage_by_time ON usage_messages(account_id, ts);

-- Notes typed in the UI (handbook pages stay as Markdown files)
CREATE TABLE notes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
  body        TEXT NOT NULL DEFAULT '' CHECK (length(body) <= 100000),  -- Markdown
  component   TEXT,                             -- key in dashboard/claude-component-mechanisms.js (skills, hooks…) or NULL
  project_key TEXT,                             -- pathKey of a project, or NULL
  pinned      INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE note_tags (
  note_id  INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  tag      TEXT NOT NULL,
  PRIMARY KEY (note_id, tag)
);
CREATE INDEX notes_component ON notes(component);
CREATE INDEX notes_project ON notes(project_key);

-- Sensitive actions (no secrets in detail)
CREATE TABLE audit_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  action     TEXT NOT NULL,                     -- 'account.delete', 'memory.enable', 'auth.login', 'note.delete'…
  target     TEXT,                              -- account id / project root / note id
  ok         INTEGER NOT NULL,
  detail     TEXT                               -- JSON, short, never tokens/cookies
);
CREATE INDEX audit_at ON audit_log(at);
```

> Tìm kiếm ghi chú: bắt đầu bằng `LIKE`. Nếu sau này cần full-text thì thêm migration `FTS5` (kiểm tra `node:sqlite` có bật FTS5 trước).

## 4. Phase 1 — Nền tảng DB

**File mới**

| File | Nội dung |
|---|---|
| `lib/db/app-database.js` | `openDatabase(file = DB_FILE)` → mở + PRAGMA + chạy migration; `getDb()` singleton; `closeDatabase()`; `withTransaction(fn)` |
| `lib/db/migration-runner.js` | Đọc `lib/db/migrations/NNN-name.sql` theo thứ tự, áp dụng bản chưa có trong `schema_migrations`, mỗi migration trong 1 transaction. **Backup** `app.db` → `data/backups/app-<timestamp>.db` trước khi áp dụng migration mới (bỏ qua nếu DB rỗng) |
| `lib/db/migrations/001-init.sql` | Schema ở mục 3 |
| `test/app-database.test.js` | Dùng `:memory:` hoặc file tạm trong `os.tmpdir()`: migration chạy 1 lần (idempotent), PRAGMA đúng, rollback khi lỗi |

**Sửa**

- `lib/app-paths.js`: thêm `DB_FILE = path.join(DATA_DIR, 'app.db')`, `MIGRATIONS_DIR`.
- `package.json` → `"test": "node --disable-warning=ExperimentalWarning --test \"test/**/*.test.js\""`.
- `server.js`: gọi `openDatabase()` lúc khởi động (trước `initPasskeyAuth`); đóng DB khi `SIGINT/SIGTERM`.
- Cho phép inject DB vào module (tham số `db` mặc định `getDb()`) để test không đụng file thật.

**Checklist**
- [ ] `openDatabase(':memory:')` tạo đủ bảng; mở lần 2 không chạy lại migration
- [ ] Backup được tạo trước migration mới
- [ ] `npm test` xanh

## 5. Phase 2 — Chuyển dữ liệu JSON → DB (API/UI giữ nguyên)

**File mới:** `lib/db/legacy-json-import.js` — chạy 1 lần lúc khởi động, trong 1 transaction:
1. Nếu bảng `accounts` rỗng và có `accounts.json` → import (bỏ field cũ `label`; giữ `draft`, `profile.*`).
2. `data/passkeys.json` → `passkeys` (kiểm tra format thật của file trước khi map field: `id`, `publicKey`, `counter`, `transports`).
3. `data/shared-memory-projects.json` (mảng root) → `memory_projects` (`path_key` bằng `pathKey()` từ `lib/memory/claude-project-paths.js`).
4. `data/dev-sessions.json` → `sessions`.
5. Thành công → đổi tên file cũ thành `*.migrated.bak` (**không xoá**). Lỗi → rollback, giữ nguyên file, log rõ.

**Viết lại phần lưu trữ (giữ chữ ký export)**

| Module | Thay đổi |
|---|---|
| `lib/accounts/account-registry.js` | `loadDefs/saveDefs` → SELECT/INSERT/UPDATE/DELETE bảng `accounts`. `addDraftAccount` vẫn chọn id `acc-N` + thư mục `~/.claude-acc-N` chưa tồn tại. Bỏ cache JSON hoặc giữ cache nhỏ, invalidate sau mỗi ghi |
| `lib/auth/passkey-credential-store.js` | Bảng `passkeys` |
| `lib/memory/project-memory-service.js` | `readRegistry/writeRegistry` → `memory_projects` (disable thì set `enabled=0, disabled_at`, không xoá dòng) |
| `lib/auth/auth-session-store.js` | Dev mode: `sessions` thay cho file. `npm start` vẫn chỉ RAM. Dọn session hết hạn khi khởi động |
| `server.js` | `enableSessionPersistence(path)` → `enableSessionPersistence()` (dùng DB) |

**Checklist**
- [ ] Test import: fixture JSON → DB đúng số dòng; chạy lại không nhân đôi; file cũ được đổi tên
- [ ] Các test hiện có (`project-memory`, `claude-onboarding-state`…) vẫn xanh
- [ ] E2E trên bản copy port 4399: đăng ký passkey (mã setup in ở console), mở dashboard, danh sách account đúng, popup kết nối/huỷ nháp, bật/tắt memory dự án (cần Windows Hello giả lập = virtual authenticator của Playwright), restart server dev vẫn còn session
- [ ] README: mục "Dữ liệu trên máy" ghi `data/app.db`, bỏ các file JSON cũ
- **⏸ Dừng — báo cáo user review trước khi sang Phase 3**

## 6. Phase 3 — Usage lâu dài

**File mới:** `lib/usage/usage-history-store.js`
- `recordUsage(accountId, entries)` → `INSERT ... ON CONFLICT(account_id, msg_key) DO UPDATE SET output=excluded.output, ...` (log có thể ghi nhiều dòng cùng key; bản cuối là số output cuối cùng — giống logic `byKey.set` trong scanner).
- `loadUsage(accountId, sinceMs)` → entries cùng format `parseUsageLine` (`ts, model, sessionId, input, output, cacheWrite, cacheRead`) để tái dùng `summarizeUsage`.
- `usageRange(accountId)` → `{ firstTs, lastTs, count }`.

**Sửa**
- `lib/accounts/account-routes.js` case `GET usage`: `scanUsageEntries()` → `recordUsage()` → `summarizeUsage(loadUsage(id, now - 90d), now, ...)`. Thêm query `?range=30|90|all`.
- `lib/usage/usage-summary-aggregator.js`: thêm cửa sổ `last90d` (+ `all` nếu range=all); test kèm.
- Xoá account (`POST delete`): usage xoá theo `ON DELETE CASCADE` — **hỏi user** có muốn giữ lịch sử khi xoá account không (mặc định: xoá cùng).

**UI** (`dashboard/usage-panel-renderer.js`)
- Thêm ô "90 ngày" và nút chọn khoảng (30 / 90 / Toàn bộ).
- Dòng ghi chú nguồn: "Lưu từ <ngày đầu tiên có dữ liệu>. Trước ngày đó Claude Code đã xoá log." — đúng nguyên tắc dữ liệu có nguồn.
- Footer `dashboard/index.html`: cập nhật câu "log ~30 ngày" → "lịch sử lưu trong data/app.db từ <ngày>".

**Checklist**
- [ ] Test: ghi cùng key 2 lần không nhân đôi; output lấy bản cuối; loadUsage trả đúng format
- [ ] Số liệu 7d/30d trước và sau khi chuyển **khớp nhau** trên dữ liệu thật (so trên bản copy)

## 7. Phase 4 — Ghi chú nhập trên UI

**File mới**
| File | Nội dung |
|---|---|
| `lib/notes/notes-store.js` | `listNotes({ q, tag, component, projectKey })`, `getNote(id)`, `createNote(data)`, `updateNote(id, data, baseUpdatedAt)` (chống ghi đè như handbook: so `updated_at`), `deleteNote(id)`; validate title 1–200, body ≤ 100k, tag `^[\p{L}\p{N}-]{1,32}$`, component ∈ keys của `COMPONENTS` |
| `lib/notes/notes-routes.js` | API bên dưới |
| `test/notes.test.js` | CRUD, validate, chống ghi đè, tìm kiếm, tag |

**API** (tất cả cần session; route trong `server.js` giống `/api/handbook`)

| Method | Path | Body / query | Trả về |
|---|---|---|---|
| GET | `/api/notes` | `?q=&tag=&component=&project=` | `[{id,title,excerpt,tags,component,projectKey,pinned,updatedAt}]` |
| GET | `/api/notes/<id>` | — | note đầy đủ |
| POST | `/api/notes` | `{title, body, tags[], component?, projectKey?}` | note mới |
| POST | `/api/notes/<id>` | `{..., baseUpdatedAt}` | note đã lưu / lỗi xung đột |
| POST | `/api/notes/<id>/delete` | `{assertion}` | `{ok}` — **step-up passkey** purpose `note-delete:<id>` (thêm `'note-delete'` vào `STEP_UP_ACTIONS` trong `lib/auth/auth-routes.js`; regex accountId hiện là `^[a-z0-9-]{1,64}$` → id số vẫn hợp lệ) |

> Request guard hiện chỉ nhận POST JSON → giữ quy ước "POST …/delete" thay vì DELETE.

**UI**
- Trang sổ tay: thêm mục **"Ghi chú của tôi"** (trang ảo, không phải file .md) trong nav của `dashboard/handbook-app.js`: danh sách + ô tìm kiếm + lọc tag/thành phần + nút "+ Ghi chú" (popup: tiêu đề, nội dung Markdown có xem trước bằng `markdown-renderer.js`, tag, gắn thành phần/dự án). File mới: `dashboard/notes-page.js`, `dashboard/note-editor-dialog.js`.
- Sơ đồ (`dashboard/setup-map-widget.js`): khi chọn một ô có `component` (hoặc một dự án) → panel thêm mục **"Ghi chú của bạn"** (gọi `/api/notes?component=` / `?project=`) + nút "+ Ghi chú" điền sẵn component/dự án.
- Bảng cơ chế (`dashboard/mechanisms-widget.js`): hàng mở ra hiện số ghi chú của thành phần đó.
- Trang `07-tips-cua-toi.md` giữ nguyên (ghi chú dài dạng file); ghi rõ ở đầu trang khác biệt giữa hai nơi.

**Checklist**
- [ ] Thêm/sửa/xoá trên UI, reload vẫn còn; xoá cần Windows Hello
- [ ] Nội dung có `<script>` / link `javascript:` được escape (test renderer đã có)

## 8. Phase 5 — Audit log + hoàn thiện

- `lib/audit/audit-log.js`: `audit(action, target, ok, detail)` — **không bao giờ** ghi token/cookie/assertion.
- Gọi tại: `POST /api/accounts/<id>/delete`, `commit`, `logout`; `/api/projects/enable|disable`; `/api/auth/login/verify` (ok/fail), `register/verify`; `notes delete`.
- API `GET /api/audit?limit=100`; UI: mục "Lịch sử thao tác" (thu gọn) cuối `dashboard/index.html` + `dashboard/audit-log-section.js`.
- Retention: giữ 1 năm, dọn lúc khởi động.
- Nút/endpoint **backup DB** (`POST /api/db/backup` → `data/backups/app-<ts>.db`, dùng `VACUUM INTO`) — cần step-up passkey `db-backup:app`.
- README: kiến trúc (`lib/db`, `lib/notes`, `lib/audit`), bảng dữ liệu, cách backup/khôi phục, migration mới thêm thế nào. Cập nhật `CLAUDE.md` project nếu có quy tắc mới (vd "schema chỉ đổi qua migration").

## 9. Cấu trúc thư mục sau khi xong

```
lib/
  db/
    app-database.js          open + PRAGMA + singleton + withTransaction
    migration-runner.js      apply migrations/*.sql in order, backup first
    legacy-json-import.js    one-time JSON → DB import
    migrations/001-init.sql
  usage/usage-history-store.js
  notes/notes-store.js, notes-routes.js
  audit/audit-log.js
dashboard/
  notes-page.js, note-editor-dialog.js, audit-log-section.js
test/
  app-database.test.js, legacy-json-import.test.js, usage-history-store.test.js, notes.test.js
```

## 10. Rủi ro & cách xử lý

| Rủi ro | Xử lý |
|---|---|
| `node:sqlite` còn experimental, API đổi | Bọc toàn bộ truy cập trong `lib/db/app-database.js`; đổi sang `better-sqlite3` chỉ sửa 1 file |
| Import lỗi giữa chừng | 1 transaction; file JSON cũ chỉ đổi tên khi commit thành công |
| Mất passkey sau migrate → không vào được dashboard | Test kỹ trên bản copy; nếu lỗi: xoá `data/app.db`, đổi `passkeys.json.migrated.bak` về tên cũ, restart |
| Hai tiến trình cùng mở DB (dev restart) | WAL + `busy_timeout`; đóng DB khi nhận SIGTERM |
| DB phình do usage | ~vài nghìn dòng/tháng, không đáng kể; có thể thêm retention sau |

## 11. Prompt gợi ý cho session mới

```text
Đọc README.md, CLAUDE.md và plans/01-sqlite-integration.md của project claude-account-dashboard.
Triển khai Phase 1 và Phase 2 theo plan (giữ nguyên chữ ký các hàm export, API và UI không đổi).
Test trên bản copy PORT=4399, không đụng data/ thật, không git add. Xong thì dừng và báo cáo để tôi review.
```
