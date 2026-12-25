# Codebase summary (bản đồ thư mục)

Mỗi thư mục / file chính làm gì. Kiến trúc và lý do: `docs/system-architecture.md`. Cập nhật file này
khi thêm, đổi tên hoặc xoá module (một phần của Definition of Done).

```
AGENTS.md                         Điểm vào cho MỌI agent: dự án là gì, luật bất biến, đọc gì, Definition of Done
CLAUDE.md                         Import @AGENTS.md + điều riêng cho Claude Code
.claude/settings.json             Hook cho agent: .claude/hooks/agent-guard.mjs (chặn chạy không sandbox, đụng token thật; hỏi trước commit),
                                  .claude/hooks/verify-before-stop.mjs (check:fast khi agent sửa code rồi dừng)
.claude/rules/                    Luật theo đường dẫn (tự nạp khi agent đụng file khớp): frontend, claude-code-acl, tokens-and-switch, tests
docs/                             Tầm nhìn, thiết kế, kiến trúc, chuẩn code, quyết định, lộ trình, vận hành, bản đồ này
learning/                         Site học Claude Code cá nhân của chủ máy (HTML tĩnh, mở bằng file://), không thuộc app: bài khái niệm,
                                  case study, cẩm nang; learning/README.md = cách thêm bài; tools/session-usage-report.mjs đọc transcript
mockups/                          Mockup giao diện (HTML tĩnh, dữ liệu mẫu). Hiện chỉ còn staging-1/: v1/ = thiết kế UI mới ĐÃ CHỐT
                                  ("TTY", quyết định 69), index.html = trang review, shared/ = dữ liệu mẫu, thời gian, logo (brand/);
                                  review-log.md = nhận xét + điều cần tránh; luật vòng mockup: mockups/CLAUDE.md (quyết định 67)
plans/                            Plan chi tiết từng đợt (02 = lịch sử refactor; 01 SQLite cần viết lại)
server.js                         Kiểm Node ≥ 24, đọc dòng lệnh, gọi composition root, listen (lỗi khởi động → lý do tiếng Việt, thoát 1)
.gitattributes / .npmrc           Xuống dòng cố định (LF; .bat/.cmd CRLF) / chặn npm install trên Node < 24
restart.bat                       Bấm đúp: tắt server đang chạy ở port (stop-dashboard.ps1) rồi npm start trong cửa sổ đó
src/                              Kiến trúc Ports & Adapters (plan 02 §3): TypeScript chạy thẳng bằng Node 24
  composition-root.ts             Server: auth + HTTP trên đồ thị ứng dụng; test thay passkey/session/terminal bằng bản giả
  composition/
    app-services.ts               Nơi DUY NHẤT tạo và nối use case + adapter (DI thủ công), dùng chung cho server và CLI
    startup.ts                    Lúc khởi động: migrate dữ liệu (D3) → chuyển JSON vào app.db (một lần) → khôi phục switch bị dừng giữa chừng → dọn lịch sử /usage cũ
  domain/                         Thuần, không I/O
    account/                      Account (entity, snapshot hồ sơ), account-state (draft/active/ready/disconnected/mismatch, tính chứ không lưu), account-policy (thao tác nào được phép ở trạng thái nào)
    shared/                       error-codes (mã lỗi + kiểu tham số), domain-error, text (stripDiacritics)
    usage/usage-summary.ts        Tổng hợp token usage: hôm nay / 7d / 30d / theo ngày / theo model
    conversation/                 Conversation (plan 05): transcript-fact (dữ kiện thuần do ACL sinh), fold-facts + conversation-summary (gộp tăng dần), conversation-rules (tiêu đề, luật hiện giống /resume + ẩn dòng không tiêu đề), conversation-policy (state, allowedActions, openAs: một luật cho Tiếp tục / Bản sao — đang chạy thì hỏi, chạy nền chỉ bản sao), conversation-turns (lượt để đọc lại: foldTurns, cắt chữ dài), excerpt
    settings/app-settings.ts      Cài đặt của chủ máy + giá trị hợp lệ (bảng: thêm cài đặt = một dòng)
  application/                    Use case (chỉ phụ thuộc domain + ports)
    ports/                        Interface mà use case cần: AccountRepository, ClaudeConfigs, VaultStorage, TokenVault, ClaudeLogins, ClaudeCli, ClaudeSessionManager, OperationJournal, MachineLockPort, LegacyConfigMerge, StepUpVerifier, EventBus, ProjectMemoryFiles, UsageLimitHistory, AppSettings…
    accounts/
      account-reader.ts           Account + dữ kiện từ file Claude Code → state, allowedActions, view trả cho API (không bao giờ có token); ai đang sở hữu ~/.claude
      account-queries.ts          Danh sách (đang dùng đầu tiên), trạng thái 1 account; danh sách / email / tìm kiếm cho CLI
      connect-account.ts          Popup kết nối: nháp → Lưu (chống trùng) / Huỷ
      account-session-actions.ts  Đăng nhập web, đăng xuất, mở terminal
      account-usage.ts            Hạn mức (/usage, mỗi lần đọc thành công được lưu lịch sử), số /usage lần trước, token usage (chỉ account đang dùng)
      remove-account.ts           Xoá: policy → dữ liệu cũ chưa gộp → Windows Hello "delete:<id>" → xoá
      start-usage-window.ts       "Bắt đầu phiên" (một lần chạy mỗi account)
      switch/                     SwitchAccount (tương thích → khoá → đóng session đã xác nhận → gộp dữ liệu cũ → chuyển token), điều kiện trước (planSwitch), các bước saga (token-move), RecoverPendingSwitch
    operations/saga-runner.ts     Chạy saga: từng bước ghi journal, lỗi thì bù trừ ngược
    events/in-process-event-bus.ts  EventBus đồng bộ; subscriber lỗi không làm hỏng use case
    memory/project-memory.ts      Memory dùng chung theo dự án: trạng thái, bật/tắt (Windows Hello), danh sách
    settings/manage-settings.ts   Đọc / đổi cài đặt (kiểm hết trước khi lưu)
    conversations/                Conversation của project (plan 05): ConversationIndexer (đọc transcript vào index ở nền, tăng dần, theo dõi /cd, xoá theo Claude Code), ConversationQueries (danh sách: project sâu nhất, giống /resume, tìm không dấu, ★ / ẩn / đang chạy; read = một trang lượt), MarkConversation, conversation-view (kiểu API)
    projects/                     Lối tắt tới thư mục dự án: ProjectQueries (danh sách, gợi ý, kiểm tra thư mục, session đang chạy), Add/Update/RemoveProject, LaunchProject (mở Claude Code: mới / Tiếp tục / Bản sao conversation chủ máy chọn, ở thư mục Claude Code cất nó; không đoán "mới nhất"), PickProjectFolder (hộp thoại chọn thư mục, một cái mỗi lúc), BrowseProject (tab Cấu trúc: một tầng thư mục, xem file chỉ đọc, mở VS Code / Explorer; bỏ mục bị lọc + bị .gitignore)
    projects/launch-turn-branch.ts  Phần rẽ nhánh của LaunchProject (plan 09): kiểm điểm rẽ, gọi TurnBrancher, ghi mọi lần thử (turn_branches + event + console)
  i18n/                           Câu cho người, tiếng Anh và tiếng Việt: lỗi (thiếu mã ở một ngôn ngữ = lỗi biên dịch), kiểm tra tương thích, khôi phục switch, chuyển JSON → app.db; ASCII cho CLI
  infrastructure/                 Tầng duy nhất được đụng fs / child_process / os
    claude-code/                  Lớp cách ly Claude Code (ACL): MỌI hiểu biết về file/lệnh/định dạng của Claude Code
      claude-config-layout.ts     Tên file: ~/.claude + ~/.claude.json (live) và kho CLAUDE_CONFIG_DIR; thư mục nào được xoá
      acl-claude-configs.ts       Port ClaudeConfigs: config nằm đâu, file nói gì (đăng nhập? hồ sơ? gói?)
      credentials-file.ts         Chỉ "dữ kiện" về token (đã đăng nhập? gói?), fingerprint; không bao giờ trả token
      state-file.ts               Hồ sơ oauthAccount, cờ onboarding
      file-token-vault.ts         Port TokenVault: chuyển token + key theo account (live ↔ kho), snapshot từng byte
      account-scoped-key-policy.ts + account-scoped-state-keys.json  Key nào đi theo account khi switch (dữ liệu, có ngày kiểm tra)
      fs-vault-storage.ts         Tạo kho mới (đánh dấu "không cần gộp"), xoá kho an toàn
      legacy-config-merge.ts, claude-memory-merge.ts  Gộp 1 lần thư mục account kiểu cũ vào ~/.claude (không mất gì)
      vault-identity-guard.ts     Kết nối lại phải đúng account cũ, sai thì khôi phục kho
      live-claude-config.ts       Account đang đăng nhập ~/.claude (đọc mới mỗi lần)
      claude-cli-runner.ts        Cách DUY NHẤT để chạy `claude`: không shell, env theo account, cờ skip-permissions, chặn khi đang switch, timeout
      claude-executable.ts        Tìm `claude` thật trên PATH (shim npm → claude.exe của gói)
      claude-code-commands.ts     Port ClaudeCli: tham số của từng lệnh (-p Hi, /usage, logout)
      claude-login-sessions.ts    Port ClaudeLogins: `claude auth login` chạy nền
      claude-session-inventory.ts, claude-session-manager.ts, claude-process-detection.ts, claude-agents-reader.ts  Tiến trình Claude Code: liệt kê + đóng
      compatibility-probe.ts      Kiểm tra tương thích: khoá switch khi giả định sai, cảnh báo version, cảnh báo định dạng transcript lạ
      conversations/              Transcript (quyết định 50: định dạng nội bộ của Claude Code, chỉ để hiển thị): transcript-file-list (file theo slug + thư mục con), transcript-incremental-reader (đọc từ byte, chỉ dòng đủ), transcript-line-parser + transcript-message-content + transcript-line-types.json (dòng → dữ kiện + liên kết cây; nội dung message: chữ, lệnh, chữ Claude Code tự sinh, chi tiết tool; loại dòng là DỮ LIỆU; READER_VERSION: tăng khi sửa phần dữ kiện → index đọc lại), session-origin (entrypoint của Claude Code → nơi mở session của dashboard), fs-transcript-store, transcript-structure-probe (đếm loại dòng lạ cho doctor), transcript-active-chain (dòng nào là conversation hiện tại: prompt trên đường từ lá cuối, bỏ nhánh rewind, giữ nhánh tool song song, qua mốc compact), transcript-turn-reader (một trang lượt: LRU 8 file, quét tiếp khi file dài thêm, đọc lại đúng các dòng theo byte)
      turn-branching/             Rẽ nhánh từ một lượt (plan 09): sdk-turn-brancher (adapter TurnBrancher: tiến trình con, timeout, support ok / unverified / unavailable + probe), sdk-turn-branch-worker (FILE DUY NHẤT import Agent SDK: forkSession), sdk-package-version (version SDK không import nó), verified-turn-branch-versions.json (cặp SDK ↔ Claude Code đã kiểm)
      cached-running-sessions.ts  Session đang chạy theo sessionId (claude agents --json), cache 5 s
      project-memory-files.ts     Port ProjectMemoryFiles: setting autoMemoryDirectory, gộp memory riêng, .git/info/exclude
      claude-project-dirs.ts      projects/<slug>/: slug, thư mục transcript của một thư mục dự án
      transcript-usage-reader.ts, usage-text-parser.ts, usage-contributors-parser.ts, usage-limits-reader.ts  Token usage từ transcript; hạn mức + tiến độ phiên / tuần và phần "cái gì ngốn hạn mức" từ /usage
      claude-terminal-launcher.ts Cửa sổ PowerShell chạy `claude --dangerously-skip-permissions`
      claude-installed-check.ts   Trước khi mở terminal: `claude` có trên PATH không (không → CLAUDE_NOT_FOUND)
      vault-onboarding.ts         Đánh dấu onboarding trong kho sau `claude auth login`
    os/                           Danh sách tiến trình (Windows CIM / POSIX ps), cây tiến trình, kế hoạch đóng, taskkill, cửa sổ console, windows-folder-picker (hộp thoại chọn thư mục kiểu Explorer qua PowerShell, nổi trên trình duyệt), open-in-apps (mở file trong VS Code qua link vscode://, hiện trong Explorer; không qua shell)
    project-files/                fs-project-files (đọc thư mục/file của project, chặn đường dẫn thật ra ngoài gốc, hỏi git check-ignore), excluded-entries.json (DANH SÁCH LỌC: file nhạy cảm + rác, không bao giờ hiện)
    auth/                         SessionStore, PasskeyCredentialStore, PasskeyService (WebAuthn tiêm vào)
    persistence/                  json-file (atomic), app-data-file, file-snapshot, legacy-app-data-migration, json-operation-journal (journal switch: cố ý vẫn là file), vault-paths
      sqlite/                     app.db: sqlite-database (nơi DUY NHẤT import node:sqlite: PRAGMA, migration, transaction), migrations (schema theo version), Sqlite* repository (account, activation, usage-limit-history, audit-log, memory-share-registry, app-settings, project, launch-log, conversation-index (cache transcript), conversation-marks (★ / ẩn)), json-to-sqlite-import + legacy-json-state (chuyển JSON cũ một lần)
    system/                       app-paths, home-dir (CAD_HOME), machine-lock, switch-lock, path-key
    web/                          DiskStaticFiles (file tĩnh), watcher file giao diện (dev)
  interfaces/
    http/                         create-request-handler, router (bảng route), controllers/ (accounts, projects, auth, system, settings: chỉ map HTTP ↔ use case), request-body/fields, http-error-mapper, server-startup-failure (lý do server không khởi động được, cho console), appearance-html (gắn giao diện + chế độ màu đang lưu vào <html>, chỉ giữ <link> CSS của giao diện đó: plan 08)
    cli/                          claude-switch-cli (list | emails | switch | doctor, mã thoát), doctor-command
database/                         Để review DB (DB thật ở <data>/app.db, không bao giờ trong repo): erd.sql (SINH từ migrations: `npm run db:erd`), erd.html (sơ đồ ERD tương tác: rê chuột xem ý nghĩa cột, liên kết; có cả bảng kế hoạch). Test giữ cả hai khớp schema thật
public/                           Trang công khai (không cần đăng nhập): home.html + home.css (trang chủ), theme.css (màu, nút), ambient-sky.css (nền trời dùng chung mọi trang: màu theo giờ, aurora; mỗi trang chỉ đặt --sky-strength), appearance-picker.css (lựa chọn giao diện, "Bầu trời"), appearance-previews.css (ảnh nhỏ của mỗi giao diện, mọi giao diện), icons/; console/ = giao diện "Bàn điều khiển" (plan 08: console-fonts, console-tokens, console-controls, console-home); fonts/console/ (woff2 tự lưu, OFL); dist/ = bundle trang chủ + appearance-boot.js (sinh ra, không commit)
dashboard/                        Trang quản lý (chỉ phục vụ khi có session): index.html + accounts-*.css (nền, kính mờ, thẻ, usage, popup); projects/index.html + projects.css (trang Projects); projects/detail/index.html + project-detail.css (trang của một project: khung, tab Source) + project-conversations.css (tab Conversations, Harness); page-frame.css (khung chung: nav, chip account, popup Cài đặt, hover thẻ .glow-card, Ctrl K); console/ = các trang ở giao diện "Bàn điều khiển" (console-frame, console-dialogs, console-project-and-settings-dialogs (popup project, Ctrl K, Cài đặt), console-accounts, console-usage-contributors, console-projects, console-project-detail, console-project-conversations (tab Conversations, Harness)); mỗi <link> CSS mang data-ui của giao diện nó thuộc; dist/ = bundle do `npm run build` sinh ra (không sửa, không commit)
  admin/                          HTML + CSS của "Hải đăng" (5 trang, cùng địa chỉ: src/interfaces/http/ui-pages.ts); token, nút, hạn mức, popup, trang chủ (home.html) của nó: public/admin/; font: public/fonts/console/
web/                              Code giao diện MỌI trang: TypeScript (+ Lit cho trang Accounts), esbuild đóng gói: trang Accounts + Projects → dashboard/dist (cần session), trang chủ → public/dist (công khai) (scripts/build-web.mjs). Kiểu DTO lấy từ src/ bằng `import type` (chỉ type, depcruise kiểm tra)
  shared/                         api-client (mỗi endpoint một method có kiểu, ApiError), api-types (DTO = type của server), store (Store quan sát được + StoreController cho Lit), light-element (component render vào light DOM, host display: contents), account-format (định dạng plan/giờ/ngày/token, thuần), count-up (directive Lit: số chạy từ số cũ sang số mới, phép tính thuần ở number-tween), passkey-step-up, toast, html-escape (esc() cho renderer chuỗi), dialog-status (dòng trạng thái trong popup), project-format (tên tắt, "Lần cuối", tìm không dấu, câu báo đã mở: thuần, có test), quick-launcher (<quick-launcher> Ctrl K: mở nhanh project từ mọi trang quản lý), page-topbar (gắn Ctrl K / Cài đặt / Khoá của topbar + nút Giao diện, giống nhau mọi trang quản lý), appearance-menu (<appearance-menu>: nút "Giao diện" + popup (popover) của MỌI trang, cố định góc trên phải màn hình; khoá khi chưa đăng nhập; quyết định 63)
                                  Giao diện (plan 08): appearance-modes (bảng giao diện + chế độ màu, themeFor: thuần, có test), appearance (data-ui / data-mode / data-theme trên <html>, theo Windows khi "Theo máy", báo / nghe các tab khác qua BroadcastChannel), appearance-picker (template lựa chọn + đổi màu ngay / đổi giao diện tải lại), theme-parts (byUi: chỗ markup khác giữa 2 giao diện); web/appearance-boot.ts → public/dist/appearance-boot.js (chạy đầu <head>)
                                  Dùng chung mọi trang: time-of-day (mốc giờ + lời chào: MỘT nguồn cho màu trời), ambient-sky (bộ máy hạt sáng, preset HOME_SKY / PAGE_SKY), pointer-follow (thẻ nghiêng + phát sáng theo chuột), webauthn-browser (kiểu cho thư viện passkey)
  home/                           Trang chủ: main (nối mọi thứ + vệt sáng theo chuột), home-clock (đồng hồ trượt số), calendar-progress (tuần ISO, % ngày/năm: thuần, có test), passkey-gate (cổng Windows Hello: đăng nhập / đăng ký lần đầu)
  dashboard/                      Trang accounts
    main.ts                       Tạo ApiClient, Store, ActionRegistry; nối component + topbar (chip, Cài đặt: dùng store của trang Projects); khi nào tải lại (↻ của khung, focus, 60s, không phá popup/đăng nhập đang dở)
    dashboard-store.ts, dashboard-data.ts  State của trang + nạp danh sách, hạn mức, token usage (panel nào cho account nào: theo allowedActions)
    last-known-figures.ts         Số liệu thật lần trước (localStorage, tối đa 7 ngày): hiện ngay, mờ + "đang cập nhật…", tới khi số mới về. Lần đầu: khung chờ có hình dáng thật (loading-ghosts.ts), không bao giờ có số bịa
    action-registry.ts, account-commands.ts  Nút → lệnh đã đăng ký → hành động của AccountPolicy (nút chỉ hiện khi API cho phép); lệnh lạ là lỗi, không có fallback ngầm
    account-row-view.ts, session-list-view.ts, usage-contributors-view.ts  Luật hiển thị thuần (badge theo state, hàng hồ sơ, nhãn mục "Đang ngốn hạn mức"…), có unit test
    login-flows.ts                Đăng nhập web: poll trạng thái, gửi code (state trong Store)
    components/                   Trang theo thứ tự: <active-account> = thẻ "Đang dùng" (account-hero: đồng hồ Phiên/Tuần + <reset-countdown> đếm ngược tới giờ reset Claude báo + ô thư mục làm việc) → <token-usage-section> → <usage-contributors-section> ("Đang ngốn hạn mức") → <other-accounts> = lưới thẻ account khác (account-card, mở "Chi tiết") → <project-memory-section>; accounts-view = lớp nền chung của 2 component account; limit-views (đồng hồ: vòng ở "Bầu trời", kim ở "Bàn điều khiển" = needle-gauge + needle-gauge-view thuần có test; thanh đo, danh sách hạn mức), command-button, <compatibility-banner> (chỉ khi switch bị khoá), 4 popup. Giải thích dài để trong ⓘ (tooltip), không chiếm chỗ trên trang
  projects/                       Trang Projects
    main.ts, projects-store.ts, projects-data.ts  Nối component; state (projects, gợi ý, account của máy = hạn mức đầu tiên mỗi loại, session đang chạy, nút đang bận); nạp + tải lại khi focus
    components/                   <account-chip> (account terminal sẽ dùng + % lần đo gần nhất) · <project-list> (đang tải / lỗi / lần đầu có gợi ý / lưới thẻ) · project-card (cấu trúc thẻ cố định, nút theo allowedActions) · <project-form-dialog> + project-form-parts (thêm / sửa / bỏ: chọn thư mục trước, rồi tên gợi nhớ / màu / ghim) · folder-suggestion-list (thư mục Claude Code từng mở: một dòng gọn mỗi thư mục, cột thẳng hàng, "Xem thêm") · <settings-dialog> (popup "Cài đặt" của mọi trang quản lý: terminal mở Claude Code)
  project-detail/                 Trang của một project (/manage/projects/detail/?id=&tab=, mockup v4): main, page-tabs (tab trong URL: thuần, có test), detail-store (MỘT store của trang: tab, thư mục / file, conversation) / detail-data, tree-rows (thuần, có test); components/ <project-side-head> (tên, + Mới, tab) · <project-tree> · <file-view>; conversations/ conversations-data (danh sách, lượt, mở terminal), conversation-row-view (nhóm ngày, dòng thông tin: thuần, có test), turn-view (dòng tool: thuần, có test), markdown/ (markdown-blocks + markdown-inline: Markdown câu trả lời của Claude → cây dữ liệu, thuần, có test; markdown-cache: instance do pane giữ, parse mỗi câu một lần), components <conversation-list> · <conversation-pane> · conversation-turns · markdown-view (cây Markdown → template Lit) · <running-dialog> (đang chạy ở terminal khác / chạy nền); harness/ harness-rows (thuần, có test), components <harness-list>
    turn-branch-launch.ts, conversations/turn-branch-data.ts, conversations/components/turn-branch-dialog.ts  "⑂ Rẽ nhánh từ đây" (plan 09): nối popup, hỏi → POST launch turn-branch → chọn nhánh mới; chữ của popup / dòng nguồn gốc ở turn-view.ts
  admin-home/                     Trang chủ của "Hải đăng" (plan 12): main (mở khoá, nạp dữ liệu), home-session (khoá / mở), workspace-home, home-cards, home-time
  admin/                          Giao diện "Hải đăng" (plan 11, 12): scene/ (cảnh hải đăng WebGL: shader, bảng màu theo giờ, timeline, <lighthouse-scene>), main (4 trang, đổi tại chỗ: page-host), project-page (trang project trong khung mới), admin-store / admin-data (conversation mọi project, lịch sử hạn mức), tab-memory, admin-keys (phím 1-4, /, ↑ ↓), menu-fold, admin-urls, admin-icons;
                                  luật thuần có test: attention-view ("Cần chú ý"), sessions-view (lọc, sắp xếp, nhóm), limit-chart-view (biểu đồ, ngắt qua reset); pages/ (overview, accounts, projects, usage), components/ (admin-side, bảng, khối hạn mức, cặp account khi chuyển)
scripts/claude-switch.mjs         Điểm vào CLI: cùng đồ thị use case với server (cùng khoá, cùng journal), xem src/interfaces/cli
scripts/claude-switch.ps1         Lệnh PowerShell claude-switch <email>: switch cả máy + mở Claude (skip permissions)
scripts/write-erd-sql.mjs         `npm run db:erd`: sinh database/erd.sql từ migrations
scripts/cache-guard/              Add-on chạy BÊN TRONG Claude Code (plan 07): status line ghi trạng thái cache (prompt_cache) + hook UserPromptSubmit
                                  chặn prompt khi cache nguội và session lớn; install-cache-guard.mjs cài/gỡ vào ~/.claude (chỉ entry của mình)
scripts/autostart/                Tự chạy khi đăng nhập Windows (docs/deployment-guide.md): install-autostart.ps1 (cài/gỡ scheduled task), start-dashboard-hidden.ps1 (npm start không cửa sổ qua conhost --headless, log ra <data>/logs, mở Brave), stop-dashboard.ps1
test/                             node:test: logic thuần, filesystem trên home tạm, tiến trình OS thật (không Claude)
test/unit/                        Unit test cho src/ (TypeScript), xếp theo khu vực
test/unit/cache-guard/            Luật, entry (stdin thật, thư mục trạng thái tạm) và installer (--claude-dir tạm) của cache guard
test/unit/project/                Luật dự án tự động: module < 200 dòng, không unsafeHTML, AGENTS.md ngắn, docs không trỏ file không tồn tại,
                                  không ném lỗi tiếng Việt, thư viện đã duyệt; test các hook của agent (agent-hooks.test.ts)
test/agent-evals/                 Eval agent với Claude Code thật (npm run agent:eval) + rà lịch sử phiên (npm run agent:audit): docs/agent-evals.md
test/characterization/           Ghi lại hành vi hiện tại của mọi API + CLI (lưới an toàn cho refactor)
test/support/                     Sandbox (home/data tạm, chặn home thật), `claude` giả đặt đầu PATH, server test
test/real-claude/                 Test với Claude Code thật (`npm run test:real-claude`): chuyển session, quyền, hợp đồng transcript (K1–K14), mở conversation (conversations.real.js)
test/perf/                        Đo hiệu năng chạy tay (conversations.perf.js: ngân sách plans/05 §10)
test/ui/                          Test giao diện trong trình duyệt thật: admin-*.ui.js ("Hải đăng": 5 trang + trang chủ × 4 khổ × sáng / tối, mọi trang bằng tiếng Anh, trạng thái, mở khoá, bấm thật; ảnh ở test-output/ui-admin/), dashboard-actions.ui.js, projects-actions.ui.js, project-detail.ui.js (tab Source), project-conversations.ui.js (tab Conversations / Harness, tab trong URL, luật data-wide đỏ trước), topbar-layout.ui.js (thanh trên cùng cùng toạ độ trên mọi trang quản lý), appearance.ui.js (đổi màu / giao diện, trang chủ khoá; plan 08), compare-screenshots.mjs (so ảnh từng pixel với một thư mục ảnh gốc khi chuyển màn hình), layout-audit.js (luật bố cục: không cuộn ngang, một cột, không chồng/cắt/ép chữ, nút không xuống dòng), kịch bản từng trang + từng trạng thái. `npm run test:ui` = "Bầu trời" (ảnh test-output/ui/), `npm run test:ui:console` = mọi kịch bản lại ở "Bàn điều khiển" (scripts/test-ui-console.mjs, ảnh test-output/ui-console/)
```
