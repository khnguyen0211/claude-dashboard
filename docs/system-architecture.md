# System architecture

Ports & Adapters (hexagonal) trên Node 24 + TypeScript, một tiến trình server và một CLI dùng chung một đồ
thị ứng dụng. Bản đồ file: `docs/codebase-summary.md`. Lý do các lựa chọn: `docs/decisions.md`.

## 1. Các tầng
```
interfaces      HTTP controllers (src/interfaces/http), CLI claude-switch (src/interfaces/cli)
     │ gọi
application     use case (src/application/accounts, projects, conversations), saga runner, event bus ── chỉ phụ thuộc ──► ports (interfaces TS)
     │ dùng                                                                                              ▲ implement
domain          Account, AccountState, AccountPolicy, DomainError, usage summary — thuần, không I/O           │
infrastructure  adapter: Claude Code ACL, JSON repositories, OS process, file lock, passkey, static files ─┘
composition     src/composition/app-services.ts: NƠI DUY NHẤT tạo + nối mọi thứ (DI thủ công), server và CLI dùng chung
web/            giao diện (browser), chỉ import KIỂU từ src/
```
Luật phân tầng được `npm run depcruise` kiểm (`.dependency-cruiser.cjs`):
- `domain` không import gì ngoài domain, không Node built-in.
- `application` chỉ dùng domain + `application/ports`, không bao giờ adapter.
- Chỉ `infrastructure` (và composition root) đụng `fs` / `child_process` / `os`.
- `interfaces` không import `infrastructure` (nhận adapter qua composition).
- `web/` chỉ `import type` từ `src/` (hình dạng API), không bao giờ adapter; không vòng phụ thuộc.

## 2. Luồng một thao tác
Controller (HTTP) hoặc `claude-switch-cli` → **use case** → `AccountPolicy.assertAllowed(state, action)` →
ports → adapter. Trạng thái account (`draft / active / ready / disconnected / mismatch`) **được tính, không
lưu** (`src/domain/account/account-state.ts`): "đang dùng" = `accountUuid` đang đăng nhập trong `~/.claude`.
Mỗi account trả về kèm `state` + `allowedActions`; giao diện và CLI chỉ hiển thị theo đó.

Use case không biết ai phản ứng: phát sự kiện (`AccountSwitched`, `AccountRemoved`, `UsageWindowStarted`…)
lên `EventBus`; xoá cache hạn mức và ghi audit log (bảng `audit_events` trong `app.db`) là subscriber đăng ký ở
`app-services.ts`.

Luồng request: `request-guard` (chặn Host/Origin lạ, POST phải JSON) → `/api/*` qua `Router` dạng bảng
(`/api/auth/*` công khai, còn lại cần session; lỗi → `http-error-mapper`) | `/manage/*` (cần session) |
`public/` (công khai). 401 chỉ nghĩa là "chưa mở khoá"; step-up sai là 403.

## 3. Switch account (phần rủi ro nhất)
`src/application/accounts/switch/switch-account.ts`:
1. Kiểm tra tương thích (token còn là file đúng định dạng) → nếu không: khoá switch (`SWITCH_BLOCKED_INCOMPATIBLE`).
2. Lấy `SwitchLock` (dashboard và CLI loại trừ nhau; trong lúc giữ khoá, mọi `claude` dùng token bị từ chối).
3. Đóng **mọi** tiến trình Claude Code đã được chủ máy xác nhận; có tiến trình mới (kể cả mở trong lúc đang đóng: quét lại sau khi đóng) → `SESSIONS_CHANGED`. `claude` ở chỗ lạ (`recognised: false`) chỉ đóng khi chủ máy chọn; không chọn thì gửi trong `keptPids`.
   Session là tổ tiên của tiến trình đang switch: đóng riêng tiến trình đó (không kèm cây con).
