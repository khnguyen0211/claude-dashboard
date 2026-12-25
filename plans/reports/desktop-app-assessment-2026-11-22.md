# Đánh giá: chuyển dashboard từ web-app sang desktop-app (UI theo staging-1 · v1 "TTY")

> 22/11/2026 · đọc: README, AGENTS, toàn bộ docs/, plans 06/08/09, mockups/CLAUDE.md + review-log, code src/ (193 file, ~11,7k dòng),
> web/ (93 file, ~7,1k dòng), test/ (151 file); chụp 9 màn của mockup staging-1/v1; research web (nguồn ở cuối).
> Đây là **đề xuất**, chưa đổi code. Mọi chỗ đổi hành vi đã chốt đều nằm ở mục 9 để chủ dự án quyết (luật 10).

## 0. Kết luận nhanh
| Câu hỏi | Trả lời |
|---|---|
| Backend giữ hay làm lại? | **Giữ ~90–95%.** domain + application + infrastructure không biết gì về HTTP / trình duyệt. Chỉ thay tầng `interfaces` (thêm IPC), composition, adapter Windows Hello, đường dẫn khi đóng gói. Làm lại = mở lại rủi ro mất token mà saga + journal + test lỗi đã khoá |
| Shell desktop | **Electron 45** (Node 24.22 + Chromium 156). Lý do chính: backend là Node, Agent SDK là Node, terminal (plan 06) là node-pty + xterm.js = đúng bộ của VS Code (cũng là Electron) |
| UI | **Giữ Lit (light DOM) + TypeScript + esbuild**, viết lại toàn bộ component theo mockup TTY; giữ nguyên các module thuần (api-types, store, format, markdown, tree-rows…) và test của chúng |
| Giao tiếp UI ↔ backend | **IPC qua MessagePort**, dùng lại **chính bảng route** hiện có (một bảng, hai đường vào: HTTP + IPC). Backend chạy trong **utilityProcess** để UI không bao giờ khựng |
| Khoá Windows Hello | WebAuthn trong webview nhúng (Electron / WebView2) **không ổn định** → đổi sang Windows Hello **gọi native** (UserConsentVerifier). Port `StepUpVerifier` đã có, chỉ thêm adapter |
| Không chọn | Tauri (phải kèm Node sidecar → mất lợi thế nhẹ, thêm Rust), PWA (không tray / hotkey / PTY tốt), NW.js / Neutralino / Electrobun (hệ sinh thái yếu hoặc không có Node) |

## 1. Dự án là gì, có gì, chạy thế nào
- **Là gì**: app cục bộ, một chủ, Windows: quản lý nhiều account Claude Code theo mô hình **một account cho cả máy** (token ở `~/.claude`,
  account khác cất ở kho `~/.claude-<id>`), switch an toàn, xem `/usage` thật, token usage từ transcript, quản lý project + conversation
  (đọc lượt, Tiếp tục / Bản sao / Rẽ nhánh), khoá bằng Windows Hello. Kèm CLI `claude-switch` dùng chung lõi, và add-on cache guard.
- **Chạy thế nào**: `server.js` (Node 24 chạy thẳng `.ts`) → `composeServer` → `node:http` ở `127.0.0.1:4317`; trang tĩnh build bằng esbuild
  (`web/` → `dashboard/dist`, `public/dist`); dữ liệu ở `%LOCALAPPDATA%\claude-account-dashboard` (`app.db` SQLite WAL, journal, lock, passkeys).
- **Kiến trúc**: Ports & Adapters, DI thủ công ở `src/composition/app-services.ts` (server và CLI dùng chung), depcruise ép tầng,
  ACL `src/infrastructure/claude-code/` là nơi duy nhất biết định dạng Claude Code, use case phát event lên EventBus, saga có journal.
- **~50 endpoint**: accounts (list, status, draft/commit/discard, login flow, logout, terminal, limits, usage, activate, switch-preview, switch,
  delete), projects (CRUD, inspect, pick-folder, suggestions, running, tree, file, open, launch), conversations (list, đọc trang lượt, mark),
  memory-shares, settings, system/compatibility, auth (passkey ceremonies, logout).

