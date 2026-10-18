# Plan 02 — Clean code & refactor theo OOP/SOLID

> Viết ngày 07/10/2026, sau review toàn bộ codebase. Đọc `README.md` + `CLAUDE.md` trước khi làm.
> Trạng thái (10/10/2026): Phase 0–5 xong (Phase 4 owner đã duyệt 10/10/2026). Còn lại: mục "Việc còn mở" cuối §5.

## 0. Mục tiêu & phạm vi

**Ưu tiên hiện tại: clean code + refactor.** Không thêm tính năng.

Trong phạm vi:
1. Sửa các lỗi có thể làm **mất token** (Phase 0). Đây là thay đổi hành vi duy nhất được phép.
2. Dựng lưới test trước khi refactor, để chứng minh refactor không đổi hành vi.
3. Tái cấu trúc theo OOP/SOLID: phân tầng rõ, có kiểu (types), DI, dễ test.
4. Kiến trúc phải sẵn **điểm mở rộng** để sau này thêm tính năng phức tạp không gây lỗi dây chuyền. Kiểm chứng bằng một tính năng giả định ở §4. **Chỉ là bài kiểm tra trên giấy, không làm.**

Ngoài phạm vi:
- Quản lý harness (skills/hooks/rules/guards theo profile). Đây chỉ là **ví dụ** để thử độ mở rộng của kiến trúc (§4).
- SQLite (`plans/01`). Repository ở Phase 4 giúp đổi sang SQLite sau này mà không sửa logic.
- Bất kỳ thay đổi UI/hành vi nào không nằm trong Phase 0.

Nguyên tắc refactor: **giữ nguyên hành vi** (behavior-preserving), chia bước nhỏ, test xanh sau mỗi bước. Chuyển dần kiểu strangler fig, không viết lại một lần.
Không đổi các nguyên tắc trong `CLAUDE.md`: không trả token, chỉ số liệu có nguồn, step-up passkey, một config live `~/.claude`.

---

## 1. Kết quả review

### 1.1 Lỗi đã nêu ở review trước

| ID | Mức | Vấn đề | Chỗ |
|---|---|---|---|
| B1 | Cao | Race: switch có 2 `await` trước khi chuyển token; `claude -p` (limits/activate) spawn trong lúc đó có thể refresh token và ghi đè. CLI và server không khoá chung | `account-switch-service.js:66-77` |
| B2 | Cao | Switch không atomic qua 5 lần ghi file; lỗi giữa chừng → token B trong `~/.claude` nhưng state ghi A → lần switch sau mất token A | `active-account-switcher.js:81-96` |
| B3 | Cao | "Kết nối lại" không kiểm tra danh tính → login nhầm account khác ghi đè snapshot, 2 entry cùng uuid | `account-routes.js:31-33` |
| B4 | Cao | Session Claude là tổ tiên (tiến trình cha, ông…) của server/CLI bị bỏ qua khi kill → vẫn giữ token cũ, có thể ghi đè sau switch. Xảy ra khi server được chạy **từ bên trong** một session Claude Code (vd Claude chạy `npm run dev` bằng tool Bash: cây tiến trình `claude.exe → bash → node server.js`) | `claude-code-process-control.js:53` |
| B5 | TB | `ACCOUNT_SCOPED_STATE_KEYS` viết cứng; máy hiện có key theo account không nằm trong list (`cachedGrowthBookFeatures`, `passesLastSeenRemaining`…) | `active-account-switcher.js:18` |
| B6 | TB | `usageById` không xoá → popup Xoá hiện usage toàn máy như của account | `app.js:25,69,137` |
| B7 | TB | Gộp dữ liệu legacy nằm trong hot path switch/xoá; vault mới không có marker | `account-switch-service.js` |
| B8 | TB | Mọi lỗi → HTTP 400, lộ message nội bộ | `server.js:325` |

### 1.2 Phát hiện mới

| ID | Mức | Vấn đề | Hệ quả |
|---|---|---|---|
| N1 | **Cao (dài hạn)** | Mô hình switch dựa trên chi tiết nội bộ không có tài liệu của Claude Code (`.credentials.json`, key trong `~/.claude.json`, định dạng `.jsonl`, chữ `/usage`, tên tiến trình). Không có lớp cách ly, không kiểm tra version | Claude Code đổi cách lưu token → switch "thành công" nhưng không chuyển gì, không cảnh báo |
| N2 | Cao | Switch `taskkill /F` mọi session mà không cho xem trước (kể cả VS Code, app dùng Agent SDK) | Tool đang chạy dở trong dự án bị cắt ngang |
| N3 | TB | App state (`accounts.json`, `data/*.json`) và `.git` nằm trong OneDrive | Dữ liệu cá nhân lên cloud; OneDrive khoá file → EPERM khi rename (làm B2 dễ xảy ra); `.git` dễ hỏng |
| N4 | TB | Đã có session thì thêm passkey mới không cần step-up (`passkey-auth-service.js:67`) | Chiếm cookie (8h) → cài passkey riêng, vào được mãi |
| N5 | TB | Câu lỗi tiếng Việt `throw` từ tầng logic; CLI phải lột dấu bằng `ascii()` | Presentation dính vào domain; không phân nhánh theo mã lỗi được |
| N6 | TB | 8 trạng thái toàn cục ẩn cấp module (`cachedDefs`, `identityCache`, `cache`, `inFlight`, `running`, `sessions`, `challenges`, `fileCache`) | Không inject được → khó test; server và CLI không phối hợp (gốc của B1) |
| N7 | Thấp | Account giả `{ id: 'live' }` từ `getLiveConfigAccount()` rò vào nhãn merge | Vi phạm LSP |
| N8 | Thấp | `readBody` đọc tiếp sau khi reject, không `req.destroy()`, không bắt `error` | Tốn bộ nhớ; promise treo |
| N9 | Thấp | Code lõi switch chưa được git track; repo có 1 commit | Mất code nếu hỏng ổ/OneDrive |

### 1.3 Review theo SOLID

**S — Single Responsibility (vi phạm nặng nhất)**

| Module | Các lý do thay đổi đang bị gộp |
|---|---|
| `account-registry.js` | lưu `accounts.json` · cache mtime · quy tắc đặt tên vault · xác định account đang dùng · account giả "live" · cấp id draft |
| `account-routes.js` | parse HTTP · điều phối xoá 7 bước · ghi snapshot khi GET · invalidate cache · luật nghiệp vụ |
| `account-status-reader.js` | đọc file · quyết định `connected/everConnected` · tạo DTO |
| `dashboard/app.js` | state · API · action · polling · DOM |
| `account-list-renderer.js` | view + luật "trạng thái nào được làm gì" |

**O — Open/Closed:** thêm 1 action cho account = sửa route + `app.js` + renderer (+ CLI). Thêm 1 loại thành phần Claude vào setup map = sửa `inspectScopeDir`, chuỗi `hasOwnConfig` (`claude-project-scope-reader.js:202`), view-model, node-details, knowledge. Thêm OS = sửa các `if (process.platform…)` rải rác.