4. Gộp một lần các thư mục account kiểu cũ vào `~/.claude` (chỉ an toàn khi mọi session đã đóng).
5. Chuyển token bằng saga có journal (`token-move.ts`): snapshot → cất token hiện tại vào kho → đưa token
   đích vào `~/.claude` → dọn kho đích → kiểm tra danh tính. Lỗi ở bất kỳ bước nào → bù trừ, khôi phục từng byte.
6. Phát `AccountSwitched`.
Tiến trình chết giữa chừng: `RecoverPendingSwitch` (lúc khởi động server và CLI) nhìn fingerprint token trên
đĩa để hoàn tất hoặc trả lại; không rõ thì giữ journal và cảnh báo.

### 3.1 Account chạy song song (plan 16, quyết định 87)
`LaunchProject` nhận `accountId` (vắng mặt = account của máy). `LaunchAccounts.resolve` kiểm `AccountPolicy` (`openProject`) → `prepare` giữ
`SwitchLock` và gọi port `AccountWorkspaces` → `claude-code/account-workspace/`: junction tới các thư mục của `~/.claude`, `CLAUDE.md` import, chép
settings + trust + MCP một chiều (danh sách là dữ liệu: `shared-config-entries.json`), không đụng token → `claude-session-opener.ts` đặt
biến chọn config **ngay trong câu lệnh** (Windows Terminal có thể không nhận env của bên gọi). Session: `claude agents --json` chỉ thấy config đang trỏ, nên
`claude-session-inventory.ts` hỏi thêm từng kho có file session; mỗi session mang `account`. `RunningAccounts` đếm và chặn đăng xuất / xoá; config không trả lời nằm trong `unread`, và "không biết" được xử như "có thể đang chạy" (`SESSIONS_UNKNOWN`).
Xoá account: dưới khoá máy, đổi tên kho thành `<kho>.removing` (Windows từ chối nếu đang dùng → `VAULT_IN_USE`, chưa mất gì) → bỏ khỏi DB → nhả khoá → đăng xuất và xoá thư mục; đứt giữa chừng thì lần khởi động sau trả lại hoặc xoá nốt.
Khoá máy (`machine-lock.ts`) ghi PID, giờ lấy và giờ Windows khởi động; PID bị Windows cấp lại cho chương trình khác thì khoá được coi là đã chết.
Trước khi đóng tiến trình, `os/restore-console-modes.ts` trả console về bình thường (quyết định 89).

## 4. Lớp cách ly Claude Code (ACL)
`src/infrastructure/claude-code/` là nơi DUY NHẤT biết tên file, khoá JSON, cờ dòng lệnh và định dạng output
của Claude Code: `ClaudeConfigLayout`, `CredentialsFile`, `StateFile`, `AccountScopedKeyPolicy` (dữ liệu
`account-scoped-state-keys.json`), `TranscriptUsageReader`, `UsageTextParser`, `ClaudeCliRunner` (chạy
`claude.exe` thật, không shell, env `claudeEnvFor`, luôn `--dangerously-skip-permissions`),
`CompatibilityProbe`, quản lý session/tiến trình. Claude Code đổi định dạng → chỉ sửa ở đây; probe báo trước.