## 2. Style & convention phải mang sang desktop (không đổi)
| Nhóm | Quy ước |
|---|---|
| Luật bất biến | 12 luật AGENTS.md: không lộ / copy token (move + SwitchLock + saga), chỉ số thật, step-up Windows Hello, switch đóng mọi Claude Code sau khi xem danh sách, chỉ dựa thứ Claude Code công bố (ACL), rule ở use case + Policy, UI chỉ render `state`/`allowedActions` |
| Code | TS erasable-only (không enum / namespace / parameter properties), file < 200 dòng, kebab-case mô tả, comment tiếng Anh, `DomainError('<CODE>')` + câu Việt trong `src/i18n/`, một cách làm cho mỗi việc |
| Tầng | domain thuần → application chỉ ports → chỉ infrastructure đụng fs/child_process/os → `web/` chỉ `import type` từ `src/` |
| Frontend | Lit light DOM, một Store quan sát được / trang, ApiClient mỗi endpoint một method có kiểu, ActionRegistry (nút → lệnh → action của policy), số cũ mờ khi tải, không số giả |
| Test | node:test, characterization qua HTTP thật trên sandbox + `claude` giả, UI test trong trình duyệt thật (layout-audit, xem ảnh), real-claude riêng, guardrail test cho luật dự án |
| Quy trình | plan ↔ ma trận test, self-review, docs cập nhật cùng thay đổi, chủ dự án tự git, mockup theo vòng |
| Thiết kế (mới, decision 68) | TTY: pane viền kẻ, status line cửa sổ đánh số, `:` finder, mọi hành động hiện phím, toàn mono (Azeret Mono), một màu nhấn acid-lime `#b8ff3c` (sáng `#2f7d00`), không hiệu ứng nền, vào trang hiện tuần tự trên→dưới, phím mũi tên đổi pane |

## 3. Backend: giữ gì, sửa gì, bỏ gì
| Phần | Quyết định | Ghi chú |
|---|---|---|
| `src/domain/**` | **Giữ nguyên** | Thuần, không I/O |
| `src/application/**` (use case, saga, ports, event bus) | **Giữ nguyên** | Không biết transport; switch saga + recovery là tài sản quý nhất |
| `src/infrastructure/claude-code/**` (ACL) | **Giữ nguyên** | Chạy được trong Node của Electron. Lưu ý K4 (tên exe) |
| `src/infrastructure/persistence/sqlite/**` | **Giữ**, kiểm K1 | `node:sqlite` chỉ import ở `sqlite-database.ts` → có đổi sang better-sqlite3 cũng chỉ 1 file |
| `src/infrastructure/os/**`, `project-files/**`, `system/**` | **Giữ**; `app-paths.ts` thêm chế độ "đã đóng gói" | `APP_ROOT` tính từ `import.meta.url` → trong gói asar phải đổi |
| `src/composition/app-services.ts`, `startup.ts` | **Giữ**, thêm composition cho desktop | CLI vẫn chạy bằng Node thường như cũ, dùng chung `app.db` (WAL) + lock |
| `src/interfaces/http/router.ts` + controllers | **Giữ**, dùng làm bảng lệnh cho IPC | Controller đã chỉ map input → use case; IPC gọi cùng handler với `ctx` (params, query, body) |
| `create-request-handler`, `request-guard`, `static-file-server`, `appearance-html`, `dev-live-reload` | **Chỉ dùng cho chế độ web** (nếu còn giữ) | Desktop không cần: file nạp từ gói, kiểm người gửi IPC thay cho Host/Origin, giao diện đọc qua preload trước khi vẽ |
| `infrastructure/auth` (SessionStore cookie, PasskeyService WebAuthn) | **Thay bằng adapter desktop** | "Đã mở khoá" + idle 30 phút / tối đa 8 giờ giữ ở main process; step-up = Windows Hello native (K2) |
| Settings `ui` = `sky` / `console` | **Migration thêm bước** (không sửa bước cũ) | Giao diện mới thay 2 giao diện cũ (cần quyết, mục 9) |
| Cần thêm (nhỏ) | Query "conversation gần đây mọi project" (màn `0:sys`); đẩy event từ EventBus sang UI (switch xong, session chạy/dừng) thay cho poll 30–60 s | Index conversation đã có đủ dữ liệu; chỉ thêm use case đọc |

