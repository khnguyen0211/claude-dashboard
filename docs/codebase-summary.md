# Codebase summary (bản đồ thư mục)

Mỗi thư mục / file chính làm gì. Kiến trúc và lý do: `docs/system-architecture.md`. Cập nhật file này
khi thêm, đổi tên hoặc xoá module (một phần của Definition of Done).

```
AGENTS.md                         Điểm vào cho MỌI agent: dự án là gì, luật bất biến, đọc gì, Definition of Done
CLAUDE.md                         Import @AGENTS.md + điều riêng cho Claude Code
.claude/settings.json             Hook cho agent: .claude/hooks/agent-guard.mjs (chặn chạy không sandbox, đụng token thật; cho commit, chặn push),
                                  .claude/hooks/verify-before-stop.mjs (check:fast khi agent sửa code rồi dừng)
.claude/rules/                    Luật theo đường dẫn (tự nạp khi agent đụng file khớp): frontend, claude-code-acl, tokens-and-switch, tests
.claude/skills/                   Bốn skill cho dự án khác (docs/signature-experience.md): signature-idea-pipeline, living-webgl-scene, seasonal-theme-packs, browser-made-music;
                                  mỗi cái có SKILL.md, references/, bộ khởi đầu assets/starter/ (bản chép từ web/, không tự cập nhật); test: skill-starters.test.ts
docs/                             Tầm nhìn, thiết kế, kiến trúc, chuẩn code, quyết định, lộ trình, vận hành, bản đồ này
learning/                         Site học Claude Code cá nhân của chủ máy (HTML tĩnh, mở bằng file://), không thuộc app: bài khái niệm,
                                  case study, cẩm nang; learning/README.md = cách thêm bài; tools/session-usage-report.mjs đọc transcript
landing/                          Landing page công khai (plan 17): page.html + sections/ (chữ hai ngôn ngữ), styles/, pictures/ (ảnh thay chỗ khi cảnh chưa vẽ, ảnh chia sẻ);
                                  hành vi ở web/landing/ (scene/ = camera, khung, shader dựa trên cảnh của app); build: scripts/build-landing.mjs → landing/dist/ (không commit);
                                  .github/workflows/landing.yml đăng lên GitHub Pages khi push develop
mockups/                          Mockup giao diện (HTML tĩnh, dữ liệu mẫu). Hiện chỉ còn staging-1/: v1/ = thiết kế UI mới ĐÃ CHỐT
                                  ("TTY", quyết định 69), index.html = trang review, shared/ = dữ liệu mẫu, thời gian, logo (brand/);
                                  review-log.md = nhận xét + điều cần tránh; luật vòng mockup: mockups/CLAUDE.md (quyết định 67)
plans/                            Plan chi tiết từng đợt (02 = lịch sử refactor; 01 SQLite cần viết lại)
server.js                         Kiểm Node ≥ 24, đọc dòng lệnh, gọi composition root, listen (lỗi khởi động → in lý do, thoát 1)
.gitattributes / .npmrc           Xuống dòng cố định (LF; .bat/.cmd CRLF) / chặn npm install trên Node < 24
restart.bat                       Bấm đúp: tắt server đang chạy ở port (stop-dashboard.ps1) rồi npm start trong cửa sổ đó
src/                              Kiến trúc Ports & Adapters (plan 02 §3): TypeScript chạy thẳng bằng Node 24
  composition-root.ts             Server: auth + HTTP trên đồ thị ứng dụng; test thay passkey/session/terminal bằng bản giả
  composition/
    app-services.ts               Nơi DUY NHẤT tạo và nối use case + adapter (DI thủ công), dùng chung cho server và CLI
    startup.ts                    Lúc khởi động: migrate dữ liệu (D3) → chuyển JSON vào app.db (một lần) → khôi phục switch bị dừng giữa chừng → dọn lịch sử /usage cũ
    conversation-services.ts, project-services.ts, parallel-account-services.ts  Nối dây từng khu vực (tách khỏi app-services vì giới hạn 200 dòng)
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
      account-session-actions.ts  Đăng nhập (web hoặc trong terminal), đăng xuất
      account-usage.ts            Hạn mức (/usage, mỗi lần đọc thành công được lưu lịch sử), số /usage lần trước, token usage (chỉ account đang dùng)
      remove-account.ts           Xoá: policy → dữ liệu cũ chưa gộp → Windows Hello "delete:<id>" → xoá
      running-accounts.ts         Số conversation đang chạy của mỗi account; từ chối đăng xuất / xoá account đang có terminal (plan 16)
      start-usage-window.ts       "Bắt đầu phiên" (một lần chạy mỗi account)
      switch/                     SwitchAccount (tương thích → khoá → đóng session đã xác nhận → gộp dữ liệu cũ → chuyển token), điều kiện trước (planSwitch), các bước saga (token-move), RecoverPendingSwitch
    operations/saga-runner.ts     Chạy saga: từng bước ghi journal, lỗi thì bù trừ ngược
    events/in-process-event-bus.ts  EventBus đồng bộ; subscriber lỗi không làm hỏng use case
    settings/manage-settings.ts   Đọc / đổi cài đặt (kiểm hết trước khi lưu)
    conversations/                Conversation của project (plan 05): ConversationIndexer (đọc transcript vào index ở nền, tăng dần, theo dõi /cd, xoá theo Claude Code), ConversationQueries (danh sách: project sâu nhất, giống /resume, tìm không dấu, ★ / ẩn / đang chạy; read = một trang lượt), MarkConversation, conversation-view (kiểu API)
    projects/                     Lối tắt tới thư mục dự án: ProjectQueries (danh sách, gợi ý, kiểm tra thư mục, session đang chạy), Add/Update/RemoveProject, LaunchProject (mở Claude Code: mới / Tiếp tục / Bản sao conversation chủ máy chọn, ở thư mục Claude Code cất nó; không đoán "mới nhất"), PickProjectFolder (hộp thoại chọn thư mục, một cái mỗi lúc), BrowseProject (tab Cấu trúc: một tầng thư mục, xem file chỉ đọc, mở VS Code / Explorer; bỏ mục bị lọc + bị .gitignore)
    projects/launch-turn-branch.ts  Phần rẽ nhánh của LaunchProject (plan 09): kiểm điểm rẽ, gọi TurnBrancher, ghi mọi lần thử (turn_branches + event + console)
    projects/launch-account.ts    Account nào mở project (của máy, hoặc account khác chạy song song) + chuẩn bị kho của nó (plan 16)
    projects/terminal-opening.ts  Chuỗi bước duy nhất để mở terminal: account + khoá (kiểm lại ngay trước khi mở) → kho → terminal → ghi → event
    projects/open-folder.ts       Mở Claude ở thư mục chủ máy chọn ("Open Claude", "Resume a session"): không bao giờ có thư mục mặc định (quyết định 92)
  i18n/                           Câu cho người (trang web: tiếng Anh và tiếng Việt; console, CLI: chỉ tiếng Anh): lỗi (thiếu mã ở một ngôn ngữ = lỗi biên dịch), kiểm tra tương thích, khôi phục switch, chuyển JSON → app.db; ASCII cho CLI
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
      shared-session-list.ts      Session đang chạy cho mọi trang: một lần đọc, giữ 5 s, dùng chung (switch / đăng xuất / xoá không dùng cái này)
      project-setup-files.ts + .json  File nào trong project được Claude Code / agent đọc (dữ liệu)
      claude-project-dirs.ts      projects/<slug>/: slug, thư mục transcript của một thư mục dự án
      transcript-usage-reader.ts, usage-text-parser.ts, usage-contributors-parser.ts, usage-limits-reader.ts  Token usage từ transcript; hạn mức + tiến độ phiên / tuần và phần "cái gì ngốn hạn mức" từ /usage
      claude-terminal-launcher.ts Port TerminalLauncher; cửa sổ để gõ /login cho một account
      claude-installed-check.ts   Trước khi mở terminal: `claude` có trên PATH không (không → CLAUDE_NOT_FOUND)
      vault-onboarding.ts         Đánh dấu onboarding trong kho sau `claude auth login`
      account-workspace/          Kho của account dùng chung thiết lập với ~/.claude (plan 16): shared-folder-links (junction, gộp / giữ lại cái cũ), shared-config-files (CLAUDE.md, settings, trust, MCP), shared-config-entries.json (DANH SÁCH dùng chung)
    os/                           Danh sách tiến trình (Windows CIM / POSIX ps), cây tiến trình, kế hoạch đóng, taskkill, cửa sổ console, windows-folder-picker (hộp thoại chọn thư mục kiểu Explorer qua PowerShell, nổi trên trình duyệt), open-in-apps (mở file trong VS Code qua link vscode://, hiện trong Explorer; không qua shell), restore-console-modes (trả terminal về bình thường trước khi đóng cứng chương trình trong nó: quyết định 89)
    project-files/                fs-project-files (đọc thư mục/file của project, chặn đường dẫn thật ra ngoài gốc, hỏi git check-ignore), excluded-entries.json (DANH SÁCH LỌC: file nhạy cảm + rác, không bao giờ hiện)
    cache-guard/                  cache-guard-files: bản sao / nhánh mang theo trạng thái cache của bản gốc (định dạng của scripts/cache-guard)
    auth/                         SessionStore, PasskeyCredentialStore, PasskeyService (WebAuthn tiêm vào)
    persistence/                  json-file (atomic), app-data-file, file-snapshot, legacy-app-data-migration, json-operation-journal (journal switch: cố ý vẫn là file), vault-paths
      sqlite/                     app.db: sqlite-database (nơi DUY NHẤT import node:sqlite: PRAGMA, migration, transaction), migrations (schema theo version), Sqlite* repository (account, activation, usage-limit-history, audit-log, memory-share-registry, app-settings, project, launch-log, conversation-index (cache transcript), conversation-marks (★ / ẩn)), json-to-sqlite-import + legacy-json-state (chuyển JSON cũ một lần)
    system/                       app-paths, home-dir (CAD_HOME), machine-lock, switch-lock, path-key, usable-project-dir (thư mục nào được mở)
    web/                          DiskStaticFiles (file tĩnh), watcher file giao diện (dev)
  interfaces/
    http/                         create-request-handler, router (bảng route), controllers/ (accounts, projects, auth, system, settings: chỉ map HTTP ↔ use case), request-body/fields, http-error-mapper, server-startup-failure (lý do server không khởi động được, cho console), appearance-html (gắn ngôn ngữ + chế độ màu đang lưu vào <html>, chọn chữ trong {{en|vi}}: plan 08, 12)
    cli/                          claude-switch-cli (list | emails | switch | doctor, mã thoát), doctor-command
database/                         Để review DB (DB thật ở <data>/app.db, không bao giờ trong repo): erd.sql (SINH từ migrations: `npm run db:erd`), erd.html (sơ đồ ERD tương tác: rê chuột xem ý nghĩa cột, liên kết; có cả bảng kế hoạch). Test giữ cả hai khớp schema thật
public/                           Trang công khai (không cần đăng nhập): home.html (trang chủ), styles/ (CSS mọi trang dùng: tokens, fonts, controls, limits, dialogs; home = trang chủ), icons/app.svg (icon duy nhất), fonts/ (woff2 tự lưu, OFL); dist/ = bundle trang chủ + appearance-boot.js (sinh ra, không commit)
dashboard/                        Trang quản lý (chỉ phục vụ khi có session): index.html (Tổng quan), accounts/, projects/, projects/detail/, usage/; styles/ (shell = khung, tables, và mỗi trang một file); dist/ = bundle do `npm run build` sinh ra (không sửa, không commit)
web/                              Code giao diện MỌI trang: TypeScript + Lit, esbuild đóng gói: trang quản lý → dashboard/dist (cần session), trang chủ → public/dist (công khai) (scripts/build-web.mjs). Kiểu DTO lấy từ src/ bằng `import type` (chỉ type, depcruise kiểm tra)
  scenery/                        cảnh theo mùa / lễ (plan 13): scenery.ts = hợp đồng, packs/ = mỗi mùa / lễ một file dữ liệu, registry.ts = danh sách, dates.ts (tháng, ngày, âm lịch); colours/ (màu giao diện của gói: page-colours thuần có test, dress-page đặt lên trang), weather/ (<scenery-weather>: rơi, đọng, quét, đổi cảnh), sprites/ (hình hạt), company/ (hải âu, bí ngô, pháo hoa), music/ (plan 15: score-plan thuần có test, nhạc cụ, <music-key>), scenery-key.ts (<scenery-key>)
  shared/                         api-client (mỗi endpoint một method có kiểu, ApiError), api-types (DTO = type của server), store (Store quan sát được + StoreController cho Lit), light-element (component render vào light DOM, host display: contents), account-format (định dạng plan/giờ/ngày/token, thuần), count-up (directive Lit: số chạy từ số cũ sang số mới, phép tính thuần ở number-tween), passkey-step-up, toast, html-escape (esc() cho renderer chuỗi), dialog-status (dòng trạng thái trong popup), project-format (tên tắt, "Lần cuối", tìm không dấu, câu báo đã mở: thuần, có test), quick-launcher (<quick-launcher> Ctrl K: mở nhanh project từ mọi trang quản lý), page-topbar (gắn Ctrl K / Cài đặt / Khoá / look-keys, giống nhau mọi trang quản lý), i18n (tr(en, vi)), look-keys (<look-keys>: EN / VI, ☀ / ☾), change-appearance (lưu màu / ngôn ngữ)
                                  Sáng / tối (plan 08): appearance-modes (themeFor: thuần, có test), appearance (data-mode / data-theme trên <html>, theo Windows, báo / nghe các tab khác qua BroadcastChannel); web/appearance-boot.ts → public/dist/appearance-boot.js (chạy đầu <head>)
                                  time-of-day (lời chào theo giờ: thuần, có test), webauthn-browser (kiểu cho thư viện passkey)
  home/                           Trang chủ (plan 12): main (mở khoá, nạp dữ liệu), home-session (khoá / mở), workspace-home, home-cards, home-time + digit-group (đồng hồ trượt số), passkey-gate (cổng Windows Hello: đăng nhập / đăng ký lần đầu)
  accounts/                       Account: state, lệnh, popup (dùng ở trang quản lý và trang chủ)
    dashboard-store.ts, dashboard-data.ts  State của trang + nạp danh sách, hạn mức, token usage (panel nào cho account nào: theo allowedActions)
    last-known-figures.ts         Số liệu thật lần trước (localStorage, tối đa 7 ngày): hiện ngay, mờ + "đang cập nhật…", tới khi số mới về. Lần đầu: khung chờ có hình dáng thật, không bao giờ có số bịa
    action-registry.ts, account-commands.ts  Nút → lệnh đã đăng ký → hành động của AccountPolicy (nút chỉ hiện khi API cho phép); lệnh lạ là lỗi, không có fallback ngầm
    account-row-view.ts, session-list-view.ts, usage-contributors-view.ts  Luật hiển thị thuần (badge theo state, hàng hồ sơ, nhãn mục "Đang ngốn hạn mức"…), có unit test
    login-flows.ts                Đăng nhập web: poll trạng thái, gửi code (state trong Store)
    components/                   accounts-view (lớp nền của mọi component account: store, lệnh, trạng thái bận), limit-views (hạn mức chính, vì sao không có số), command-button, <reset-countdown>, <compatibility-banner> (chỉ khi switch bị khoá), 3 popup: kết nối, xoá, chuyển
  projects/                       Project: state, dữ liệu, form
    projects-store.ts, projects-data.ts  State (projects, gợi ý, account của máy, session đang chạy); nạp + tải lại khi focus
    components/                   <account-chip> (account terminal sẽ dùng + % lần đo gần nhất) · <project-form-dialog> + project-form-parts (thêm / sửa / bỏ: chọn thư mục trước, rồi tên gợi nhớ / màu / ghim) · folder-suggestion-list (thư mục Claude Code từng mở: một dòng gọn mỗi thư mục, cột thẳng hàng, "Xem thêm") · <settings-dialog> (popup "Cài đặt" của mọi trang quản lý: terminal mở Claude Code)
  launching/                      Mở terminal, một cách cho mọi trang: launching (mới / tiếp tục / bản sao / thư mục bất kỳ, nút "Đang mở…"), <launch-dialog> + launch-folder (chọn account, thư mục), <running-dialog> (đang chạy: hỏi tại chỗ), launch-view (luật thuần, có test), last-folder
  project/                        Trang của một project (/manage/projects/detail/?id=&tab=, mockup v4): wire-project-detail (nội dung trong khung của trang quản lý), page-tabs (tab trong URL: thuần, có test), detail-store (MỘT store của trang: tab, thư mục / file, conversation) / detail-data, tree-rows (thuần, có test); components/ <project-side-head> (tên, + Mới, tab) · <project-tree> · <file-view>; conversations/ conversations-data (danh sách, lượt), conversation-row-view (nhóm ngày, dòng thông tin: thuần, có test), turn-view (dòng tool: thuần, có test), markdown/ (markdown-blocks + markdown-inline: Markdown câu trả lời của Claude → cây dữ liệu, thuần, có test; markdown-cache: instance do pane giữ, parse mỗi câu một lần), components <conversation-list> · <conversation-pane> · conversation-turns · markdown-view (cây Markdown → template Lit); harness/ harness-rows (thuần, có test), components <harness-list>
    turn-branch-launch.ts, conversations/turn-branch-data.ts, conversations/components/turn-branch-dialog.ts  "⑂ Rẽ nhánh từ đây" (plan 09): nối popup, hỏi → POST launch turn-branch → chọn nhánh mới; chữ của popup / dòng nguồn gốc ở turn-view.ts
  scene/                          Cảnh hải đăng WebGL: shader, bảng màu theo giờ, timeline, scenery-look (màu của gói cảnh, trộn hai cảnh), <lighthouse-scene>
  manage/                         Trang quản lý (plan 11, 12): page-frame (khung chung: api, store, menu, thanh trên, popup), page-topbar, main (4 trang, đổi tại chỗ: page-host), project-page (trang project), admin-store / admin-data (conversation mọi project, lịch sử hạn mức), tab-memory, admin-keys (phím 1-4, /, ↑ ↓), menu-fold, admin-urls, admin-icons;
                                  luật thuần có test: attention-view ("Cần chú ý"), sessions-view (lọc, sắp xếp, nhóm, project yên ắng: plan 14), projects-view-memory (danh sách / thẻ + project gập, nhớ theo trình duyệt), limit-chart-view (biểu đồ, ngắt qua reset); pages/ (overview, accounts, projects, usage), components/ (admin-side, bảng, khối hạn mức, cặp account khi chuyển)
scripts/claude-switch.mjs         Điểm vào CLI: cùng đồ thị use case với server (cùng khoá, cùng journal), xem src/interfaces/cli
scripts/claude-switch.ps1         Lệnh PowerShell claude-switch <email>: switch cả máy + mở Claude (skip permissions)
scripts/write-erd-sql.mjs         `npm run db:erd`: sinh database/erd.sql từ migrations
scripts/cache-guard/              Add-on chạy BÊN TRONG Claude Code (plan 07): status line ghi trạng thái cache (prompt_cache) + hook UserPromptSubmit
                                  chặn prompt khi cache nguội (hết hạn hoặc khác account) và session lớn, hook SessionStart nối bản sao với bản gốc; install-cache-guard.mjs cài/gỡ vào ~/.claude (chỉ entry của mình)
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
test/ui/                          Test giao diện trong trình duyệt thật (`npm run test:ui`, ảnh ở test-output/ui/): layout (mọi trang × 4 khổ × sáng / tối, khung đứng yên), states (popup, đang tải, lỗi, trống), actions (bấm thật, phím, menu đổi tại chỗ, sáng / tối), accounts (kết nối, ↻, switch bị khoá, mất server), projects-actions (form project, Ctrl K, terminal), project-detail (tab Source), project-conversations (tab Conversations / Harness), home (khoá, mở khoá, thẻ), english (mọi trang bằng tiếng Anh); support/ (seed, ui-browser, layout-audit = luật bố cục); compare-screenshots.mjs (so ảnh từng pixel)
```