**Transcript (conversation, plan 05)** phụ thuộc 2 tầng (quyết định 50). Tầng A có tài liệu: vị trí
`<config>/projects/<slug>/<session-id>.jsonl`, luật slug, sid = tên file, xoá sau `cleanupPeriodDays`, cờ `--resume` /
`--fork-session` / `--session-id`, `claude agents --json` — quyết định mở được hay không. Tầng B là định dạng dòng
(Claude Code ghi rõ: nội bộ, đổi theo version) — chỉ để hiển thị: `conversations/transcript-line-parser.ts` biến dòng
thành dữ kiện (`domain/conversation/transcript-fact.ts`), loại dòng biết-mà-bỏ-qua là dữ liệu
(`transcript-line-types.json`), dòng lạ → `unreadable` nhưng vẫn Tiếp tục được; probe cảnh báo qua `doctor`. Hợp đồng
kiểm bằng Claude thật (`test/real-claude/transcript-contract.real.js`) + fixture đã làm sạch theo version.
Luồng: `ConversationIndexer` (nền, single-flight) → `TranscriptStore.list/read` (stat, đọc tăng dần từ byte) →
`foldFacts` (thuần, tăng dần = một lần) → `ConversationIndex` (SQLite, cache dựng lại được; mỗi dòng ghi `reader_version`:
sửa parser thì tăng `READER_VERSION`, mọi transcript được đọc lại — không có bước này cache giữ mãi kết quả cũ; domain và
DB không chứa giá trị nào của Claude Code, ACL `session-origin.ts` đổi `entrypoint` thành `SessionOrigin`); `ConversationQueries` đọc
index + ★/ẩn + session đang chạy; ngữ nghĩa giống Claude Code (quyết định 48: ẩn `-p`/SDK/`/loop`, tiêu đề như `/resume`).
Đọc lượt: `TranscriptStore.readPage` → `transcript-turn-reader.ts` (LRU 8 file, quét tiếp khi file dài thêm) dựng cây
`uuid`/`parentUuid` (`transcript-active-chain.ts`, quyết định 54: prompt trên đường từ lá cuối + dòng của các lượt đó) và chỉ đọc lại
các dòng của trang theo byte → dữ kiện → `foldTurns` (domain). Mở terminal: `LaunchProject` (new / resume / fork conversation chủ máy
chọn; `openAs` của policy (một luật cho Tiếp tục / Bản sao): đang chạy thì `CONVERSATION_RUNNING` để UI hỏi, chạy nền chỉ bản sao) → `TerminalLauncher.open`
(`claude-session-opener.ts` dựng lệnh `--resume` / `--fork-session --session-id`); dùng chung cache "đang chạy" với danh sách.
**Rẽ nhánh từ một lượt** (plan 09, quyết định 64): `TranscriptPage.branchPoints` (ACL: message gần nhất trên prompt của lượt sau, lá
chỉ từ dòng thuộc cây) → UI gửi `mode: 'turn-branch'` + `branchPoint` → `LaunchProject` kiểm điểm trên nhánh đang dùng
(`turnOfBranchPoint`) → `makeTurnBranch` (`launch-turn-branch.ts`) gọi port `TurnBrancher` → `SdkTurnBrancher` chạy
`sdk-turn-branch-worker.ts` (tiến trình con, env `claudeEnvFor`, timeout 15 s, giao thức JSON có version; **file duy nhất import Agent SDK**,
guard `project-guardrails.test.ts`) → `forkSession(sid, { upToMessageId })` ghi file mới cạnh bản gốc → mở `--resume <nhánh>` → ghi
`turn_branches` (created → opened / open-failed, failed) + event audit `ConversationTurnBranched` / `…Failed` + dòng `[turn-branch]`.
SDK thiếu / đổi → `TurnBranchSupport.unavailable` → bỏ `turnBranch` khỏi `allowedActions`, doctor cảnh báo.
Không chỗ nào đoán "conversation mới nhất" (quyết định 53): chưa biết sid thì chạy `claude --resume` (picker của Claude Code).

## 5. Dữ liệu
- Trạng thái của app ở `%LOCALAPPDATA%\claude-account-dashboard` (ngoài OneDrive). Danh sách chi tiết: `docs/user-guide.md`
  § "Dữ liệu trên máy". File hỏng → lỗi rõ ràng, không bao giờ coi là rỗng.
- **SQLite `app.db`** (plan 04 Phase 0): account, activation, lịch sử `/usage`, audit, cài đặt,
  project, lịch sử mở (v2), index conversation (cache của transcript) + ★/ẩn (v3; xoá theo transcript, quyết định 49). `node:sqlite` (không thêm thư viện), chỉ được import trong
  `src/infrastructure/persistence/sqlite/sqlite-database.ts` (depcruise). WAL: server + CLI cùng mở; schema theo
  `PRAGMA user_version` (`migrations.ts`: chỉ thêm bước, không sửa bước cũ); schema mới hơn code → `APP_DB_UNAVAILABLE`.
  Trước khi nâng cấp một file đã có dữ liệu: chép nguyên file sang `app.db.before-v<N>`; không chép được thì không nâng cấp.
  Port không đổi: mỗi bảng một adapter `Sqlite*` thay cho adapter JSON cũ (test hợp đồng chung đã chạy trên cả hai).
