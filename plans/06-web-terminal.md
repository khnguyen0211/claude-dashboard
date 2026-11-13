# Plan 06 — Claude Code ngay trong trang (terminal thật trong trình duyệt)

> Viết 23/10/2026, cập nhật 24/10/2026 sau khi chốt Q1–Q7. Claude Code **2.1.309** · Node 24.13.0 · Windows 11 · RAM máy 32 GB.
> Phương án: **A** (chủ dự án chọn). Giao diện: `mockups/chat-v1.html`. Nối tiếp `plans/05-conversations-implementation.md`.
> Theo luật 11 (`docs/claude-code-integration.md`) và luật 12 (`docs/feature-workflow.md`). Quyết định: `docs/decisions.md` #57, #58.
> **Trạng thái: chờ chủ dự án review vòng cuối rồi mới code.**

---

## 0. Phạm vi

### 0.1 Mục tiêu
Trên trang của một project, chọn một conversation rồi **gõ cho Claude Code ngay trong khung phải, y như ở terminal**: mọi slash
command, picker (`/model`, `/resume`, `/rewind`…), Esc Esc, Shift+Tab, `@` file, `!` bash, dán ảnh. Khung phải chạy **chính giao diện
terminal của Claude Code**: server chạy `claude --dangerously-skip-permissions --resume <id>` trong một pseudo-terminal (ConPTY của
Windows, qua `node-pty`), trang hiển thị bằng xterm.js. Dashboard **không đọc, không vẽ lại** gì của Claude Code: chỉ chuyển byte.

### 0.2 Ngoài phạm vi
| Không làm | Vì sao |
|---|---|
| Chat UI tự vẽ (phương án B: `claude -p --input-format stream-json`) | Tài liệu (headless, remote-control): lệnh "chỉ có trong terminal" không chạy; kiểm thật 23/10: `/resume isn't available in this environment` |
| Dùng từ điện thoại / máy khác | Server chỉ nghe `127.0.0.1`/`::1` (non-goal). Đường chính thức cho điện thoại: Remote Control (`claude --remote-control`) |
| Terminal sống qua lần server khởi động lại | Nợ có chủ đích D1 (§9.3); bản này báo "Phiên đã kết thúc" + "Mở lại ở đây" |
| Agent SDK | Tài liệu: bên thứ ba không được dùng claude.ai login cho SDK |
| Ghi vào cấu hình Claude Code (`/terminal-setup`, `settings.json`, keybindings) | Tiêu chí 1.7: không ghi cấu hình của Claude Code |
| Hộp "Rời trang?" khi đóng tab | Q5: đóng tab không mất gì (Q2) |

### 0.3 Quyết định đã chốt (24/10/2026; lý do theo 3 tiêu chí: tài liệu / hành vi Claude Code · mục đích dự án · cách developer dùng)
| # | Quyết định | Lý do chính | Ghi ở |
|---|---|---|---|
| Q1 | **Thêm 5 thư viện** (§3): `node-pty`, `@xterm/xterm`, `@xterm/addon-fit`, `@xterm/headless`, `@xterm/addon-serialize`. Không thêm `ws` | Đúng bộ của terminal VS Code mà tài liệu Claude Code đã tính đến (`/terminal-setup`, tắt GPU); `node-pty` có bản build sẵn win32-x64, N-API; mỗi gói làm một việc không có đường khác; cùng một đợt phát hành 22/12/2025, MIT | #58 |
| Q2 | **Đóng tab: Claude chạy tiếp**; mở lại trang thấy đúng màn hình. **Tự dừng** terminal khi Claude **đã xong lượt** (`status: "idle"` trong `claude agents --json`) **và không tab nào xem ≥ 60 phút**; conversation còn nguyên, "Mở lại ở đây" là tiếp tục | Làm y như Claude Code: "Detaching never stops a background session"; supervisor dừng session "finished or waiting for your next message, and unattached for about an hour" và "resumes where it left off" (agent-view). Không mất lượt đang làm vì lỡ đóng tab | #58 |
| Q3 | **Không cần Windows Hello** để mở terminal (chỉ cần phiên passkey). **Điều kiện bắt buộc**: CSP + `frame-ancestors 'none'` trong Phase 1 | Luật 3 dành step-up cho thao tác mất / lộ dữ liệu; "▶ Tiếp tục" (terminal ngoài) và switch cũng không step-up. Rủi ro thật là XSS gõ vào terminal *đang mở*: step-up không chặn được, CSP mới chặn | #58 |
| Q4 | **Không giới hạn thấp**; chặn an toàn ở **8** terminal trong trang (`TERMINAL_LIMIT_REACHED`, kèm danh sách để đóng). Dọn tài nguyên bằng luật tự dừng Q2 | Claude Code không giới hạn thấp (Remote Control server mặc định `--capacity` 32) mà tự dừng session rảnh. Đo 24/10: session chính 200 MB–~1 GB, chủ máy chạy 2–3 session song song, máy 32 GB | #58 |
| Q5 | **Không** hộp "Rời trang?" | Sau Q2 đóng tab không mất gì; hộp này sẽ bật mỗi lần chuyển Accounts ↔ Projects / F5. Lỡ Ctrl+W: Ctrl+Shift+T mở lại đúng màn hình | #58 |
| Q6 | **Giữ** nút mở terminal riêng, đổi tên "↗ Terminal"; nút chính là "▶ Tiếp tục ở đây" | Terminal thật làm tốt hơn vài việc (thông báo desktop, OSC 7501, dán khối lớn); **sửa chính dashboard này** thì `npm run dev` restart liên tục, chỉ terminal ngoài sống sót (I1); dự phòng khi `node-pty` hỏng | #58 |
| Q7 | **Dashboard chứa Claude Code, không thay nó** (đổi plan 05 §0.2 "không gửi prompt từ web") | A chạy Claude Code nguyên vẹn, đúng non-goal "Không thay Claude Code"; lý do của §0.2 là "không thay", A giữ đúng lý do đó | #57 |