Điểm yếu thật của backend (không ngăn việc giữ lại): SQLite đồng bộ + đọc transcript lớn chạy cùng luồng xử lý request (desktop giải
bằng utilityProcess); UI phải poll; `process.platform` chưa tách theo OS; vài file ít test (`open-console-window`, `claude-terminal-launcher`,
`auth-routes`). Tổng thể: **trên trung bình rõ rệt** (tầng tách thật, test lỗi saga, ACL có version) — không có lý do làm lại.

## 4. Chọn tech stack
### 4.1 Shell
| Tiêu chí | **Electron 45** | Tauri 2 + Node sidecar | PWA (Edge "Cài đặt app") |
|---|---|---|---|
| Dùng lại backend Node | Trực tiếp (utilityProcess) | Qua sidecar (Node SEA / node.exe kèm theo) + HTTP | Giữ server như cũ |
| node-pty + xterm.js (plan 06) | Bộ chuẩn của VS Code | Sidecar hoặc viết lại bằng Rust (portable-pty) | Như web hiện tại |
| Agent SDK (forkSession) | Chạy được (worker Node) | Trong sidecar | Như cũ |
| Windows Hello | Native addon / helper | Plugin / Rust | WebAuthn như cũ (chạy ổn) |
| Tray, hotkey toàn cục, autostart, 1 instance, titlebar tuỳ biến | Có sẵn | Có sẵn | Không / rất hạn chế |
| Dung lượng / RAM | ~150–300 MB cài, 150–400 MB RAM | Shell nhỏ nhưng + Node ~80 MB → lợi thế mất gần hết | Nhỏ nhất |
| Ngôn ngữ thêm | Không | Rust | Không |
| Rủi ro | Thấp, hệ sinh thái lớn nhất | Hai runtime, quản lý vòng đời sidecar | Không đạt mục tiêu "desktop-app" |

→ **Electron**. Máy chủ dự án 32 GB RAM; chi phí dung lượng không đáng so với việc dùng lại 100% lõi Node.