- **Cố ý vẫn là file**: journal switch (`operations/`), khoá switch, `passkeys.json`: phục hồi token và cổng đăng nhập
  phải chạy được cả khi DB không mở được (quyết định #35). Ghi file đều atomic.
- Chuyển JSON → DB một lần lúc khởi động (`json-to-sqlite-import.ts`, chạy trong `composition/startup.ts`): một
  transaction, đọc lại so khớp, rồi đổi tên file cũ (không xoá).
- Test: `test/support/sandbox.js` seed thẳng vào `app.db` bằng repository của app; `reset()` xoá dòng (server đang
  mở file, Windows khoá file đang mở).

## 6. Giao diện (`web/`)
- TypeScript, esbuild đóng gói: các trang quản lý → `dashboard/dist/` (cần session), trang chủ → `public/dist/`.
- Mọi trang: Lit light DOM, Store quan sát được, nút theo `allowedActions`.
  `<quick-launcher>` (Ctrl K) ở `web/shared/` dùng chung cho mọi trang quản lý. Trang của một project
  (`web/project/`, mockup v4): tab Conversations / Source / Harness trong URL, một store của trang. Source đọc thư mục qua `BrowseProject` → port `ProjectFiles`; luật
  lọc ở domain (`EntryFilter`), danh sách là dữ liệu (`excluded-entries.json`); Harness dựng từ cùng dữ liệu cây
  (`ClaudeSetup`); Conversations đọc `/api/projects/:id/conversations`.
- Account (`web/accounts/`): `Store` (`web/accounts/dashboard-store.ts`), `ApiClient` mỗi endpoint một method có kiểu, `ActionRegistry`
  (nút → lệnh → hành động policy), dữ liệu nạp ở `dashboard-data.ts`, số liệu lần trước ở `last-known-figures.ts`.
- Dùng chung mọi trang (`web/shared/`): API client, store, định dạng, lời chào, ngôn ngữ, sáng / tối, passkey. CSS: `public/styles/` (mọi
  trang) và `dashboard/styles/` (trang quản lý).
- **Một giao diện** (quyết định 79; trước đó ba: plan 08, 11). Sáng / tối là cài đặt `mode` (`system` | `light` | `dark`) trong `app_settings`. Mỗi trang HTML đi
  qua `applyAppearance` (`src/interfaces/http/appearance-html.ts`, trong `transformHtml` của request handler) → `<html data-mode>`;
  `public/dist/appearance-boot.js` (script thường, đầu `<head>`) đặt `data-theme` = light | dark trước khi vẽ (theo Windows khi `system`); CSS chỉ đọc
  `data-theme`. Đổi ở `<look-keys>` (`web/shared/look-keys.ts`): `applyMode` ngay + POST, rồi `announceAppearance` báo các tab khác qua `BroadcastChannel`.
- **Ngôn ngữ** (plan 12, quyết định 74) là cài đặt `language` (`en` mặc định): cùng chỗ đó server ghi `<html lang>` và chọn chữ trong `{{English|Tiếng Việt}}`; `web/`
  đọc `<html lang>` một lần (`web/shared/i18n.ts`, `tr(en, vi)`), đổi ngôn ngữ = lưu rồi tải lại. Lỗi: `formatError(err, language)` chọn bảng trong `src/i18n/`.
  Trang chủ đang khoá không lưu được gì: `withAskedLook` nhận `/?language=…&mode=…` (chỉ giá trị hợp lệ, chỉ trang này), mở khoá xong trình duyệt mới lưu.
- **Trang chủ** (`public/home.html` + `web/home/`): công khai, nên khi khoá chỉ gọi `/api/auth/status`. `PasskeyGate` nhận
  một `GateHost`: trang tự hiện "đang chờ Windows Hello" và ở lại sau khi mở; hộp thoại chỉ hiện khi có lỗi hoặc nhập mã setup. Mở xong mới nạp store, lệnh, popup
  (cùng module với các trang quản lý). CSS dùng chung với trang chủ nằm ở `public/styles/` vì `/manage/` cần phiên.
- **Cảnh theo mùa / lễ** (plan 13): `web/scenery/`. Gói (`packs/`, chỉ dữ liệu) → danh sách (`registry.ts`) → máy chạy (`weather/`, `sprites/`, cảnh hải đăng). Cài đặt `scenery` = mã gói, server không biết
  có gói nào; ai hiển thị thì theo dõi `<html data-scenery>` nên đổi cảnh không tải lại trang.
- **Trang quản lý** (`dashboard/`, code `web/manage/`): một entry và **một document** cho 4 trang (`main.ts`; `page-host.ts` đổi trang tại chỗ bằng `history.pushState`,
  giữ component đã mở; quyết định 76), một cho trang project (`project-page.ts` bọc `web/project/wire-project-detail.ts`). Lệnh + popup account nối ở
  `web/accounts/account-actions-wiring.ts`, dùng chung với trang chủ. `tab-memory.ts` giữ danh sách trong `sessionStorage` khi sang document khác
  (xoá khi khoá / hết phiên) để không nháy khung trống.
- **Tầng của `web/`** (depcruise kiểm): `shared` < `scenery` < `scene` < `accounts`, `projects` < `launching` < `project` < `manage` < `home`, `landing`. Khung mọi trang quản lý (một ApiClient, một bộ store, menu, thanh trên, popup): `web/manage/page-frame.ts`.
- **Chọn account khi mở** (`web/launching/launch-dialog.ts`, luật thuần `web/launching/launch-view.ts`): mọi trang mở terminal qua một chỗ, `web/launching/launching.ts`: chọn account → gọi API → conversation đang chạy thì hỏi ngay tại trang (`<running-dialog>`), giữ account đã chọn.
  Server: project và thư mục bất kỳ đi chung một chuỗi bước, `src/application/projects/terminal-opening.ts`.
- **"Đang chạy"**: mọi trang dùng chung một lần đọc giữ 5 giây (`shared-session-list.ts`), bỏ ngay sau khi mở terminal hoặc switch. Switch, đăng xuất, xoá luôn hỏi thẳng máy.
- **File nào của project được agent đọc**: dữ liệu trong ACL (`project-setup-files.json`); web chỉ dùng câu trả lời của server.
- Lịch sử hạn mức: `GET /api/accounts/:id/limits/history` = `UsageLimitHistory.since` 7 ngày (chỉ đọc app.db, không gọi Claude).

## 7. Kiểm chứng
| Lớp | Công cụ | Ở đâu |
|---|---|---|
| Kiểu, lint, format | `tsc` (2 project: server không DOM, web có DOM), ESLint, Prettier | `npm run check` |
| Phân tầng | dependency-cruiser | `.dependency-cruiser.cjs` |
| Domain, use case | `node:test` với port giả | `test/unit/` |
| Saga | cài lỗi ở từng lần ghi, crash ở từng bước rồi recovery | `test/unit/application/` |
| HTTP + CLI end-to-end | composition root thật, home sandbox, `claude` giả | `test/characterization/` |
| Giao diện | Edge/Chrome thật, 4 độ rộng, luật bố cục, bấm thật | `test/ui/` |
| Claude Code thật | session thật, đóng tiến trình thật | `test/real-claude/` |
| Luật dự án | file < 200 dòng, docs không trỏ file không tồn tại, không `unsafeHTML` | `test/unit/project/` |