### 0.4 Định nghĩa xong
1. `npm run check` xanh (gồm test PTY thật với Claude giả, UI 4 khổ × sáng / tối, ảnh đã xem).
2. Mọi dòng ma trận §10 có test; bảng K §2.5 không còn ô "mở".
3. Chủ dự án tự gõ thử tiếng Việt bằng bộ gõ (Unikey / EVKey, Telex) trong trang và xác nhận.
4. `npm run test:real-claude` (file `web-terminal.real.js`) xanh; đo hiệu năng §11 đạt.
5. Docs §13 cập nhật; báo cáo tiếng Việt: đã kiểm / chưa chắc.

---

## 1. Hiện trạng dùng lại (không viết cách thứ hai)
| Có sẵn | File | Dùng cho |
|---|---|---|
| Toàn bộ luật "mở conversation": project, account, khoá switch, `openAs`, `homeCwd`, id bản sao, ghi lịch sử mở, sự kiện | `application/projects/launch-project.ts` (+ `#what`), `domain/conversation/conversation-policy.ts` | **Mở rộng**, thêm nơi mở `where: 'window' \| 'page'` |
| Tham số lệnh `claude` theo session (`--session-id`, `--resume`, `--fork-session --session-id`) | `claude-code/claude-session-opener.ts#claudeCommand` | Tách thành mảng tham số dùng chung (§4.2) |
| Tìm `claude.exe` / `.cmd`, env sạch, cờ bypass, khoá switch trước khi chạy | `claude-executable.ts`, `claude-cli-env.ts` (`claudeEnvFor`), `claude-launch-flags.ts`, `ClaudeCliRunner` (`beforeTokenUse`, `quoteForCmd`) | Tách "launch spec" dùng chung với PTY (§4.2) |
| Tiến trình + `claude agents --json` (pid, sessionId, kind, **status**) | `claude-session-inventory.ts`, `cached-running-sessions.ts` | "● trong trang", luật tự dừng Q2 |
| Switch đóng mọi tiến trình Claude Code sau khi chủ máy xem danh sách | `switch-account.ts`, `process-terminator.ts`, `kill-process-tree.ts` | PTY claude nằm sẵn trong danh sách |
| EventBus (`AccountSwitched`…) | `application/events/*` | Ghi lý do "switch" cho terminal bị đóng |
| Router + request-guard (Host / Origin / POST JSON) + phiên passkey | `interfaces/http/*`, `infrastructure/auth/session-store.ts` | Thêm một kiểu route SSE (§6) |
| SSE (chỉ ở dev: `/__dev/events`) | `interfaces/http/dev-live-reload.ts` | Mẫu ghi `text/event-stream`; script inline của nó phải thành file (CSP §8) |
| Trang project, `DetailStore`, khung lượt, popup "đang chạy" | `web/project-detail/**` | Thêm khung terminal |

---

## 2. Claude Code: chạy gì, đọc gì, phím nào

### 2.1 Lệnh `claude` dashboard chạy trong PTY (tầng A: `claude --help`, sessions docs; không thêm cờ nào khác)
| Khi | Lệnh |
|---|---|
| Tiếp tục conversation đã chọn | `claude --dangerously-skip-permissions --resume <session-id>` |
| Bản sao | `claude --dangerously-skip-permissions --resume <session-id> --fork-session --session-id <uuid tạo ở dashboard>` |
| Conversation mới ("+ Mới" ở chế độ trong trang) | `claude --dangerously-skip-permissions --session-id <uuid tạo ở dashboard>` |
| Thư mục chạy (cwd) | `homeCwd` của conversation nếu còn, không thì thư mục project (giống "▶ Tiếp tục" hiện tại) |
| Env | `claudeEnvFor({ envConfigDir: null })` (bỏ `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_CODE_SESSION_ID`… và `node_modules\.bin` khỏi PATH) + bỏ `CAD_*` |
| Kích thước | `cols`/`rows` từ addon-fit của tab đang gõ; mặc định 120 × 32 trước khi tab báo |

### 2.2 Lệnh `claude` dashboard đọc (đã có)
`claude agents --json` (qua `ClaudeCliRunner`, cache 5 s): `pid`, `sessionId`, `kind` (`interactive` / `background`), `status`
(`busy` / `waiting` / `idle`), `waitingFor`. Dùng cho: "● trong trang" (pid thuộc PTY của dashboard; sessionId lấy từ đây vì `/clear`,
`/resume`, `/branch` đổi session giữa chừng — luật cũ của ACL) và luật tự dừng Q2 (chỉ dừng khi `status = "idle"`).