### 4.2 Frontend
| Lựa chọn | Đánh giá |
|---|---|
| **Lit + TS + esbuild (khuyến nghị)** | Mockup đã viết bằng template string → chuyển sang `html\`\`` gần như cơ học; đúng convention (#16, #19); nhẹ; đủ nhanh cho dữ liệu cỡ này (vài account, vài trăm conversation). Danh sách dài: `@lit-labs/virtualizer` chỉ khi đo thấy cần |
| SolidJS / Svelte 5 | Nhanh, có transition sẵn, nhưng đổi build + convention + test; lợi ích không đo được ở quy mô này |
| React | Nặng, không cần |

Giữ thêm: CSS token theo mockup (`--bg`, `--acc`…; chỉ đọc `data-theme`), font **tự lưu** (Azeret Mono, OFL) như font console hiện tại,
chuyển động bằng CSS + WAAPI (cascade vào trang, meter đầy từng ô, counter-roll), `prefers-reduced-motion`.

### 4.3 Công cụ
| Việc | Chọn | Vì sao |
|---|---|---|
| Đóng gói | **electron-builder** (NSIS per-user, không cần admin) | Forge không có maker NSIS chính thức; builder có auto-update (electron-updater) nếu sau này cần |
| Build main / backend | esbuild (đã có) bundle `.ts` → `.js` | Không phụ thuộc việc Electron có bật type stripping hay không |
| Dev | esbuild watch + reload cửa sổ / restart utilityProcess | Giống `npm run dev` hiện tại, không thêm Vite |
| Test UI | playwright-core `_electron.launch` | Dùng lại `layout-audit` + kịch bản; chụp ảnh như cũ |
| Dependency mới | `electron`, `electron-builder` (dev); có thể 1 addon Windows Hello | Cần chủ dự án duyệt (#19) |

## 5. Kiến trúc đích
```
┌ Electron main (vỏ mỏng) ────────────────────────────────────────────────┐
│ cửa sổ frameless + titleBarOverlay (nút Windows tô theo token)          │
│ tray (S% / W% account đang dùng), hotkey toàn cục, 1 instance, autostart│
│ khoá: unlocked + idle timer; Windows Hello native (HWND của cửa sổ)     │
│ host PTY (node-pty) cho terminal trong app (plan 06)                    │
└──────────────┬───────────────────────────────────────┬──────────────────┘
               │ MessageChannelMain (port trực tiếp)    │
┌ utilityProcess: backend ─────────┐        ┌ renderer (sandbox, contextIsolation) ┐
│ composeAppServices (src/ như cũ)│◄──────►│ preload: cad.invoke(method, path, body) │
│ Router (cùng bảng route)        │ events │ web/ mới: Lit + TTY tokens            │
│ EventBus → đẩy sự kiện sang UI  │───────►│ ApiClient: đổi fetch → invoke         │
└─────────────────────────────────┘        └───────────────────────────────────────┘
CLI claude-switch: Node 24 thường, cùng src/, cùng app.db + account-switch.lock (không đổi)
```
- `ApiClient` giữ nguyên chữ ký từng method; chỉ thay lớp gửi. `api-types.ts` vẫn `import type` từ `src/`.
- Step-up gắn `<action>:<id>`: main hiện hộp Windows Hello với câu nói rõ việc ("Xoá account …"), use case chỉ chạy tiếp khi verifier trả
  OK — cùng vị trí trong use case như bây giờ (sau các kiểm tra có thể từ chối).
- Chế độ web (`npm start`) có thể giữ song song cho tới khi chủ dự án bỏ: cùng router nên characterization test HTTP vẫn phủ logic.

## 6. Mockup → dữ liệu thật
| Cửa sổ mockup | Nguồn dữ liệu hiện có | Thiếu |
|---|---|---|
| `lock` / `start` (~home) | TimeFacts (tính từ giờ máy), trạng thái khoá | — |
| `0:sys` | accounts + limits, running sessions, process list (switch-preview), token usage | Conversation gần đây **mọi** project (query mới trên index sẵn có) |
| `1:accounts` + details + "resets soonest" | accounts, limits (sắp xếp thuần), activation | — |
| `2:projects` | projects, running | — |
| `3:usage` | token usage (ngày / model), lịch sử `/usage` | Có thể cần endpoint đọc lịch sử `/usage` theo thời gian (bảng đã có) |
| `4:<project>` conversations / source / harness | đủ (plan 05, 09) | terminal = plan 06 |
| overlay `switch` (saga từng bước) | switch-preview + switch | Tiến độ từng bước: nay switch trả kết quả một lần; muốn in từng bước thật thì đẩy event từng bước saga (đề xuất) |
| `:` finder | projects + conversations (Ctrl K hiện có) | Thêm "hành động" vào finder |
| `5:handbook`, `6:backup` | "soon" | Chưa có tính năng |

## 7. Rủi ro + kiểm trước (spike, Phase 0)
| # | Kiểm | Nếu hỏng |
|---|---|---|
| K1 | `node:sqlite` có trong Node của Electron 45 (main + utilityProcess), mở `app.db` WAL cùng lúc với CLI | better-sqlite3 sau `sqlite-database.ts` (1 file) |
| K2 | Windows Hello native từ Electron (`IUserConsentVerifierInterop.RequestVerificationForWindowAsync` với HWND) | Thử trước WebAuthn trong Electron 45; báo cáo Electron 44 bị treo → không dựa vào. Phương án phụ: helper .exe nhỏ hoặc PowerShell WinRT |
| K3 | Worker Agent SDK chạy từ app đã đóng gói (spawn bằng `utilityProcess` hoặc `ELECTRON_RUN_AS_NODE`); loại binary ~330 MB của SDK khỏi gói | Giữ "nút tự ẩn" như hiện tại (TurnBranchSupport.unavailable) |
| K4 | Tên exe của app **không** được là `claude.exe` (detection khớp theo tên + đường dẫn); switch không đóng nhầm app | Đặt tên `cad.exe` |
| K5 | Đường dẫn trong gói (asar) cho file JSON dữ liệu của ACL (`account-scoped-state-keys.json`, `transcript-line-types.json`, `excluded-entries.json`…) | `asarUnpack` hoặc import JSON vào bundle |
| K6 | node-pty (N-API) chạy với Electron 45 | Giữ "↗ Terminal" ngoài (đã có) |
| K7 | `claude` mở từ app không kế thừa biến môi trường lạ của Electron (`ELECTRON_*`) — giống bug đã sửa với biến của session Claude Code | Lọc env trong `claudeEnvFor` |
| K8 | Không code signing → SmartScreen "unknown publisher" lần đầu | Chấp nhận (một chủ) hoặc chứng chỉ sau |

## 8. Lộ trình đề xuất (ước lượng thô, một người + agent)
| Phase | Nội dung | Ước lượng |
|---|---|---|
| 0 Spike | K1–K7 trên một app Electron trống + backend thật trên sandbox | 2–3 ngày |
| 1 Vỏ + cầu nối | Electron main, utilityProcess backend, IPC dùng Router, preload, ApiClient transport, khoá + Windows Hello native, app-paths gói, test IPC | 4–6 ngày |
| 2 UI TTY | Khung (titlebar, status line, cmdline, finder, help, phím), rồi từng cửa sổ: lock/start → sys → accounts + switch → projects → project (conversations, source, harness) → usage. Mỗi màn: Sáng/Tối, Đang tải, test UI + xem ảnh | 3–5 tuần |
| 3 Native | Tray, hotkey, autostart (thay scheduled task), 1 instance, thông báo (chỉ số thật), electron-builder | 3–5 ngày |
| 4 Terminal | Plan 06 trên Electron (node-pty ở main, xterm.js ở renderer) | theo plan 06 |
Thứ tự an toàn: Phase 1 có thể chạy với UI hiện tại trong cửa sổ Electron để kiểm cầu nối trước khi viết UI mới.

## 9. Cần chủ dự án quyết (đổi hành vi / phạm vi)
1. **Còn giữ bản web (trình duyệt / điện thoại) không?** Giữ = hai đường vào (HTTP + IPC); bỏ = gỡ server HTTP, passkey WebAuthn, test 390px.
2. **Khoá Windows Hello trong desktop**: đổi WebAuthn passkey → Windows Hello native (cùng mức "chủ máy xác nhận", không còn `passkeys.json`, không còn mã setup 6 số). Đồng ý?
3. **Ngôn ngữ UI**: mockup tiếng Anh, AGENTS nói UI tiếng Việt. Desktop dùng tiếng nào?
4. **Bỏ 2 giao diện cũ** ("Bầu trời", "Bàn điều khiển") và nút Giao diện (#61, #63) → chỉ TTY Sáng / Tối / Theo máy?
5. **Memory dùng chung**: mockup đã bỏ khỏi UI; giữ tính năng ở backend (ẩn) hay gỡ hẳn?
6. **Tính năng native mới** (đều là đề xuất): tray hiện S% / W%, hotkey gọi cửa sổ, thông báo khi phiên reset, chạy cùng Windows thay scheduled task.
7. **Dependency mới**: `electron`, `electron-builder`, có thể 1 addon Windows Hello.
(Thiết kế đã chốt: staging-1/v1 "TTY", quyết định 69 — không còn chờ v2–v4.)

## Nguồn
- Electron releases (45.3.x: Chromium 156, Node 24.22.2): https://releases.electronjs.org/releases/stable
- WebAuthn trong Electron trên Windows bị treo (Electron 44.1.0): https://github.com/emah-maker/lumen/pull/195 ; thiếu account chooser: https://github.com/n3yne/MSP_PlusPlus/pull/17
- WebView2 nhúng không hỗ trợ đủ WebAuthn (Outlook add-in): https://learn.microsoft.com/en-us/answers/questions/2155556/enabling-passkeys-for-outlook-add-in
- UserConsentVerifier / IUserConsentVerifierInterop: https://learn.microsoft.com/en-us/uwp/api/windows.security.credentials.ui.userconsentverifier ; https://learn.microsoft.com/windows/win32/api/userconsentverifierinterop/nn-userconsentverifierinterop-iuserconsentverifierinterop
- Electron utilityProcess: https://electronjs.org/docs/latest/api/utility-process ; process model: https://electronjs.org/docs/latest/tutorial/process-model
- Tauri vs Electron (số đo khác nhau giữa nguồn): https://dev.to/gethopp/tauri-vs-electron-performance-bundle-size-and-the-real-trade-offs-1el4 ; https://betterstack.com/community/guides/scaling-nodejs/tauri-vs-electron-vs-deno-vs-electrobun/
- Đóng gói: https://blog.openreplay.com/packaging-distributing-electron-apps/ ; https://www.npmjs.com/package/electron-forge-maker-nsis
- node:sqlite trong Electron main (bên thứ ba, chưa có tài liệu chính thức → K1): https://rxdb.info/articles/electron-sqlite.html