**L — Liskov:** account giả "live" đóng vai `Account` nhưng `profile=null`, `vaultDir=null`. Ba shape khác nhau cùng tên "account" (registry, status DTO, setup-map).

**I — Interface Segregation:** object `account` béo truyền khắp nơi (`claudeEnvFor` chỉ cần `envConfigDir`); `stateFiles` là mảng luôn có 1 phần tử.

**D — Dependency Inversion:** gần như không có. Logic cấp cao import thẳng `fs`, `child_process`, `os.homedir()`. Registry đọc `os.homedir()`/`ACCOUNTS_FILE` lúc import → không test được. Riêng `active-account-switcher.js` nhận path từ ngoài, và đó cũng là module được test tốt nhất.

**Lặp code (DRY):** `readJson` ×4, đọc mtime ×2, `killTree` + spawn `claude` ×2, `pad`/định dạng giờ ×3 file frontend, render `<dl>` hồ sơ ×3, quy ước tên file Claude (`.credentials.json`, `.claude.json`, `~/.claude-<id>`) rải ở 6 module.

### 1.4 Nợ kỹ thuật

1. Phụ thuộc chi tiết nội bộ Claude Code không được cô lập (N1).
2. Không có cơ chế giao dịch/journal cho thao tác ghi nhiều file (B2).
3. Trạng thái toàn cục ẩn, không DI (N6).
4. Không có hệ kiểu: shape object chỉ nằm trong đầu người viết.
5. Frontend dựng HTML bằng chuỗi, `getElementById` toàn cục, render lại cả danh sách mỗi 60s.
6. App state trong cây mã nguồn và trong OneDrive (N3).
7. Chuỗi hiển thị trong domain (N5).
8. Code migration một lần nằm trong luồng chính (B7).
9. Tài liệu lệch code (README dòng 3, 53, 233; `package.json`; schema plan 01 viết trước mô hình vault).
10. Không có audit log cho thao tác nhạy cảm.
11. Test chỉ phủ logic thuần; registry, switch-service, routes, cache limits, CLI chưa có test.

---

## 2. Quyết định (đã chốt 07/10/2026)

| # | Câu hỏi | Quyết định | Lý do |
|---|---|---|---|
| D1 | Ngôn ngữ backend | **TypeScript chạy thẳng bằng Node 24** (type stripping; đã kiểm tra trên máy, v24.13.0 chạy `.ts` được) + `tsc --noEmit` | Có `interface` cho DIP mà không cần build. Ràng buộc: chỉ cú pháp "erasable": **không** `enum`, **không** `constructor(private x)` (đã thử: lỗi), không `namespace`. Bật `erasableSyntaxOnly` |
| D2 | Frontend | **Lit** (component dạng class) + TS, build bằng **esbuild** | Hợp OOP, nhẹ |
| D3 | Nơi lưu app data | **`%LOCALAPPDATA%\claude-account-dashboard\`**, tự migrate dữ liệu cũ lúc khởi động | N3 |
| D4 | Điểm dừng review | Dừng sau Phase 0, Phase 1 và Phase 4 | Refactor lớn, cần owner xác nhận hướng đi |
| D5 | Switch có cần passkey? | **Không**. Nhưng bắt buộc xem trước danh sách session sẽ bị đóng | N2 |
| D6 | Switch đóng những session nào? | **Tất cả session Claude Code CLI, không ngoại lệ**, kể cả session là tiến trình cha (tổ tiên) của server/CLI đang chạy switch. Chỉ tiến trình đang thực hiện switch được sống | Owner: "một khi switch là switch tất cả". Phạm vi chỉ Claude Code (gồm cả cầu nối Claude in Chrome); app Claude Desktop không đụng. Chi tiết ở §3.10 |
| D7 | Thứ tự frontend | Phase 5 làm **ngay sau** Phase 4 | |

---

## 3. Kiến trúc đích

### 3.1 Phân tầng (Ports & Adapters)

```
interfaces   (HTTP controllers, CLI commands, Web UI)
     │ gọi
application  (use cases, saga runner, event bus)  ── chỉ phụ thuộc ──►  ports (interfaces)
     │ dùng                                                                ▲ implement
domain       (entities, value objects, policies, domain errors — thuần, không I/O)
                                                                           │