### 2.3 Claude Code làm gì → dashboard làm gì (luật 11b)
| Claude Code (tài liệu) | Dashboard |
|---|---|
| Chạy tương tác trong một TTY; `--resume` mở đúng conversation (sessions) | Chạy đúng lệnh §2.1 trong ConPTY; transcript vẫn `entrypoint: "cli"` (K7) |
| Resume cùng session ở 2 nơi → tin nhắn xen kẽ (sessions) | Đang chạy ở terminal khác → hỏi như popup hiện có (quyết định 38); đang mở trong trang → **về khung đó**, không mở tiến trình thứ hai |
| Ngắt người xem không dừng session; supervisor dừng session rảnh, không gắn ~1 giờ (agent-view) | Q2 |
| Ctrl+J / `\`+Enter xuống dòng ở mọi terminal; Shift+Enter tuỳ terminal (terminal-config) | Shift+Enter trong trang gửi Ctrl+J (`\n`) |
| Windows: Backspace dạng `^H` = Ctrl+Backspace (terminal-config) | xterm.js gửi DEL (`\x7f`) cho Backspace, `^H` cho Ctrl+Backspace: khớp |
| Dán ảnh trên Windows: **Alt+V** (interactive-mode) | Alt+V đi thẳng tới Claude; Claude tự đọc clipboard của máy (server = máy này) |
| Tắt WebGL ở terminal VS Code "to prevent garbled text" (terminal-config) | Renderer DOM mặc định của xterm.js, không nạp WebGL |
| `←` trên prompt trống chuyển session ra nền (agent view, research preview) | Không chặn; khung hiện agent view của Claude Code; danh sách thấy `kind: background` |
| `/exit`, Ctrl+D hai lần thoát | PTY kết thúc → "Phiên đã kết thúc" + "Mở lại ở đây" |
| Bàn phím: `CLAUDE_CODE_BS_AS_CTRL_BACKSPACE` nếu Backspace xoá cả từ (terminal-config) | Chỉ dùng nếu K4 thất bại với bộ gõ thật |

### 2.4 Phím tắt (interactive-mode) trong trình duyệt
| Phím của Claude Code | Trong trang | Xử lý |
|---|---|---|
| Ctrl+C (ngắt), Esc, Esc Esc, Shift+Tab, Tab, Ctrl+J, Ctrl+Enter, Ctrl+A/E/K/U/Y, Ctrl+R, Ctrl+L, Ctrl+O, Ctrl+G, Ctrl+B, Ctrl+S, Ctrl+D, Ctrl+P, Ctrl+_, Alt+P/T/O/M/B/Y, Alt+V | Tới Claude (xterm.js chặn mặc định của trình duyệt) | Kiểm từng phím: K15 |
| **Ctrl+K** (xoá tới cuối dòng) | Đụng **Ctrl+K của dashboard** (mở nhanh project) | Quick-launcher **bỏ qua** khi focus đang trong terminal |
| **Ctrl+W** (xoá tới khoảng trắng trước) | Trình duyệt đóng tab, trang **không chặn được** | Dùng Ctrl+Backspace (tài liệu); lỡ đóng → Ctrl+Shift+T, terminal vẫn chạy (Q2) |
| **Ctrl+T** (checklist), **Ctrl+N** (lịch sử) | Trình duyệt giữ | Ctrl+N: dùng ↓. Ctrl+T: ghi trong dải gợi ý; đổi phím qua keybindings của Claude Code là việc của chủ máy |
| Alt+D, Alt+F (xoá / nhảy từ) | Trình duyệt có thể giữ (thanh địa chỉ, menu) | K15 |
| Copy chữ | Ctrl+C là ngắt | **Ctrl+Shift+C** copy vùng chọn, **Ctrl+Shift+V** / chuột phải dán |

### 2.5 Bảng K — kiểm bằng Claude Code thật
| # | Câu hỏi | Kết quả / cách kiểm |
|---|---|---|
| K1 | `node-pty` 1.1.0 có bản build sẵn Windows x64 + Node 24? | ✅ 23/10: cài 5 s; `prebuilds/win32-x64/{pty,conpty}.node` + `conpty/{conpty.dll,OpenConsole.exe}`; N-API (`node-addon-api`) |
| K2 | Giao diện Claude Code trong ConPTY, bộ đọc xterm.js hiểu? | ✅ sẵn sàng ~1,9 s; `❯`, dòng trạng thái đọc đúng (`@xterm/headless`) |
| K3 | Xuống dòng không gửi | ✅ Ctrl+J |
| K4 | Tiếng Việt | ✅ chữ có dấu; ✅ sửa bằng DEL → "việt"; ❌ bằng `\x08` (xoá cả từ). **Mở**: chủ dự án gõ bằng Unikey / EVKey trong trang (Phase 0) |
| K5 | Picker `/model` | ✅ |
| K6 | `claude agents --json` thấy session | ✅ `kind: interactive`, `pid` = pid của PTY |
| K7 | Transcript | ✅ `entrypoint: "cli"` |
| K8 | Đóng | ✅ `claude.exe` thoát 113 ms sau `pty.kill()`; thư mục cwd còn khoá vài giây (OneDrive / handle) |
| K9 | Đổi kích thước (fit) không vỡ màn hình | **Mở** → trình duyệt thật: kéo cửa sổ 1920 → 768 → 1366 khi Claude đang trả lời; nếu vỡ: gửi Ctrl+L (tài liệu: "Forces a full terminal redraw") |
| K10 | Dán ảnh Alt+V | **Mở** → copy ảnh, Alt+V trong trang → thấy chip `[Image #1]` |
| K11 | Server bị kill (taskkill /F) thì `claude.exe` trong PTY? | **Mở** → nếu còn sống (mồ côi): lưu pid vào `<data>/page-terminals.json`, server khởi động lại thì đóng chúng (§9.2 S5) |
| K12 | Mở lại tab: `@xterm/headless` + serialize dựng đúng màn hình | **Mở** → đóng tab giữa lượt, mở lại, so ảnh |
| K13 | `←` agent view, Ctrl+B bên trong PTY | **Mở** (dự kiến như terminal) |
| K14 | Trang sáng: Claude Code đoán nền qua OSC 11, xterm.js trả lời? | **Mở** (thấp; terminal luôn nền tối) |
| K15 | Từng phím §2.4 tới Claude hay bị trình duyệt (Edge, Chrome) giữ | **Mở** → bảng kết quả từng phím |
| K16 | `status` của session tương tác vừa xong lượt là `idle`; đang hỏi (`AskUserQuestion`) là `waiting` | **Mở** → quan sát `claude agents --json` |

---

## 3. Thư viện (Q1)
| Gói (cài đúng phiên bản) | Chạy ở | Làm gì | Vì sao không tự viết |
|---|---|---|---|
| `node-pty@1.1.0` | server (native, N-API) | Mở ConPTY, chạy `claude` như trong terminal thật | Node không có API ConPTY; VS Code dùng gói này |
| `@xterm/headless@6.0.0` | server | Giữ "màn hình" của mỗi terminal (đọc output) | Cần trình giả lập đầy đủ để biết màn hình hiện tại |
| `@xterm/addon-serialize@0.14.0` | server | Chụp màn hình + scrollback thành chuỗi để tab mới / tab mở lại vẽ đúng (Q2) | Định dạng do chính xterm.js đọc lại |
| `@xterm/xterm@6.0.0` | trang (esbuild đóng gói, tải động) | Trình giả lập terminal trong trình duyệt | Rất lớn, VS Code dùng |
| `@xterm/addon-fit@0.11.0` | trang | Tính `cols`/`rows` theo kích thước khung | Nhỏ, cùng đội bảo trì |

```bash
npm install --save-exact node-pty@1.1.0 @xterm/headless@6.0.0 @xterm/addon-serialize@0.14.0 @xterm/xterm@6.0.0 @xterm/addon-fit@0.11.0
```
- Vào `dependencies` (như `lit`: trang được build lúc `npm start`). Đều MIT, phát hành cùng ngày 22/12/2025 (một bộ tương thích).
- `node-pty` dùng `useConpty: true`; **không** bật `useConptyDll` (EXPERIMENTAL theo typings): dùng ConPTY của Windows 11.
- Luật tầng (`.dependency-cruiser.cjs`): `node-pty`, `@xterm/headless`, `@xterm/addon-serialize` chỉ được import trong
  `src/infrastructure/claude-code/terminal/`; `@xterm/xterm`, `@xterm/addon-fit` chỉ trong `web/project-detail/terminal/`.
- `project-guardrails.test.ts` (thư viện đã duyệt) thêm 5 tên này.

---

## 4. Kiến trúc

### 4.1 Bản đồ module (mỗi file < 200 dòng, một trách nhiệm)
```
domain/conversation/conversation-policy.ts      ~ RunningKind + 'page'; state 'open-here'; openAs(state, requested, ifRunning, where)
                                                  → 'resume' | 'fork' | 'focus' (đang mở trong trang + where 'page' = về khung đó)
application/
  ports/page-terminals.ts         (mới) PageTerminals: open · list · write · resize · close · attach(viewer) → detach
  ports/terminal-launcher.ts      ~ OpenRequest giữ nguyên; dùng chung cho cửa sổ và trang
  projects/launch-project.ts      ~ LaunchRequest + where: 'window' | 'page'; 'page' → PageTerminals.open, giới hạn 8 (Q4);
                                    LaunchResult + terminalId; ghi launches + ProjectLaunched như hiện tại (một luật, một chỗ)
  terminals/sweep-page-terminals.ts (mới) luật tự dừng Q2: mỗi 60 s, terminal không ai xem ≥ 60 phút + status idle → close('idle')
  conversations/conversation-queries.ts ~ "● trong trang": running entry có pid thuộc PageTerminals
infrastructure/claude-code/
  claude-launch-spec.ts           (mới) exe + args + env + khoá switch → { file, args | commandLine, env }; ClaudeCliRunner.spawn
                                    và PTY cùng gọi (không cách chạy claude thứ hai)
  claude-session-opener.ts        ~ claudeSessionArgs(session): string[] (claudeCommand = join của nó)
  cached-running-sessions.ts      ~ trả thêm pid + status
  terminal/pty-page-terminals.ts  (mới) PageTerminals trên node-pty (ConPTY) + @xterm/headless mỗi terminal
  terminal/terminal-screen.ts     (mới) headless Terminal + SerializeAddon: write · resize · snapshot()
interfaces/http/
  router.ts                       ~ thêm route SSE: router.events(path, handler(ctx, stream)) — cùng guard, cùng kiểm phiên
  controllers/terminal-routes.ts  (mới) §6
  dev-live-reload.ts              ~ script live-reload thành file /__dev/live-reload.js (CSP)
  http-response.ts / static-file-server.ts ~ header bảo mật §8
composition/terminal-services.ts  (mới) PtyPageTerminals, sweeper, subscriber AccountSwitched; LaunchProject nhận pageTerminals
web/project-detail/terminal/
  terminal-keys.ts                (mới, thuần, test) phím → gửi chuỗi / copy / để trình duyệt (§2.4)
  terminal-connection.ts          (mới) EventSource + hàng đợi phím có thứ tự + resize debounce + nối lại
  components/claude-terminal.ts   (mới) Lit; import('@xterm/xterm') động; addon-fit + ResizeObserver
web/project-detail/detail-store.ts ~ terminal: { status, terminalId, reason, typing }
web/project-detail/conversations/components/conversation-pane.ts ~ nút theo allowedActions + where; khung terminal
web/shared/quick-launcher.ts      ~ bỏ qua Ctrl+K khi focus trong .xterm
dashboard/project-terminal.css    (mới) khung, dải phím, trạng thái (token có sẵn)
scripts/build-web.mjs             ~ splitting: true (chunk xterm tải động) + build riêng xterm.css → dashboard/dist/xterm.css
```

### 4.2 Gom một cách chạy `claude` (nợ D3 trả ngay)
`claude-launch-spec.ts` là nơi **duy nhất** biết: tìm `claude.exe` hoặc `.cmd` (`findClaudeExecutable`), env (`claudeEnvFor`), cờ bypass,
quoting cho `cmd.exe` (`quoteForCmd`), và gọi `beforeTokenUse` (khoá switch). `ClaudeCliRunner.spawn` (child_process) và
`PtyPageTerminals` (node-pty) đều dựng lệnh từ đây. `.cmd` (Claude giả trong test): PTY chạy `cmd.exe /d /s /c "<line>"` dạng
`args` là **chuỗi** (node-pty trên Windows nhận command line nguyên văn). Test máy: không file nào khác gọi `findClaudeExecutable`.

### 4.3 PtyPageTerminals (server)
- `open(spec)`: `pty.spawn(file, args, { name: 'xterm-256color', cols, rows, cwd, env, useConpty: true })`; một `TerminalScreen`
  (headless, `scrollback: 5000`); `onData` → screen.write + gom 16 ms rồi phát cho người xem; `onExit` → `ended { reason, code }`.
- `close(id, reason)`: `pty.kill()`; nếu `claude.exe` (pid) còn sau 3 s → `killProcessTree(pid)` (đã có trong `infrastructure/os`).
- Người xem: tab đầu tiên là **người gõ**; tab khác chỉ xem, có "Gõ ở đây" để giành. Chỉ người gõ được `input` / `resize` (I7).
- Không lưu DB: terminal là trạng thái sống của server (mất khi restart = D1). Chỉ lưu pid nếu K11 cho thấy mồ côi.

---

## 5. Luồng
| Việc | Luồng |
|---|---|
| Mở | "▶ Tiếp tục ở đây" → `POST /api/projects/:id/launch {mode, sessionId, ifRunning, where:'page'}` → `LaunchProject` (policy, account, khoá switch, `openAs`, giới hạn 8) → `PageTerminals.open` → `{ terminalId }` → trang mở SSE |
| Đang mở trong trang rồi | `openAs` → `'focus'` → trả `terminalId` có sẵn (không tiến trình thứ hai) |
| Đang chạy ở terminal khác | `CONVERSATION_RUNNING` → popup hiện có (Vẫn mở / ⑂ Mở bản sao / Huỷ) |
| Xem | SSE: `screen` (ảnh màn hình) rồi `out` liên tục |
| Gõ | xterm.js `onData` → hàng đợi → `POST input {viewerId, seq, data}` lần lượt (gom ≤ 8 ms, ≤ 64 KB) |
| Đổi khung | ResizeObserver → fit → debounce 100 ms → `POST resize {cols, rows}` (chỉ người gõ) → `pty.resize` + `screen.resize` |
| Đóng tab | SSE đóng → người xem = 0; Claude chạy tiếp (Q2) |
| Mở lại tab / tab khác | SSE mới → `screen` = `serialize()` → vẽ lại đúng |
| Tự dừng | Sweeper mỗi 60 s: không ai xem ≥ 60 phút **và** `status = idle` → `close('idle')` |
| "■ Đóng" | `POST close` → `close('closed')` |
| `/exit` | PTY thoát → `exit {reason:'exit'}` |
| Switch | Switch đóng tiến trình (đã có) → PTY thoát; subscriber `AccountSwitched` gắn lý do `switch` cho terminal vừa thoát |
| Server restart | Mọi PTY chết; tab nối lại → `TERMINAL_NOT_FOUND` → "Phiên đã kết thúc" + Mở lại |
| Phiên passkey hết hạn | SSE / input → 401 → trang về `/` như mọi trang; Claude chạy tiếp; mở khoá rồi mở lại trang là thấy |

---

## 6. API
| Method · Route | Vào | Ra | Lỗi |
|---|---|---|---|
| `POST /api/projects/:id/launch` (~) | `{ mode, sessionId?, ifRunning?, where?: 'window' \| 'page' }` (mặc định `window`) | `LaunchResult` + `terminalId` (khi `page`) | đã có + `TERMINAL_LIMIT_REACHED` 409 |
| `GET /api/terminals` | | `[{ terminalId, projectId, sessionId, startedAt, viewers, ended }]` | |
| `GET /api/terminals/:tid/events` | (SSE) | `screen` · `out` · `typing` · `exit` · ping 25 s | `TERMINAL_NOT_FOUND` 404 |
| `POST /api/terminals/:tid/input` | `{ viewerId, seq, data }` (data ≤ 64 KB) | `{ ok }` | 404 · `TERMINAL_READ_ONLY` 409 · `INVALID_REQUEST` (seq lùi) |
| `POST /api/terminals/:tid/resize` | `{ viewerId, cols, rows }` (2–500 × 2–200) | `{ ok }` | 404 · 409 |
| `POST /api/terminals/:tid/typing` | `{ viewerId }` | `{ ok }` (giành quyền gõ) | 404 |
| `POST /api/terminals/:tid/close` | | `{ ok }` | 404 |

SSE (mỗi `data` là một JSON, không xuống dòng thô):
```
event: screen  data: {"viewerId":"…","cols":120,"rows":32,"state":"<serialize()>","typing":true}
event: out     data: "<chunk>"
event: typing  data: {"typing":false}
event: exit    data: {"reason":"exit|closed|idle|switch","code":0}
: ping
```
Lỗi mới (`DomainError` + câu tiếng Việt + HTTP status): `TERMINAL_NOT_FOUND`, `TERMINAL_LIMIT_REACHED {open}`, `TERMINAL_READ_ONLY`.

---

## 7. Giao diện (theo `mockups/chat-v1.html`)
| Phần | Chi tiết |
|---|---|
| Trước khi mở | Khung lượt hiện có; nút theo `allowedActions`: **▶ Tiếp tục ở đây** (chính), **↗ Terminal** (cửa sổ riêng, như hiện tại), **⑂ Bản sao** (trong trang), ★ |
| Đang chạy trong trang | Khung đen đầy khung phải (font Cascadia Mono / Consolas); dải phím: Shift+Enter xuống dòng · Ctrl+Shift+C copy · Ctrl+Backspace xoá từ; "■ Đóng", "↗ Terminal riêng" |
| Tab chỉ xem | Dải "Đang gõ ở tab khác" + "Gõ ở đây" |
| Mất kết nối | Dải cảnh báo "đang nối lại… Claude Code vẫn chạy" (backoff 0,5 → 5 s) |
| Đã kết thúc | "Phiên đã kết thúc" + lý do (đã thoát / đã đóng / tự dừng sau 60 phút / switch account / server khởi động lại) + "▶ Mở lại ở đây" |
| Danh sách | "● trong trang" thay "Đang chạy" cho session do dashboard mở |
| Chế độ dev | Dải nhỏ "npm run dev: sửa src/ sẽ khởi động lại server và đóng terminal này" |
| Điện thoại (390) | Không vào được (localhost); khung vẫn đúng bố cục ở 390 cho test bố cục |
| Tải | xterm.js tải động khi mở terminal lần đầu (trang project không nặng thêm khi không dùng) |

---

## 8. Bảo mật
| # | Việc | Chi tiết |
|---|---|---|
| S1 | **CSP** cho mọi trang HTML (Phase 1, bắt buộc theo Q3) | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'` (+ `X-Content-Type-Options: nosniff`). `'unsafe-inline'` chỉ cho style: Lit dùng `style=` và xterm.js chèn `<style>`; script vẫn chỉ `'self'` |
| S1b | Live reload dev | Script inline → `/__dev/live-reload.js` để CSP giữ nguyên ở dev |
| S2 | Gọi từ trang khác | Cookie `SameSite=Strict` + request-guard (Host, Origin) cho cả SSE; `viewerId` / `terminalId` ngẫu nhiên (UUID) |
| S3 | Log | Không bao giờ log phím gõ hay output; chỉ mở / đóng / lỗi |
| S4 | Env | `claudeEnvFor` + bỏ `CAD_*` |
| S5 | Mồ côi khi server chết (K11) | Nếu có: `<data>/page-terminals.json` (pid + startedAt), khởi động server đóng các pid còn sống **và** là `claude.exe` tạo trước lúc đó |

---

## 9. Issues, rủi ro, nợ kỹ thuật

### 9.1 Issues (thiết kế đã xử lý)
| # | Issue | Xử lý |
|---|---|---|
| I1 | Server restart (`restart.bat`, `npm run dev` mỗi lần sửa `src/`) đóng mọi terminal trong trang | "Phiên đã kết thúc" + Mở lại; dải cảnh báo ở dev; khi sửa chính dashboard dùng "↗ Terminal" (Q6); D1 |
| I2 | Claude trong trang tự chạy `restart.bat` / `npm start` | Ghi README; không chặn |
| I3 | Ctrl+W / Ctrl+T / Ctrl+N bị trình duyệt giữ | §2.4; Q2 làm lỡ đóng tab vô hại |
| I4 | Ctrl+C ngắt vs copy | Ctrl+C luôn cho Claude; copy Ctrl+Shift+C |
| I5 | Dán khối rất lớn có thể rơi ký tự (tài liệu nói về terminal VS Code) | Gửi theo khối có thứ tự; README khuyên dùng file như tài liệu |
| I6 | Bộ gõ tiếng Việt | K4 (chủ dự án thử ở Phase 0) |
| I7 | Nhiều tab cùng một terminal | Một người gõ, các tab khác chỉ xem |
| I8 | Phiên passkey hết hạn khi đang mở | Gõ phím = thao tác (giữ phiên); hết hạn → về `/`, Claude chạy tiếp |
| I9 | Switch đóng terminal trong trang | Đúng luật 4; popup switch liệt kê như mọi tiến trình; khung báo "switch account" |
| I10 | RAM | Q4 (8) + Q2 (tự dừng) |
| I11 | Cùng conversation ở ngoài và trong trang | `openAs` + popup |
| I12 | `Ctrl+G` mở editor, link `file://` | Mở trên máy chạy server (= máy này) |
| I13 | Ctrl+K của dashboard nuốt Ctrl+K của Claude | Quick-launcher bỏ qua khi focus trong terminal |

### 9.1b Làm rõ sau review (24/10/2026)

#### Tiếng Việt (K4) — Approach & Solution

**Tại sao terminal hoạt động nhưng browser cần kiểm:**
- Terminal thật: Unikey hook ở OS/Win32 message level → intercept trước khi keystroke vào app → PTY chỉ nhận ký tự đã compose (`á`, `ê`…), không bao giờ thấy `a` + `s` thô.
- Browser/xterm.js: Unikey inject vào browser dạng OS keyboard message → browser nhận raw keydown → xterm.js `compositionHelper` xử lý. Nếu xterm.js gửi `Backspace (\x7f)` xuống PTY trước khi Unikey kịp gửi ký tự thay thế → PTY nhận backspace sai → chữ bị xoá nhầm.

**K4 test đã làm (script)** xác nhận ký tự có dấu hiển thị. Vấn đề còn mở là: bộ gõ Telex với Unikey khi sửa ký tự sai (backspace mode). Kiểm thật bởi chủ dự án là bắt buộc (Phase 0.4).

**3-tier solution (thử theo thứ tự, dừng khi OK):**

| Tier | Approach | Effort |
|---|---|---|
| **T1 — Out of the box** | xterm.js 6.x `compositionHelper` đã handle IME. Implement bình thường, chủ dự án thử Unikey thật trong Phase 0. Nếu works → done. | 0 extra code |
| **T2 — env flag** | Nếu T1 thất bại ở backspace: set `CLAUDE_CODE_BS_AS_CTRL_BACKSPACE=1` trong PTY env (plan §2.3 đã document). Claude Code có built-in support cho bộ gõ gửi `^H` thay `\x7f`. | 1 line trong `claudeEnvFor` |
| **T3 — composition guard** | Nếu T2 vẫn thất bại: 5 dòng trong `terminal-keys.ts` — không gửi `\x7f` khi `isComposing = true`. | ~5 dòng trong `terminal-keys.ts` |

```typescript
// terminal-keys.ts (T3, chỉ dùng nếu T1+T2 fail)
let isComposing = false;
xterm.textarea?.addEventListener('compositionstart', () => { isComposing = true; });
xterm.textarea?.addEventListener('compositionend', () => { isComposing = false; });
// trong onKey handler: if (isComposing && key.key === '\x7f') return;
```

**Không blocking implementation.** T1 rất có thể đủ (VS Code dùng cùng stack). Verify trong Phase 0.4, fix bằng T2/T3 nếu cần.

---

#### K16 (`status: "idle"`) — Context & Fallback Strategy

**Context:** `claude agents --json` trả về `status` field cho mỗi session:
- `busy` — Claude đang generate / chạy tool
- `waiting` — Claude dừng, chờ user xác nhận (permission, AskUserQuestion)
- `idle` — Claude đã xong lượt, chờ tin nhắn tiếp theo

**Tại sao sweeper cần `idle`:** Nếu dừng terminal khi `busy`/`waiting` → mất việc đang làm. Chỉ `idle` mới an toàn để auto-stop (Q2).

**Vấn đề:** `claude agents --json` được document cho background agents. Interactive session trong PTY có expose đúng `status` không → K16 phải verify.

**Fallback strategy (nếu K16 fail):**

| Fallback | Cách làm | Trade-off |
|---|---|---|
| **F1 — Bỏ check status** | Sweeper chỉ check "không ai xem ≥ 60 phút", không check `idle`. Stop bất kể status. | 60 phút đủ dài → chấp nhận được; hiếm khi Claude busy 60 phút không xem |
| **F2 — Heuristic quiet** | Nếu PTY không có output ≥ 5 phút → coi là idle. | Đơn giản; không 100% chính xác nhưng safe hơn F1 |
| **F3 — Manual only** | Bỏ auto-stop hoàn toàn, chỉ có nút "■ Đóng". | Đơn giản nhất; terminal tồn tại đến khi server restart (D1) |

F1 là mặc định nếu K16 fail — đủ an toàn với 60-minute window.

---

#### 3 gaps kỹ thuật — KHÔNG blocking

Sau review (24/10/2026), xác nhận 3 gaps sau là **implementation details**, không phải design blockers:

| Gap | Tại sao không blocking | Solution đơn giản |
|---|---|---|
| `seq` ordering | `onData` của xterm.js fire synchronously per event; gom 8ms → gần như không bao giờ có 2 POST concurrent. HTTP keep-alive đảm bảo thứ tự trên cùng connection | Monotonic counter; server reject `seq` thấp hơn đã nhận; implement inline trong Phase 2 |
| Handover người gõ khi tab đóng | `POST /api/terminals/:tid/typing` đã có → tab khác click "Gõ ở đây" để claim. Server clear `currentTyper` khi SSE close | State machine đơn giản: `currentTyper = null` on disconnect; implement trong `pty-page-terminals.ts` |
| Thứ tự ghi orphan pid | Window giữa spawn và ghi là vài ms; orphan detection là safety net, không phải correctness; `claude.exe` tự exit khi session timeout | Ghi pid TRƯỚC khi `onData`/`onExit` register; một dòng thay đổi trong `pty-page-terminals.ts` |

### 9.2 Rủi ro
| Rủi ro | Khả năng | Giảm |
|---|---|---|
| Gõ tiếng Việt lỗi trong trang | Trung bình | Phase 0 thử trước khi code tiếp; `CLAUDE_CODE_BS_AS_CTRL_BACKSPACE` nếu cần |
| XSS → gõ lệnh vào terminal | Thấp (Lit escape) nhưng hậu quả nặng | CSP Phase 1 |
| `node-pty` hỏng khi đổi Node / Windows | Thấp (N-API, bản build sẵn) | Test PTY trong `npm test`; "↗ Terminal" dự phòng |
| Claude Code đổi giao diện / phím | Trung bình | Không phụ thuộc: chỉ chuyển byte |
| Agent view (research preview) đổi hành vi `←` | Trung bình | Chỉ hiển thị; K13 |

### 9.3 Nợ kỹ thuật (biết trước)
| # | Nợ | Khi trả |
|---|---|---|
| D1 | Terminal không sống qua restart server. Trả đúng: tiến trình "pty-host" riêng (như VS Code) giữ PTY, server nói qua IPC | Nếu I1 làm phiền sau khi dùng |
| D2 | `node-pty` native trong `node_modules` (nằm trong OneDrive); `.node` bị khoá khi server chạy → `npm install` lỗi EBUSY | deployment-guide: tắt server trước khi cài |
| D3 | Cách chạy `claude` thứ hai | **Trả ngay** (§4.2) |
| D4 | Mở lại tab phụ thuộc serialize của xterm.js | K12 + test UI |
| D5 | Cần Claude giả có giao diện terminal cho test | `test/support/fake-claude-tui.mjs` (Phase 1) |
| D6 | Bundle +~300 KB | Tải động (splitting) |

---

## 10. Ma trận hành vi ↔ test
| Hành vi | Test | Trạng thái |
|---|---|---|
| Launch spec: exe / `.cmd`, `--dangerously-skip-permissions`, `--resume` / `--fork-session --session-id` / `--session-id`, env sạch (cả `CAD_*`), từ chối khi đang switch; `ClaudeCliRunner` và PTY dùng chung | `test/unit/claude-code/claude-launch-spec.test.ts`, `claude-code-boundary.test.ts` | chưa |
| `openAs` + `where`: focus khi đang trong trang; hỏi khi chạy ở ngoài; nền chỉ bản sao | `test/unit/domain/conversation-summary.test.ts` | chưa |
| `LaunchProject` `where:'page'`: mở, focus, giới hạn 8, ghi launches, khoá switch, không account | `test/unit/application/conversations.test.ts` | chưa |
| Sweeper: chỉ dừng khi không ai xem ≥ 60 phút **và** `idle`; `busy` / `waiting` giữ | `test/unit/application/page-terminals.test.ts` | chưa |
| PTY thật + Claude giả TUI: mở, gõ, resize, đóng, thoát, snapshot đúng sau mở lại, một người gõ | `test/unit/claude-code/pty-page-terminals.test.ts` | chưa |
| API: SSE `screen`/`out`/`exit`, input theo `seq`, read-only 409, 401, 404, giới hạn 409 | `test/characterization/terminals.test.js` | chưa |
| Switch đóng terminal trong trang, lý do `switch` | `test/characterization/terminals.test.js` | chưa |
| CSP + `frame-ancestors` + nosniff trên mọi trang; live reload không inline | `test/characterization/http-routing-and-projects.test.js` | chưa |
| Router SSE: guard + phiên như route JSON | `test/unit/http/router.test.ts` | chưa |
| Phím: Shift+Enter→`\n`, Ctrl+C, Ctrl+Shift+C/V, Alt+V qua, Ctrl+K không mở quick-launcher | `test/unit/web/terminal-keys.test.ts`, `test/ui/project-terminal.ui.js` | chưa |
| UI 4 khổ × sáng/tối: chưa mở, đang chạy, chỉ xem, mất kết nối, đã kết thúc (mỗi lý do), đang mở nơi khác, "● trong trang", dải dev | `test/ui/project-terminal.ui.js` | chưa |
| Claude thật: K2–K8, K11, K13, K16 | `test/real-claude/web-terminal.real.js` (opt-in) | chưa |
| Hiệu năng §11 | `test/perf/web-terminal.perf.js` (tay) | chưa |

## 11. Hiệu năng (đo ở Phase 3)
| Việc | Ngân sách |
|---|---|
| Phím → ký tự hiện lại (localhost, p95) | < 30 ms |
| Output 1 MB/s trong 10 s | Trang không có tác vụ > 100 ms; server không treo request khác (< 50 ms) |
| Mở lại tab (snapshot 5000 dòng) | < 200 ms |
| RAM server mỗi terminal (headless + đệm) | < 20 MB (chưa tính tiến trình Claude) |

---

## 12. Triển khai (mỗi phase: `npm run check` xanh → commit; cuối phase chủ dự án review)

> Cập nhật 24/10/2026: §9.1b bổ sung sau review. **Phase 0 chưa bắt đầu**: một bản thử làm trước khi được duyệt (gói, luật
> depcruise, harness) đã gỡ, vì sai plan (tải xterm từ CDN, gọi `claude` không qua `ClaudeCliRunner`, mặc định home thật);
> chờ chủ dự án duyệt plan rồi làm lại đúng §3, §9.

| Phase | Bước | Xong khi |
|---|---|---|
| **0 — Kiểm còn mở** (~1 ngày) | 0.1 cài 5 gói (§3), luật depcruise + guardrails · 0.2 `test/real-claude/web-terminal-harness.mjs`: trang thử chạy Claude thật trong trình duyệt (chỉ trên máy, sandbox port khác) · 0.3 trả lời K9–K16 · 0.4 chủ dự án gõ tiếng Việt (K4) — verify Vietnamese T1 trước, fallback T2/T3 nếu cần | Bảng K không còn "mở"; kết quả ghi vào plan |
| **1 — Server** (~2 ngày) | 1.1 `claude-launch-spec` + `claudeSessionArgs` (D3) — tách khỏi `claude-session-opener.ts`, xử lý cả string (PTY) và array (spawn) · 1.2 policy `open-here`/`openAs(where)` trong `conversation-policy.ts`, update test trước · 1.3 `PtyPageTerminals` + `TerminalScreen` + `fake-claude-tui.mjs` (D5) · 1.4 `LaunchProject where:'page'` + giới hạn 8 · 1.5 router SSE (guard + session check) + `terminal-routes` + DomainError mới · 1.6 sweeper (K16 xanh: dùng `idle`; K16 đỏ: fallback F1) + subscriber `AccountSwitched` · 1.7 CSP + `/__dev/live-reload.js` thành file (bắt buộc trước test:ui) | Unit + characterization xanh |
| **2 — Trang** (~2 ngày) | 2.1 build splitting + xterm.css link trong HTML trang project · 2.2 `terminal-keys.ts` (thuần, test; Vietnamese T1 verify ở đây) · 2.3 `terminal-connection.ts` (SSE + hàng đợi seq đơn giản) · 2.4 `<claude-terminal>` Lit + store · 2.5 pane nút theo `allowedActions`, danh sách "● trong trang", quick-launcher Ctrl+K fix · 2.6 CSS + mọi trạng thái | UI 4 khổ × sáng/tối, ảnh đã xem |
| **3 — Hoàn thiện** (~1 ngày) | 3.1 `web-terminal.real.js` · 3.2 đo §11 · 3.3 docs §13 · 3.4 tự review `feature-workflow.md` §3 | §0.4 |

## 13. Docs cập nhật cùng code
`docs/decisions.md` (#57, #58 đã ghi; thêm khi bảng K đổi thiết kế) · `AGENTS.md` luật 4 (PTY qua launch spec) · `docs/system-architecture.md`
(page terminals, SSE, luồng) · `docs/code-standards.md` (chạy `claude` chỉ qua launch spec) · `README.md` (dùng, phím, I1–I3, I5) ·
`docs/deployment-guide.md` (D2) · `docs/codebase-summary.md` · `docs/project-roadmap.md` · `.claude/rules/claude-code-acl.md`.

## 14. Lùi lại
Không bảng DB mới, không ghi file của Claude Code. Gỡ: bỏ `where:'page'`, xoá module terminal, gỡ 5 gói. CSP giữ lại (độc lập).