infrastructure (adapters: Claude Code ACL, JSON repositories, OS process, file lock, passkey)
```

Quy tắc: `domain` không import ngoài domain; `application` chỉ import `domain` + `ports`; chỉ `infrastructure` được import `node:fs`, `node:child_process`, `os`. Kiểm tra tự động bằng `dependency-cruiser` (hoặc `eslint-plugin-boundaries`).

### 3.2 Cấu trúc thư mục

```
src/
  domain/
    shared/          DomainError (có code), Clock (interface)
    account/         Account, AccountId, AccountProfile, AccountState, AccountAction, AccountPolicy
    usage/           UsageLimit, UsageLimitReport, TokenUsageEntry, TokenUsageSummary
    setup/           ClaudeComponentKind (loại thành phần: skill, agent, rule, hook…), ScopeSnapshot
  application/
    ports/           AccountRepository, ActivationRepository, TokenVault, LiveClaudeConfig, ClaudeCli,
                     ClaudeSessionManager, MachineLock, OperationJournal, EventBus
    accounts/        ListAccounts, StartConnect, CommitDraft, DiscardDraft, Reconnect, PreviewSwitch,
                     SwitchAccount, RemoveAccount, LogoutAccount, StartUsageWindow, OpenTerminal
    usage/           GetUsageLimits, GetTokenUsage
    memory/          GetProjectMemoryStatus, EnableProjectMemory, DisableProjectMemory, ListKnownProjects
    setup-map/       GetSetupMap
    operations/      SagaRunner, SagaStep, RecoverPendingOperations
  infrastructure/
    claude-code/     ClaudeConfigLayout, CredentialsFile, StateFile + AccountScopedKeyPolicy,
                     TranscriptUsageReader, UsageTextParser, ClaudeCliRunner, ClaudeCodeCompatibilityProbe,
                     ScopeDirInspector (+ ComponentKindRegistry)
    persistence/     JsonAccountRepository, JsonActivationRepository, JsonOperationJournal, AuditLog
    os/              WindowsSessionManager, PosixSessionManager, FileMachineLock, PowerShellTerminalLauncher
    auth/            PasskeyService, SessionStore
  interfaces/
    http/            HttpServer, Router (bảng route), controllers/*, HttpErrorMapper, dto/*
    cli/             claude-switch (gọi cùng use case với HTTP)
  i18n/              vi.ts (UI), ascii.ts (CLI): DomainError.code → câu
  composition-root.ts
web/                 Lit components, Store, ApiClient, ActionRegistry (build ra dashboard/dist)
test/                unit/ · contract/ · integration/ · fixtures/
```

Giữ quy ước: tên file kebab-case mô tả đầy đủ, một class chính mỗi file, < 200 dòng, code/comment tiếng Anh, chữ UI tiếng Việt.

### 3.3 Domain: Account

Trạng thái **được tính, không lưu** (giữ bất biến "account đang dùng = uuid đăng nhập trong `~/.claude`"):

```
Draft ──commit──► Ready ◄──switch away── Active
  │                 │  ──switch to──────►  │
discard          logout/token mất       logout
  ▼                 ▼                       ▼
(removed)      Disconnected ──reconnect (cùng uuid)──► Ready
```

```ts
type AccountState = 'draft' | 'active' | 'ready' | 'disconnected';
type AccountAction = 'commit' | 'discard' | 'switch' | 'startUsageWindow' | 'openTerminal'
  | 'continueSession' | 'logout' | 'reconnect' | 'remove';

class AccountPolicy {   // MỘT chỗ duy nhất trả lời "trạng thái nào làm được gì"
  allowedActions(state: AccountState): readonly AccountAction[] { … }
  assertAllowed(account: Account, action: AccountAction): void { … } // DomainError('ACTION_NOT_ALLOWED')
}
```

API trả `state` + `allowedActions`. UI và CLI chỉ render theo đó, bỏ các `if (!a.connected || a.isActive)` rải rác.

### 3.4 Ports chính

```ts
interface AccountRepository { findAll(): Account[]; findById(id: AccountId): Account | null; save(a: Account): void; remove(id: AccountId): void; }
interface LiveClaudeConfig { location(): ClaudeConfigLocation; identity(): LiveIdentity | null; }
interface TokenVault {                     // chỉ di chuyển, không bao giờ trả token ra ngoài
  holdsToken(loc: ClaudeConfigLocation): boolean;
  fingerprint(loc: ClaudeConfigLocation): TokenFingerprint | null;   // sha256, dùng cho journal
  move(from: ClaudeConfigLocation, to: ClaudeConfigLocation): void;
}
interface ClaudeCli { print(as: ClaudeConfigLocation, req: PrintRequest): Promise<PrintResult>;
  startLogin(as: ClaudeConfigLocation, email?: string): LoginSession; logout(as: ClaudeConfigLocation): Promise<void>; }
interface ClaudeSessionManager { list(): Promise<ClaudeSession[]>; stop(s: ClaudeSession[]): Promise<void>; } // Strategy theo OS
interface MachineLock { acquire(name: string, opts: { timeoutMs: number }): Promise<LockHandle>; }        // server + CLI dùng chung
interface OperationJournal { begin(op: OperationRecord): void; step(id: string, step: string): void; complete(id: string): void; pending(): OperationRecord[]; }
interface EventBus { publish(e: DomainEvent): void; subscribe<T extends DomainEvent>(type: T['type'], h: (e: T) => void): void; }
```

`ClaudeConfigLocation` là value object (`dir`, `stateFile`, `credentialsFile`, `projectsDir`, `envConfigDir`) thay cho object account béo (ISP). Quy ước tên file Claude chỉ nằm ở `ClaudeConfigLayout`.

### 3.5 Bản đồ pattern

| Vấn đề hiện tại | Pattern | Ở đâu |
|---|---|---|
| Lưu account/activation/passkey; sau này đổi SQLite | Repository | `persistence/*` |
| Chi tiết nội bộ Claude Code rải khắp nơi (N1) | Anti-Corruption Layer + Adapter | `infrastructure/claude-code/*` |
| Ghi nhiều file, hỏng giữa chừng (B2) | Saga (`execute/compensate`) + Journal | `application/operations` |
| Race giữa tiến trình (B1) | Lock | `FileMachineLock` |
| Luật trạng thái rải rác (OCP) | Policy + bảng `allowedActions` | `AccountPolicy` |
| Router `switch` chuỗi; chuỗi `if` action ở UI | Command + Registry | `Router`, `ActionRegistry` |
| Route tự invalidate cache sau switch | Observer (domain events) | `EventBus`: `AccountSwitched`, `SessionActivated`… |
| `if (process.platform…)` rải rác | Strategy | `ClaudeSessionManager`, `TerminalLauncher` |
| `inspectScopeDir` + chuỗi `hasOwnConfig` viết cứng từng loại | Strategy + Registry | `ComponentKindRegistry` (setup map hiện có) |
| Cache `/usage` 90s + gộp request | Decorator | `CachedUsageLimitsReader` bọc `ClaudeUsageLimitsReader` |
| Nối dependency, bỏ trạng thái toàn cục | Composition Root (DI thủ công) | `composition-root.ts` |

### 3.6 SwitchAccount thành saga

```ts
interface SagaStep<C> { readonly name: string; execute(ctx: C): Promise<void>; compensate?(ctx: C): Promise<void>; }
```

1. `AcquireMachineLock`: switch, limits, activate đều giữ lock (hết B1).
2. `VerifySessionsMatchPreview`: session phải khớp danh sách user đã xác nhận (N2); danh sách gồm **mọi** session, kể cả tổ tiên (D6).
3. `StopSessions`: không bù trừ được nên đặt trước mọi bước ghi.
4. `SnapshotLive`: backup `~/.claude.json`; journal chỉ ghi **fingerprint** token, không ghi token.
5. `ParkCurrentToken` → `BringTargetToken` → `ClearTargetVault`: mỗi bước idempotent, có `compensate`.
6. `VerifyIdentity`: identity live phải bằng target, nếu không thì bù trừ toàn bộ.
7. Publish `AccountSwitched`: subscriber invalidate cache limits, ghi audit.

Khởi động server/CLI: `RecoverPendingOperations` dùng fingerprint để biết token nào đang ở đâu, rồi roll-forward hoặc rollback.

### 3.7 Lớp cách ly Claude Code (ACL)

- Mọi hiểu biết về file/định dạng của Claude Code chỉ nằm trong `infrastructure/claude-code/`.
- `AccountScopedKeyPolicy`: danh sách key thành **file dữ liệu** có `checkedAt` + version Claude Code; lệnh chẩn đoán liệt kê key lạ khớp `/cache|account|org|subscription|passes|growthbook/i` (B5).
- `ClaudeCodeCompatibilityProbe` chạy lúc khởi động và trước switch: `claude --version` + kiểm tra giả định. Version lạ → banner cảnh báo. Giả định sai → **khoá switch** thay vì làm sai (N1).
- Gộp 2 bản spawn/`killTree` vào `ClaudeCliRunner`; bỏ `shell:true` bằng cách tự tìm đường dẫn `claude`.

### 3.8 Frontend

- Lit component theo khối UI hiện có: `<account-list>`, `<account-card>`, `<usage-limits>`, `<token-usage>`, `<connect-account-dialog>`, `<delete-account-dialog>`, `<project-memory-section>`…
- `Store` observable (thay các `Map` rời + `localStorage` rải rác); `ApiClient` class trả DTO có kiểu; `ActionRegistry` (bỏ fallback ngầm sang `/terminal`).
- Render theo `state` + `allowedActions`; cập nhật từng phần thay vì `innerHTML` cả danh sách. Template của Lit tự escape.
- Gom helper định dạng (`planLabel`, giờ, ngày, token) vào `account-format.ts`; một component `<account-profile>` thay cho 3 bản `<dl>`.

### 3.9 Lỗi & i18n

`DomainError(code, params)` với mã ổn định (`ACCOUNT_NOT_FOUND`, `ACTION_NOT_ALLOWED`, `TARGET_NOT_LOGGED_IN`, `UNKNOWN_LIVE_ACCOUNT`, `IDENTITY_MISMATCH`, `LOCKED`, `INCOMPATIBLE_CLAUDE_VERSION`…). `HttpErrorMapper`: code → status (404/409/423/400) + câu tiếng Việt; lỗi khác → 500 + message chung, chi tiết chỉ ghi log. CLI dùng bảng ASCII (bỏ `ascii()`).

### 3.10 Đóng tất cả session khi switch (D6)

Vấn đề: nếu server chạy từ trong một session Claude Code, session đó là **tổ tiên** của server. Đóng nó bằng `taskkill /T` (cả cây) thì cây con gồm luôn server, nên server chết **trước khi kịp chuyển token**.

Cách làm:
1. Tiến trình làm switch chỉ loại trừ **chính nó**. Mọi session Claude Code CLI khác đều bị đóng.
2. Session không phải tổ tiên: đóng cả cây (`/T`) như hiện tại.
3. Session là tổ tiên: chỉ đóng **đúng tiến trình đó**, không kèm `/T`, để tiến trình đang switch còn sống. Trên Windows, tiến trình con không tự chết khi cha chết.
4. Đóng **tất cả xong rồi mới ghi file**. Nếu tiến trình switch vẫn bị chết theo (vd Claude Code gom tiến trình con vào Job Object), lúc đó chưa có file nào bị ghi, nên không hỏng gì. Chỉ cần chạy switch lại.
5. **Đã kiểm chứng (07/10/2026, Claude Code 2.1.292, `npm run test:real-claude`):** đóng session Claude tổ tiên không kèm `/T` thì tiến trình đang switch sống tiếp, nên không cần tiến trình helper. Lưu ý: điều này đúng với `claude.exe` native; một tổ tiên là **Node** (libuv) thì kéo con chết theo (job object kill-on-close), nhưng switch chỉ đóng tiến trình Claude Code, không đóng `npm`/`node --watch` trên đường tới server. Không bao giờ đóng `conhost.exe` trực tiếp.

Phạm vi (owner chốt 07/10/2026): **chỉ Claude Code**.
- Đóng: mọi tiến trình Claude Code (npm, native installer, VS Code extension, Agent SDK), **kể cả** cầu nối Claude in Chrome (`claude --chrome-native-host`). Đây là tiến trình Claude Code; Chrome tự mở lại khi extension cần, lúc đó nó đọc token của account mới. Phase 0 kiểm chứng Claude in Chrome kết nối lại được sau switch.
- Không đụng: app Claude Desktop (nằm ngoài phạm vi, dùng đăng nhập riêng).

---

## 4. Kiểm chứng khả năng mở rộng (chỉ trên giấy, KHÔNG làm)

Mục đích: xác nhận kiến trúc §3 cho phép thêm một tính năng **phức tạp** mà không phải sửa lan ra khắp nơi.
Ví dụ dùng để thử: *quản lý nhiều bộ harness (skills, hooks, rules, guards…), áp dụng và gắn theo account*.

| Tính năng giả định cần gì | Kiến trúc hiện tại | Kiến trúc đích: điểm mở rộng |
|---|---|---|
| Model + lưu trữ dữ liệu mới | Thêm file JSON + đọc/ghi thủ công như `session-activations.json` | Entity mới trong `domain/` + Repository mới |
| Ghi nhiều file vào `~/.claude`, có thể hỏng giữa chừng | Không có cơ chế → lặp lại lỗi B2 | Tái dùng `SagaRunner` + `OperationJournal` |
| Không chạy song song với switch/`claude -p` | Không có → lặp lại lỗi B1 | Tái dùng `MachineLock` |
| Đọc từng loại thành phần (skill, hook, rule…) | Viết cứng trong `inspectScopeDir` + chuỗi `hasOwnConfig` | Thêm class vào `ComponentKindRegistry` |
| Chạy kèm khi switch account | Phải sửa thẳng `switchToAccount` | Subscriber của `AccountSwitched` hoặc thêm một `SagaStep` |
| Thao tác mới trên UI/API/CLI | Sửa route `switch` + `if` ở `app.js` + renderer | Use case mới + dòng trong `Router` + handler trong `ActionRegistry` |
| Thao tác nguy hiểm cần passkey | Copy pattern từ `delete-account-dialog.js` | Decorator/guard dùng chung cho use case cần step-up |
| Claude Code đổi định dạng file | Hỏng âm thầm | Chỉ sửa ACL; probe báo trước |

**Tiêu chí chấp nhận kiến trúc:** mỗi dòng ở cột phải phải chỉ cần **thêm** class/file mới, không sửa class đang có (ngoài đăng ký ở composition root). Dòng nào phải sửa nhiều module là lỗ hổng kiến trúc, cần bổ sung trước khi kết thúc Phase 4.

---

## 5. Lộ trình

### Phase 0 — Sửa lỗi an toàn (S, không đổi kiến trúc) — **XONG 07/10/2026, chờ review**
- [x] User commit code hiện tại (N9).
- [x] B1: `MachineLock` (`lib/system/machine-lock.js`) + `accountSwitchLock`; `claude -p`, login, logout bị chặn (đồng bộ, ngay trước spawn) khi đang switch; lỗi hạn mức không còn bị cache.
- [x] B2: `FileSnapshot` + rollback từng byte + kiểm tra kết quả trên đĩa sau khi ghi; `io` inject được để test lỗi ở từng bước.
- [x] B3: `VaultIdentityGuard` (sai account → khôi phục kho); trạng thái `identityMismatch` ("Sai account"); switcher từ chối kho chứa account khác; không đăng nhập lại account đang dùng.
- [x] B4 + N2 + D6: `GET switch-preview`, `POST switch { confirmedPids }` (409 khi có session mới); inventory = tiến trình OS + `claude agents --json`; kế hoạch đóng thuần (`planTermination`); popup dashboard; CLI in danh sách + `[y/N]` / `--yes`; bỏ chặn `CLAUDECODE=1`.
- [x] B6: `usageById.clear()` mỗi lần load.
- [x] N4: thêm passkey cần step-up `add-passkey:owner`; thêm: mã setup rỗng không còn "khớp" khi chưa phát mã.
- [x] Tài liệu: README, CLAUDE.md, handbook 06/08, `package.json`, cảnh báo ở plan 01.
- [x] **Phát hiện khi test thật:** nút "Mở Claude"/"Tiếp tục session" mở cửa sổ PowerShell biến mất trong 5s (`spawn` detached). Sửa: mở qua `cmd /c start`, có test thật.
- [x] **--dangerously-skip-permissions (08/10/2026):** một hằng số `SKIP_PERMISSIONS_FLAG` cho mọi đường mở Claude (terminal run/continue/login, `claude -p`), test chặn quên cờ (kể cả `claude-switch.ps1`). Test thật theo kịch bản của chủ máy: tạo file abcd → đọc → ghi thêm → đọc → xoá (file NGOÀI thư mục làm việc) → mở google.com; có cờ / không cờ / đối chứng `default`.
- [x] **Phát hiện:** `npm start`/`npm run dev` đưa `~/node_modules/.bin` lên PATH → mọi `claude` do dashboard mở là bản cũ 2.1.224 (`~/package.json` có `@anthropic-ai/claude-code`). Sửa: `claudeEnvFor` bỏ các mục `node_modules.bin` khỏi PATH.
- [x] **Phát hiện:** Windows tái dùng PID → chuỗi cha-con giả (explorer.exe "là con" của cmd.exe mới). Sửa: `ProcessTree` chỉ nhận liên kết khi cha được tạo trước con (`CreatedMs`).
- [x] **Phát hiện:** `start` chỉ coi đối số đầu là tiêu đề khi có ngoặc kép; Node chỉ thêm ngoặc khi có dấu cách → `openConsoleWindow` tự quote.
- [ ] Còn mở: test cửa sổ tương tác (bị kẹt trước tin nhắn đầu, chưa rõ nguyên nhân, đã bỏ); VS Code extension chưa đặt `claudeCode.initialPermissionMode` (lịch sử: mọi session VS Code chạy `auto`); cảnh báo DEP0190 (`shell:true` + args) xử lý ở Phase 3 (`ClaudeCliRunner`).
- Test: `npm test` 98/98; `npm run test:real-claude` 5/5 (Claude Code 2.1.292).

### Phase 1 — Lưới an toàn + công cụ (M, không đổi hành vi) — **XONG 09/10/2026, chờ review**
- [x] Thêm seam tối thiểu để test được: biến môi trường `CAD_HOME` (thay `os.homedir()`), `CAD_DATA_DIR`, `CAD_ACCOUNTS_FILE`, và `createServer({ auth })` để test HTTP không cần Windows Hello.
- [x] Viết **characterization test** (§6.3) cho toàn bộ hành vi hiện tại trước khi refactor.
- [x] TypeScript (D1): `tsconfig` (`strict`, `erasableSyntaxOnly`, `noEmit`), script `typecheck`; ESLint + Prettier theo style hiện có; `dependency-cruiser`.
- [x] Script `npm run check` = typecheck + lint + test (chạy trước mỗi commit).
- Ghi chú triển khai:
  - Seam: `CAD_HOME` (`lib/system/home-dir.js`; `claudeEnvFor` đặt `USERPROFILE`/`HOME` = sandbox cho mọi `claude` app mở), `createRequestHandler({ port, auth, accountDeps })`, `sessionControl` tiêm vào switch; CLI dùng `CAD_PROCESS_FIXTURE` (bị từ chối nếu `CAD_HOME` không phải sandbox).
  - Test không bao giờ chạy Claude thật: `test/support/fake-claude.mjs` đứng đầu PATH và tự từ chối nếu home không phải sandbox.
  - TypeScript **6.0.3**, không dùng 7.x: `typescript-eslint` 8.70 chỉ hỗ trợ TS < 6.1 (kiểm tra 09/10/2026).
  - Prettier chỉ áp cho code TS mới (`src/`, `web/`), không reformat code cũ (tránh diff khổng lồ); code cũ được format khi chuyển sang `src/`.
  - Characterization ghi lại cả hành vi sẽ đổi có chủ đích ở Phase 2+: mọi lỗi → HTTP 400 (B8); vault mới tạo khi switch chưa có marker gộp (B7).
- Test: `npm run check` xanh; 130 test (98 cũ + 32 mới).
- **Xong khi:** characterization test phủ mọi endpoint `/api/accounts/*` + CLI `list/switch/pick`. **Dừng review.**

### Phase 2 — Nền móng (M) — **XONG 10/10/2026**
- [x] Khung `src/` theo §3.2; `composition-root.ts`; chuyển dần file `.js` sang `.ts`.
- [x] `DomainError` + `HttpErrorMapper` + `i18n` (B8, N5).
- [x] `Router` dạng bảng + controllers; sửa `readBody` (N8).
- [x] Bọc trạng thái toàn cục (N6) thành instance class tạo ở composition root: **phần thuộc Phase 2** (xem ghi chú).
- [x] Gom helper trùng lặp (`readJson`, `writeJsonAtomic`, mtime). spawn/killTree: Phase 3 (`ClaudeCliRunner`).
- [x] D3: app data sang `%LOCALAPPDATA%` qua một `AppPaths` được inject, migrate một lần.
- Ghi chú triển khai:
  - Mã lỗi có kiểu: `ErrorParams` (mã → kiểu tham số); câu tiếng Việt và HTTP status là bảng `Record<ErrorCode, …>` nên thiếu mã là lỗi biên dịch. 60 chỗ `throw` trong `lib/` đã chuyển; 3 lỗi lập trình nội bộ cố ý giữ `Error`.
  - Đổi hành vi có chủ đích (characterization test đã cập nhật): 404/409/403/423/502/504 thay cho 400; 401 chỉ cho "chưa đăng nhập" (trang coi 401 là bị khoá); response có `code`; lỗi lạ → 500 + câu chung, chi tiết chỉ ở log.
  - Luật phân tầng bắt được `interfaces` dùng `fs`: file tĩnh và watcher dev chuyển sang `src/infrastructure/web`, truyền vào handler.
  - Mọi ghi file trạng thái của app giờ atomic (trước đây `accounts.json`, `passkeys.json`, `settings.local.json` dự án ghi thẳng). File của dashboard hỏng → `APP_DATA_FILE_INVALID`, không bao giờ coi là rỗng (sẽ bị ghi đè, mất account/passkey; passkey rỗng còn in mã setup mới).
  - N6 đã xử lý: session, challenge, mã setup, cache passkey, thư mục sổ tay. Còn lại theo tầng sở hữu: `identityCache` (live config) và `cache/inFlight` (limits), `running` (activate), `sessions` (login), `fileCache` (usage) → Phase 3 (ACL); `cachedDefs` (registry) → Phase 4 (`JsonAccountRepository`).
  - Migration D3 chạy ở cả server và CLI trước mọi lần đọc; chỉ copy khi đích chưa có, kiểm tra từng byte, xoá bản cũ sau khi kiểm tra; trùng tên khác nội dung giữ cả hai; bỏ qua khi còn khoá switch cũ; bỏ qua khi `CAD_DATA_DIR`/`CAD_ACCOUNTS_FILE` được đặt.
- Test: `npm run check` xanh; 163 test.

### Phase 3 — Lớp cách ly Claude Code (M) — **XONG 10/10/2026**
- [x] `ClaudeConfigLayout`, `CredentialsFile`, `StateFile`, `AccountScopedKeyPolicy` (file dữ liệu + lệnh chẩn đoán, B5), `TranscriptUsageReader`, `UsageTextParser`, `ClaudeCliRunner` (bỏ `shell:true`).
- [x] `ClaudeCodeCompatibilityProbe` + banner + khoá switch khi giả định sai (N1).
- [x] `ScopeDirInspector` + `ComponentKindRegistry` (setup map hiện có, bỏ chuỗi `hasOwnConfig`).
- Ghi chú triển khai:
  - `claude` trên máy là shim npm (`C:\nvm4w\nodejs\claude.cmd`) trỏ tới `node_modules\@anthropic-ai\claude-code\bin\claude.exe` (Claude Code 2.1.295). `ClaudeCliRunner` đọc `package.json` của gói để spawn thẳng `claude.exe`, không shell; shim lạ (cả `claude` giả của test) chạy qua `cmd.exe` với tham số quote tường minh và từ chối ký tự đặc biệt. DEP0190 hết. `npm run test:real-claude` 5/5 trên đường chạy mới.
  - Port đầu tiên ở `application/ports`: `ClaudeCli`, `ClaudeSessionManager` (kế hoạch đóng tiến trình chuyển vào adapter, dùng snapshot mới), `ClaudeCompatibility`, `ActivationRepository`, `ClaudeConfigLocation`. Use case đầu tiên: `StartUsageWindow`.
  - N6 còn lại đã xử lý: `identityCache` bỏ hẳn (đọc mới mỗi lần, ~0.8 ms cho `~/.claude.json` 150 KB), limits/login/activate/usage là instance tạo ở composition root. Còn `cachedDefs` của registry → Phase 4.
  - Kiểm tra chặn của probe chỉ đọc file (không spawn) nên chạy được trước mỗi switch; cảnh báo version chỉ ở banner (tải 1 lần/trang) và `doctor`.
  - B5: không tự thêm key vào danh sách (ý nghĩa không có tài liệu). `doctor` trên máy owner (10/10/2026) liệt kê 11 key chưa phân loại, xem câu hỏi mở cho owner.
  - Golden test setup-map chứng minh refactor không đổi JSON frontend nhận.
  - **Sự cố:** chạy thử `claude-switch doctor` không kèm `CAD_*` đã kích hoạt migration D3 trên dữ liệu thật (không mất gì, dữ liệu ở `%LOCALAPPDATA%\claude-account-dashboard`). Quy tắc: chạy tay luôn dùng sandbox.
- Test: `npm run check` xanh; 187 test.

### Phase 4 — Domain account + use case + saga (L) — **XONG 10/10/2026, chờ review**
- [x] `Account` (entity + `ProfileSnapshot`), `deriveAccountState` (draft / active / ready / disconnected / **mismatch**), `AccountPolicy` (bảng thao tác theo trạng thái, `assertAllowed` ném lỗi cụ thể UI đã biết giải thích); `JsonAccountRepository` (cache mtime theo instance: hết N6 cuối cùng `cachedDefs`), `JsonActivationRepository`.
- [x] Use case: `AccountReader` (view = field cũ + `state` + `allowedActions`), `AccountQueries`, `ConnectAccount`, `AccountSessionActions`, `AccountUsage`, `RemoveAccount`, `StartUsageWindow`, `ProjectMemory`. Mỗi thao tác gọi `assertAllowed`; step-up gọi bên trong use case (`StepUpVerifier`).
- [x] `runSaga` + `JsonOperationJournal` + `RecoverPendingSwitch` (lúc khởi động server và CLI); `SwitchAccount` theo §3.6 (snapshot → park → bring → clear → verify, bù trừ = khôi phục từng byte).
- [x] `InProcessEventBus`; xoá cache hạn mức và audit log (`<data>/audit.jsonl`) là subscriber.
- [x] CLI `claude-switch` gọi cùng use case (cùng lock, cùng journal): `src/interfaces/cli/claude-switch-cli.ts`, `scripts/claude-switch.mjs` chỉ còn là điểm vào. Mã thoát 0/1/2/3/4.
- [x] Marker `.merged-into-live.json` ghi ngay khi tạo kho (B7).
- [x] Bỏ account giả "live" (N7): project memory báo chủ của config live.
- [x] `lib/` xoá hẳn.
- [x] Rà bảng §4 (kết quả ở dưới).
- Lệch so với kế hoạch (có chủ ý):
  - **Gộp legacy không chạy lúc khởi động** như dự kiến `migrations/001-…`: gộp ghi vào cùng file mà các session Claude Code đang chạy ghi, nên chỉ an toàn khi mọi session đã đóng. Vẫn ở trong switch, sau bước đóng session. Xoá account kèm thư mục khi kho còn dữ liệu chưa gộp → `LEGACY_DATA_NOT_MERGED` (trước đây: gộp luôn lúc xoá, khi session có thể đang chạy).
  - Thêm trạng thái `mismatch` (kho đăng nhập account khác, B3) thay vì cờ rời `identityMismatch` (cờ vẫn trả cho UI cũ).
  - Policy chặt hơn hành vi cũ (characterization test đã cập nhật): đăng nhập web/terminal chỉ cho nháp, mất kết nối, sai account; "Bắt đầu phiên" chỉ cho account `ready`; hạn mức chỉ cho account đã kết nối. Dashboard cũ vốn không hiển thị các nút này ở trạng thái khác.
  - Switch sang chính account đang dùng: trả về ngay, không lấy khoá, không đóng session.
  - Recovery chỉ dựa vào fingerprint token trên đĩa (không dựa vào bước cuối ghi được trong journal): token đích đang ở live → hoàn tất (đưa hồ sơ đích về `~/.claude.json`, xoá bản thừa trong kho); token cũ ở live → trả lại; khác → giữ journal + cảnh báo.
- Kết quả rà §4 (code thật, không chỉ trên giấy):

  | Dòng | Kết quả |
  |---|---|
  | Model + lưu trữ mới | Đạt: entity trong `domain/` + port + adapter `persistence/`, đăng ký ở `app-services.ts` |
  | Ghi nhiều file | Đạt **sau khi sửa**: journal ban đầu chỉ biết record `switch`; nay `OperationRecord` chung, saga mới chỉ thêm kiểu record + recovery riêng |
  | Không chạy song song với switch | Đạt: `MachineLockPort`; `ClaudeCliRunner` tự kiểm tra trước mỗi spawn dùng token |
  | Loại thành phần mới | Đạt (Phase 3): `COMPONENT_KINDS` |
  | Chạy kèm khi switch | Đạt: subscriber `AccountSwitched`; cần chạy *trong* giao dịch thì thêm `SagaStep` vào `TOKEN_MOVE_STEPS` (sửa 1 mảng, chấp nhận được) |
  | Thao tác mới UI/API/CLI | Backend đạt (`AccountAction` + dòng policy + use case + route). `ActionRegistry` frontend → Phase 5 |
  | Thao tác cần passkey | Đạt: use case gọi `StepUpVerifier`; thêm 1 tên vào `STEP_UP_ACTIONS` (đăng ký) |
  | Claude Code đổi định dạng | Đạt (Phase 3): chỉ sửa ACL; probe báo trước |
- Test: `npm run check` xanh; 217 test (unit cho use case với port giả trong `test/support/account-fakes.ts` + `switch-fakes.ts`; saga cài lỗi ở từng lần ghi; crash ở từng lần ghi rồi recovery). Chạy thử server + CLI trên sandbox `CAD_*` (`PORT=4399`).
- Sửa thêm nhờ test: tắt memory dự án chưa bật bị từ chối trước khi hỏi Windows Hello; danh sách dự án giữ cách viết đường dẫn của registry; `npm run dev` theo dõi `src/` (trước đó vẫn theo dõi `lib/` đã xoá).
- **Xong khi:** API trả `state` + `allowedActions`; characterization test vẫn xanh. **Dừng review.**

### Phase 5 — Frontend (M) — **XONG 10/10/2026**
- [x] Dọn trước Phase 5 (rà lại Phase 0–4): câu tiếng Việt ngoài `i18n/` thành mã lỗi (`LOGIN_WRONG_ACCOUNT`, `LOGIN_TIMEOUT`; `FileSnapshot` ném lỗi tiếng Anh; `RecoverPendingSwitch` trả report, câu ở `i18n/recovery-messages-vi.ts`); `STEP_UP_ACTIONS` thành danh sách dùng chung ở domain (`step-up-purpose.ts`), use case + route step-up cùng dùng; `legacy-config-merge.ts` (202 dòng) tách phần chép file sang `legacy-folder-file-merge.ts`.
- [x] esbuild + Lit (D2): `web/` (TS) → `dashboard/dist/` (`npm run build`; `npm start`, `test:ui` tự build; `npm run dev` = esbuild watch + `node --watch` trong `scripts/dev.mjs`). `web/tsconfig.json` có DOM; `npm run typecheck` kiểm cả hai.
- [x] `Store` (+ `StoreController` cho Lit), `ApiClient` (một method có kiểu mỗi endpoint), `ActionRegistry` (lệnh → hành động policy; lệnh lạ = lỗi, bỏ fallback ngầm sang `/terminal`), `account-format.ts`, `<account-profile>` (một bản thay 3 `<dl>`).
- [x] Màn hình accounts → usage → project memory: component Lit render theo `state` + `allowedActions` (không còn đọc `connected`/`isActive`/`identityMismatch` để quyết định nút/panel). Handbook: chuyển sang TypeScript + bundle + `ApiClient`; Markdown và sơ đồ setup vẫn dựng HTML bằng chuỗi (`esc()`), vì nội dung Markdown không có dạng component.
- [x] DTO một nguồn: `web/` `import type` từ `src/` (luật depcruise mới: chỉ type, không bao giờ adapter; đã thấy đỏ với một import giá trị).
- Ghi chú triển khai:
  - Component render vào **light DOM**, host `display: contents`: CSS cũ, id, selector test giữ nguyên. Luật layout số 3 (một cột) được mở rộng để nhìn xuyên host `display: contents` (chặt hơn, không nới).
  - So ảnh từng pixel với bản gốc (`node test/ui/compare-screenshots.mjs <baseline>`): bố cục giống hệt ở mọi trạng thái × 4 độ rộng; khác biệt chỉ là đường dẫn sandbox ngẫu nhiên, giờ hiện tại, đồng hồ trang chủ và vài glyph ở ranh giới text node của Lit.
  - Test mới `test/ui/dashboard-actions.ui.js`: bấm thật Bắt đầu phiên, Mở Claude, switch (đổi `~/.claude` trên sandbox), đăng xuất, kết nối account qua web login, chặn trùng + huỷ nháp, mở ô sơ đồ setup + hàng bảng cơ chế. Đã thấy đỏ khi cố tình làm hỏng một lệnh.
  - Đổi hành vi nhỏ có chủ ý: hạn mức cũ giữ trên màn hình trong lúc tải lại (trước đây nháy "…"); hàng account không mất ô nhập code đăng nhập khi tự làm mới.
  - API vẫn trả các cờ cũ (`connected`, `isActive`, `identityMismatch`, `everConnected`): popup kết nối dùng `connected`, sơ đồ setup và CLI cũng dùng; bỏ chúng là đổi hợp đồng API, để lại.
- Test: `npm run check` xanh; 215 test + 20 test giao diện (16 bố cục + 4 thao tác thật).

### Sau Phase 5
- 10/10/2026: giao diện trang Accounts làm lại theo `mockups/account-management-v1.html` (thẻ "Đang dùng", lưới thẻ, token usage; chỉ hiện thông tin cần, giải thích để trong ⓘ). Banner tương thích chỉ hiện khi switch bị khoá.
- 10/10/2026: **gỡ hẳn Sổ tay** (trang, nội dung `handbook/*.md`, API `/api/handbook`, sơ đồ setup + `COMPONENT_KINDS` ở server, test) theo yêu cầu owner: sẽ làm lại theo plan mới. Bản cũ ở commit `9cb195c`.

- 10/10/2026: trang chủ chuyển sang TypeScript (`web/home/`, build `public/dist/`); nền trời, mốc giờ, hiệu ứng thẻ theo chuột, API passkey dùng chung (`web/shared/`, `public/ambient-sky.css`) thay cho 2 bản riêng.

- 10/10/2026: tài liệu cho agent: `AGENTS.md` (nguồn duy nhất, `CLAUDE.md` import), `docs/` (tầm nhìn, thiết kế, kiến trúc, chuẩn code, quyết định, lộ trình, vận hành), `.claude/rules/` theo đường dẫn, `test/unit/project/` kiểm luật. Từ nay trạng thái và việc dở theo dõi ở `docs/project-roadmap.md`.

### Việc còn mở (sau Phase 5)
- VS Code extension chưa đặt `claudeCode.initialPermissionMode` (Phase 0); test cửa sổ tương tác đã bỏ (Phase 0).
- Strategy theo OS (§3.5) chưa tách: `process.platform` còn trong `os/kill-process-tree.ts`, `os/process-terminator.ts`.
- Contract test theo version Claude Code (`test/fixtures/claude-code/<version>/`, §6.1) chưa có.
- Độ phủ thấp: `open-console-window.ts`, `claude-terminal-launcher.ts`, route passkey (`auth-routes.ts`).
- Owner id `'live'` khi `~/.claude` không thuộc account nào (nhãn trong setup map / project memory, không còn là account giả).
- Câu log console server còn tiếng Việt trong infrastructure (migration dữ liệu, mã setup passkey, dev): là chữ cho người đọc console, không phải lỗi ném ra.

---

## 6. Chiến lược test

### 6.1 Tháp test

| Tầng | Kiểm tra gì | Công cụ | Chạm đĩa thật? |
|---|---|---|---|
| Unit — domain | `AccountPolicy`, state machine, value objects, parser `/usage`, aggregator | `node:test` | Không |
| Unit — application | Use case với **fake port** (fake repository, fake TokenVault, fake SessionManager, fake Clock) | `node:test` | Không |
| Saga | Hỏng ở **từng bước** → compensate đúng; crash giữa chừng → `RecoverPendingOperations` đưa về trạng thái nhất quán | `node:test` + fake ports có lỗi cài sẵn | Không |
| Contract — ACL | Adapter đọc đúng fixture thật của Claude Code (đã xoá dữ liệu cá nhân, token giả), đặt tên theo version | `node:test` + `test/fixtures/claude-code/<version>/` | Thư mục tạm |
| Integration — filesystem | Switch thật trên temp home: token chỉ ở một chỗ, key theo account đi cùng, state dùng chung giữ nguyên | `node:test` + `fs.mkdtemp` | Thư mục tạm |
| Integration — HTTP | Mọi endpoint qua `createServer({ auth: fakeAuth })` trên port ngẫu nhiên, temp home, temp data dir | `node:test` + `fetch` | Thư mục tạm |
| Integration — CLI | `claude-switch.mjs list/switch/pick` với `CAD_HOME` tạm | `node:test` + `child_process` | Thư mục tạm |
| Thủ công | Checklist §6.5 trên bản copy `PORT=4399` | Trình duyệt | Bản copy |

Không test nào được đụng `~/.claude` thật, `accounts.json` thật hay `data/` thật. Thêm guard trong helper test: từ chối chạy nếu `CAD_HOME` trỏ tới home thật.

### 6.2 Test cho Phase 0 (viết trước khi sửa, thấy đỏ rồi mới sửa)

| Lỗi | Test |
|---|---|
| B1 | Giữ lock giả lập → `readUsageLimits`/activate chờ hoặc bỏ qua; hai switch đồng thời (server + CLI) → một bên nhận `LOCKED` |
| B2 | Cài lỗi EPERM vào **từng** lần ghi trong `switchActiveAccount` → sau đó: token mỗi account nằm đúng một chỗ, identity live khớp token |
| B3 | Reconnect bằng account có uuid khác → lỗi `IDENTITY_MISMATCH`, `accounts.json` không đổi |
| B4 | Danh sách tiến trình có session tổ tiên → session đó **có** trong danh sách bị đóng; tổ tiên bị đóng không kèm cây con (`/T`), các session khác đóng cả cây; tiến trình đang switch không bao giờ nằm trong danh sách |
| B4 (thật) | Chạy server **từ trong** một session Claude Code trên bản copy + temp home, bấm switch → session đó bị đóng, token chuyển xong, identity live = target. Nếu tiến trình switch bị chết theo: không có file nào bị ghi dở (journal/test B2) |
| B6 | Render popup Xoá sau khi account không còn active → không có dòng usage |
| N4 | `register/options` khi đã có passkey mà thiếu assertion step-up → 401/400 |

### 6.3 Characterization test (Phase 1, trước khi refactor)

Ghi lại hành vi **hiện tại** để refactor không làm đổi:
- `GET /api/accounts`: thứ tự (active đầu), lọc draft/chưa từng kết nối, cập nhật snapshot.
- Vòng đời draft: tạo → login (fake `ClaudeCli`) → commit/discard; chặn trùng uuid.
- Xoá: chặn account active, bắt buộc step-up, `deleteDir` chỉ xoá `~/.claude-*`.
- Switch: luồng đầy đủ trên temp home, gồm cả lần gộp legacy đầu tiên.
- Limits: cache 90s, `fresh=1`, gộp request trùng, lỗi trả `{ error, limits: [] }`.
- Usage: chỉ account active; số liệu khớp fixture transcript.
- Terminal: chỉ account active (trừ mode `login`), lệnh đúng theo mode.
- CLI: output `list`, `switch` theo email/id/một phần email, báo lỗi khi mơ hồ.

### 6.4 Quy tắc

- Mỗi bước refactor: `npm run check` xanh trước khi sang bước tiếp.
- Sửa lỗi: viết test tái hiện (đỏ) trước, sửa sau (xanh).
- Không xoá characterization test khi refactor. Chỉ đổi khi hành vi thay đổi **có chủ đích**, và ghi rõ lý do trong commit.
- Mục tiêu độ phủ: `domain` + `application` ≥ 90% dòng; `infrastructure/claude-code` ≥ 80% (đo bằng `node --test --experimental-test-coverage`).

### 6.5 Checklist thủ công (bản copy `PORT=4399`, temp home)

Đăng nhập passkey · danh sách + badge đúng · xem trước và switch qua lại 2 account · "Bắt đầu phiên" · hạn mức + Làm mới · token usage · kết nối account mới (Lưu/Huỷ) · kết nối lại · đăng xuất · xoá (có/không xoá kho) · mở terminal / tiếp tục session · memory dự án bật/tắt · sổ tay sửa/lưu · `claude-switch` từ PowerShell.

---

## 7. Cập nhật quy ước (sau khi chốt §2, sửa `CLAUDE.md` + `README.md`)

- Tầng và quy tắc phụ thuộc như §3.1; chỉ `infrastructure` chạm I/O.
- Mỗi use case một class có `execute(input)`; controller/CLI chỉ map input/output.
- Thao tác mới cho account = thêm `AccountAction` + dòng trong `AccountPolicy` + use case + handler trong `ActionRegistry`.
- Mọi thao tác ghi nhiều file = saga có journal; mọi thao tác chạm token/`~/.claude` = giữ `MachineLock`.
- Không `throw new Error('<câu tiếng Việt>')` trong domain/application: dùng `DomainError(code)`.
- Test theo §6; `npm run check` xanh trước mỗi commit.

## 8. Rủi ro

| Rủi ro | Giảm thiểu |
|---|---|
| Refactor làm hỏng luồng chuyển token | Phase 0 + characterization test trước; strangler từng bước; test saga cài lỗi từng bước; chạy thử trên bản copy |
| Refactor kéo dài, code nửa cũ nửa mới | Mỗi phase để lại codebase chạy được; điểm dừng review D4 |
| Type stripping còn giới hạn | `erasableSyntaxOnly`; khai báo field tường minh |
| Phạm vi phình sang tính năng mới | §0 "ngoài phạm vi"; tính năng mới chỉ bắt đầu sau Phase 4 |

## 9. Câu hỏi mở

Quyết định thiết kế đã chốt ở §2 và §3.10. Còn lại cho owner:

1. Phân loại 11 key trong `~/.claude.json` mà `claude-switch doctor` báo chưa phân loại (theo account hay dùng chung): `autoCompactWindowsCache`, `cachedChromeExtensionInstalled`, `cachedExperimentData`, `cachedExperimentFeatures`, `cachedGrowthBookFeatures`, `cachedGrowthBookFeaturesAt`, `hasVisitedPasses`, `lastPlanModeUse`, `passesLastSeenRemaining`, `passesUpsellSeenCount`, `promoStartupStatusCache`. Chưa phân loại = dùng chung (không đi theo account khi switch).
2. Repo vẫn nằm trong OneDrive và chưa có git remote: nên có bản sao lưu ngoài máy.
3. ~~Duyệt các thay đổi hành vi có chủ ý của Phase 4~~ (đã duyệt 10/10/2026).
