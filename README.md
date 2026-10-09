# Claude Account Dashboard

Dashboard chạy local để quản lý nhiều account Claude Code theo mô hình **một account cho cả máy** (mọi session dùng `~/.claude`; account khác cất token trong kho `~/.claude-<id>`), switch account, xem hạn mức `/usage` và token usage. Trang quản lý được khoá bằng passkey của laptop (Windows Hello).

## Chạy

```powershell
cd claude-account-dashboard
npm install        # lần đầu
npm start          # http://localhost:4317   (đổi port: $env:PORT=5000; npm start)
npm test           # unit + characterization test (node:test; home tạm + `claude` giả, không bao giờ chạy claude thật)
npm run check      # typecheck + lint + format + luật phân tầng + test: chạy trước mỗi commit
npm run test:real-claude   # test với Claude Code THẬT: mở/đóng session; kịch bản tạo file abcd → đọc → ghi → đọc → xoá → mở google.com phải chạy KHÔNG hỏi quyền (permission_denials rỗng). Chỉ đụng tiến trình test tự mở; tốn vài cent (Haiku)
npm run dev        # chế độ phát triển: tự restart + tự tải lại trang (xem bên dưới)
```

Luôn mở bằng `http://localhost:4317`. WebAuthn không chạy với `127.0.0.1`, server tự redirect.

### Chế độ dev (`npm run dev`)

Dùng `node --watch` có sẵn trong Node (không cần nodemon):

| Sửa file trong | Điều gì xảy ra |
|---|---|
| `server.js`, `lib/` | Server tự restart → trang đang mở tự tải lại khi server lên lại |
| `dashboard/`, `public/` | Không cần restart (file đọc từ ổ đĩa mỗi lần) → trang tự tải lại |
| `handbook/*.md` | Nội dung sổ tay cập nhật tại chỗ (đang bấm Sửa thì không đụng vào) |

- Session sống qua các lần restart: lưu **hash** cookie vào `<data>/dev-sessions.json` (vẫn khoá sau 30 phút idle / 8 giờ). `npm start` vẫn giữ session trong RAM như cũ.
- Restart sẽ dừng các tiến trình `claude auth login` đang chạy dở (đăng nhập lại từ popup).
- Live reload chỉ có ở `npm run dev`: `npm start` không chèn script, không mở `/__dev/events`.

## Tính năng

### Trang chủ + khoá passkey

- `/` là trang chủ công khai. Click **Claude Management** → Windows Hello (PIN) → `/manage/`.
- Trang chủ có đồng hồ giờ:phút:giây (chữ số trượt khi đổi), lời chào + nền aurora đổi tông theo giờ trong ngày, lớp hạt sáng phản ứng với chuột, ô ứng dụng nghiêng 3D. Tự tắt chuyển động khi Windows bật "giảm chuyển động" và tạm dừng khi tab bị ẩn (`public/home-clock.js`, `public/home-effects.js`).
- **Lần đầu:** chưa có passkey → nhập **mã setup 6 số** in trong console khi `npm start` → Windows Hello tạo passkey. Sai 5 lần → mã đổi.
- Session: cookie HttpOnly + SameSite=Strict, lưu trong RAM. Tự khoá khi idle 30 phút, tối đa 8 giờ, hoặc khi restart server. Nút **Khoá** để khoá ngay.
- Mất passkey (vd cài lại Windows): xoá `<data>/passkeys.json`, restart → đăng ký lại bằng mã setup mới.

### Danh sách account

- **Hạn mức** từ `/usage` của Claude Code: hàng thu gọn hiện `Phiên X% · giờ reset` và `Tuần Y% · giờ reset`; chi tiết có thanh tiến độ, giờ reset + thời gian còn lại, nguyên văn `/usage`. ≥80% màu cảnh báo ⚠, ≥95% màu đỏ ⛔.

- Chỉ hiện account **đã kết nối Claude** (đang hoặc từng kết nối). Không có tên tự đặt.
- Tiêu đề: `Claude · PLAN · Tên` (vd `Claude PRO · Pham Nguyen`, Max hiện `MAX 5x`/`MAX 20x`).
- **Một account cho cả máy** (xem mục *Switch account* bên dưới): đúng một account mang nhãn **● ĐANG DÙNG**, nằm đầu danh sách, hàng được tô xanh; dòng trên danh sách ghi `Đang dùng: <email>`.
  - **Đang dùng**: Mở Claude · Tiếp tục session (resume conversation có trả lời gần nhất) · Đăng xuất. Luôn mở với `--dangerously-skip-permissions`. Không xoá được.
  - **Sẵn sàng** (account khác, đã đăng nhập): **⇄ Dùng account này** (cả trên hàng thu gọn) · Đăng xuất · Xoá. Bấm switch: popup liệt kê **mọi tiến trình Claude Code** sẽ bị đóng → **Đóng hết & chuyển** → đóng → đổi token. Có session mới mở trong lúc xem thì server từ chối (409) và hiện danh sách mới. Không cần Windows Hello.
- **Mất kết nối** (token hết hạn / đã đăng xuất): hiện bằng snapshot hồ sơ lần cuối → Kết nối lại · Xoá.
- **Kết nối lại** phải đăng nhập đúng account cũ (cùng `accountUuid`). Chọn nhầm account khác thì kho token được khôi phục nguyên trạng và báo lỗi. Kho đã lỡ chứa account khác hiện nhãn **Sai account** (không switch được).
- **+ Kết nối account** → popup → Đăng nhập Claude → kiểm tra Tên/Email/Gói → **Lưu**. Lưu chỉ mở khi đã kết nối. Account trùng (cùng `accountUuid`) bị chặn.
- **⚡ Bắt đầu phiên** (trước đây tên *Activate*; ngay trên hàng thu gọn, chỉ account **không** dùng và đang kết nối): gửi `Hi` bằng `claude -p` để **bắt đầu phiên usage của account ngay bây giờ**, giúp dùng luân phiên nhiều account. Rẻ và không để lại dấu vết: Haiku, không tool/MCP/skill/setting user, `--no-session-persistence` (không tạo transcript nên `claude --resume`/`claude-switch` không thấy), chạy trong thư mục temp. Ghi lại giờ activate lần cuối vào `<data>/session-activations.json` (hiện trong chi tiết account). **Không** suy ra giờ reset.
- **Xoá** → popup hiện lại thông tin → tuỳ chọn xoá luôn thư mục config → **bắt buộc Windows Hello**. Challenge gắn với `delete:<accountId>`, dùng một lần. Không xoá được account đang dùng.

### Switch account: một account cho cả máy (`claude-switch`)

Tại một thời điểm **chỉ một account đang dùng**, áp dụng cho mọi terminal (PowerShell, cmd, Git Bash), VS Code, mọi session mới, tới lần switch sau. Không còn mỗi cửa sổ một account.

- **Cơ chế:** mọi session dùng chung **một** config `~/.claude` + `~/.claude.json` (không đặt `CLAUDE_CONFIG_DIR`). Switch chỉ **chuyển token**: token của account đang dùng → kho `~/.claude-<id>` của nó; token của account đích → `~/.claude`. Kèm hồ sơ (`oauthAccount`) và vài cache theo account trong `~/.claude.json`. Mỗi token chỉ nằm **một chỗ** (Claude xoay vòng refresh token, 2 bản copy sẽ làm 1 bản mất hiệu lực).
- Lịch sử, memory, trust thư mục, MCP, settings, skills **dùng chung**, nên switch xong `claude --continue` vẫn thấy đủ conversation. Không copy conversation qua lại nữa.
- **Account đang dùng không lưu ở đâu cả**: là account có `accountUuid` đang đăng nhập trong `~/.claude`. Dashboard và CLI luôn khớp nhau.
- Switch **đóng mọi tiến trình Claude Code**, không ngoại lệ (quyết định của chủ máy): session tương tác, chạy nền, VS Code, `claude -p`, cầu nối Claude in Chrome (Chrome tự mở lại khi cần), và cả session mà dashboard/CLI đang chạy bên trong (session đó được đóng riêng, không kèm cây con, để tiến trình đang switch sống tiếp). Không đụng app Claude Desktop. Transcript ghi liên tục nên `claude --continue` mở lại được.
  - Danh sách lấy từ tiến trình hệ điều hành, mô tả thêm bằng `claude agents --json` (lệnh chính thức của Claude Code: tên session, thư mục, trạng thái).
  - **Khoá chung** `<data>/account-switch.lock` cho dashboard và CLI: trong lúc switch không chạy `claude -p` (hạn mức, Bắt đầu phiên), đăng nhập hay đăng xuất.
  - **Tất cả hoặc không**: mọi file bị đụng được chụp lại trước; ghi lỗi giữa chừng hoặc kiểm tra sau khi ghi không khớp → khôi phục nguyên trạng từng byte.
- **Lần switch đầu** tự gộp dữ liệu cũ của các thư mục account kiểu cũ (`~/.claude-acc-N` có `projects/`, `history.jsonl`…) vào `~/.claude`, mỗi thư mục một lần (đánh dấu bằng `.merged-into-live.json`). Không xoá, không ghi đè: file khác nhau thì giữ cả hai (`*.from-<id>`).
- Nếu `~/.claude` đang đăng nhập một account **không có** trong dashboard (vd tự `/login` trong Claude), switch từ chối để không mất token đó.

```powershell
# Thêm vào $PROFILE (notepad $PROFILE)
. "<đường dẫn>\claude-account-dashboard\scripts\claude-switch.ps1"

claude-switch                          # danh sách, * = đang dùng
claude-switch pnknguyen                # switch cả máy + resume conversation có trả lời gần nhất của thư mục này
claude-switch pnknguyen -New           # switch + conversation mới
claude-switch pnknguyen -Session <id>  # switch + resume đúng conversation đó
claude-switch pnknguyen -Yes           # không hỏi [y/N] trước khi đóng các tiến trình Claude Code
```

Luôn mở Claude với `--dangerously-skip-permissions`. Phần lõi là `scripts/claude-switch.mjs` (Node, không phụ thuộc shell): từ cmd/Git Bash dùng `node <...>\scripts\claude-switch.mjs switch <email>` rồi gõ `claude`.

### Memory dùng chung theo dự án

Mặc định auto memory của Claude Code nằm trong thư mục config của **từng account** (`<configDir>/projects/<dự án>/memory`), nên đổi account là mất memory. Bật tính năng này cho một dự án thì mọi account dùng chung `<dự án>/.claude/memory`.

- Cơ chế: ghi setting chính thức `autoMemoryDirectory` vào `<dự án>/.claude/settings.local.json` (giữ nguyên các setting khác). Claude Code tự đọc file này, nên áp dụng cho **cmd, PowerShell, Git Bash, VS Code…** và mọi account.
- Bật **từng dự án** qua dashboard: **+ Bật cho dự án** → chọn thư mục (gợi ý từ các dự án Claude Code từng mở) → **Kiểm tra** (xem trước) → **Windows Hello**.
- Khi bật: gộp memory riêng cũ của các account vào thư mục chung. File trùng tên mà khác nội dung được giữ cả hai (`*.from-<account>.md`). Memory riêng cũ vẫn giữ làm bản dự phòng.
- Git repo: thêm `.claude/memory/` và `.claude/settings.local.json` vào `.git/info/exclude`, nên không commit nhầm thông tin cá nhân.
- **Tắt**: chỉ xoá `autoMemoryDirectory`. File memory vẫn còn trong dự án.
- ⚠️ Mỗi account phải **trust** thư mục dự án một lần (Claude Code hỏi khi mở lần đầu) thì setting mới có hiệu lực. Dashboard hiện trạng thái trust của từng account.

### Sổ tay Claude Code

- Trang `/manage/handbook.html` (nút **Sổ tay Claude** trên dashboard, hoặc ô **Sổ tay Claude Code** ở trang chủ). Giải thích Claude Code vận hành thế nào: cấu hình user (`~/.claude`), theo dự án (`.claude/`), thứ tự ưu tiên/gộp, nhiều account & switch. Kèm trang **Tips của tôi** để ghi chú.
- Mỗi trang là một file Markdown trong `handbook/` (commit vào git). Sửa ngay trên trang (**Sửa** → `Ctrl+S`), hoặc sửa file bằng editor. **+ Trang mới** tạo `handbook/NN-<tieu-de>.md`.
- Lưu có kiểm tra phiên bản: nếu file đã bị sửa ở nơi khác sau khi mở, server từ chối thay vì ghi đè.
- Markdown được render bằng renderer riêng, an toàn (escape mọi thứ, không cho HTML thô / link `javascript:`). Cú pháp hỗ trợ: xem trang Tips.
- **Sơ đồ tương tác** (trang *Bức tranh tổng quan*): cấu hình Claude **thật** trên máy theo thứ tự Account → Global `~/.claude` → Dự án. Vẽ bằng HTML/CSS + SVG (chữ thật, sắc nét, tự xuống dòng theo bề rộng thay vì thu nhỏ). Mỗi ô có nhãn **cơ chế**; nút *Màu theo: Phạm vi / Cơ chế*.
  - Click một ô: panel hiện dữ liệu thật + thẻ **Cơ chế hoạt động** (vào context lúc nào, ai kích hoạt, bắt buộc hay hướng dẫn, trùng tên xử lý ra sao, lệnh kiểm tra, link docs).
  - Click một dự án: cấu hình **thực sự có hiệu lực** khi chạy `claude` ở đó (CLAUDE.md nạp theo thứ tự, skill nào thắng khi trùng tên, settings, trust/MCP theo account, memory).
  - Chỉ đọc tên, mô tả, số lượng, tên key settings. Không đọc giá trị settings (env, lệnh hook…) hay token.
  - Nhúng vào trang bất kỳ bằng khối Markdown ` ```widget:claude-setup-map``` `.
- **Bảng vòng đời** (trang *Cơ chế từng thành phần*, ` ```widget:claude-mechanisms``` `): mỗi thành phần làm gì ở từng thời điểm của session (mở session → prompt → dùng tool → sau tool → compact), lọc theo nhóm cơ chế, click một hàng để xem thẻ cơ chế + ví dụ thật trên máy.
- Kiến thức về cơ chế nằm ở **một chỗ**: `dashboard/claude-component-mechanisms.js` (đối chiếu docs chính thức, có ngày kiểm tra). Sửa ở đó là cả hai widget cập nhật.

## Độ chính xác dữ liệu

Nguyên tắc: chỉ hiển thị số liệu **lấy trực tiếp** từ Claude Code hoặc **cộng thẳng** từ số đó. Không suy đoán.

| Thông tin | Nguồn | Độ tin cậy |
|---|---|---|
| Tên, email, tổ chức | `.claude.json` → `oauthAccount` (Claude Code lấy từ Anthropic) | Cao. Có thể cũ đến lần Claude Code làm mới hồ sơ tiếp theo |
| Gói (PRO/MAX…) | `.credentials.json` → `subscriptionType`, `rateLimitTier` | Cao |
| "Đang kết nối" | Có token trong `.credentials.json` | Chỉ kiểm tra trên máy, không hỏi Anthropic token còn hiệu lực |
| Token usage | Tổng `usage` mà API trả về, trong log `~/.claude/projects/**/*.jsonl` | Số đúng. **Toàn máy, mọi account** (log dùng chung, Claude Code không ghi account nào gửi), nên chỉ hiện ở account đang dùng. Không gồm claude.ai / máy khác. Log bị Claude Code xoá sau ~30 ngày |
| Số lớn ở ô usage | Input + Output + Cache write (không tính Cache read) | Tổng dùng để hiển thị, **không phải** chỉ số hạn mức của Anthropic |
| Hạn mức phiên / tuần (% + giờ reset) | Lệnh `/usage` của Claude Code (`claude -p "/usage"`, 0 token) | Cao: số của Anthropic, gồm claude.ai + máy khác. Dashboard chỉ đổi định dạng (giờ địa phương, "còn X giờ"). Cache ~90s; **Làm mới** đọc lại ngay |

Hạn mức **chỉ** lấy từ `/usage`, không bao giờ suy ra từ log (log không thấy usage trên claude.ai hay máy khác). `/usage` trả về chữ, được tách thành số trong `lib/usage/claude-usage-limits-parser.js`; nếu Claude Code đổi định dạng, dashboard hiện nguyên văn thay vì số sai.

## Kiến trúc

```
server.js                         Đọc dòng lệnh, gọi composition root, listen
src/                              Kiến trúc đích (plan 02 §3): TypeScript chạy thẳng bằng Node 24
  composition-root.ts             Nơi DUY NHẤT tạo và nối các object (DI thủ công); test dùng lại với bản giả
  domain/                         Thuần, không I/O
    shared/error-codes.ts         Mọi mã lỗi + kiểu tham số của từng mã
    shared/domain-error.ts        DomainError(code, params, { cause, details })
    shared/text.ts                stripDiacritics
    handbook/handbook-page.ts     Luật trang sổ tay: id, tiêu đề, slug, đánh số, nội dung
  i18n/
    error-messages-vi.ts          Câu tiếng Việt cho từng mã lỗi (thiếu mã = lỗi biên dịch)
    format-error.ts               Lỗi → câu (UI) / ASCII (CLI); lỗi lạ → câu chung
  infrastructure/                 Tầng duy nhất được đụng fs / child_process / os
    auth/                         SessionStore (cookie, hash), PasskeyCredentialStore, PasskeyService (WebAuthn tiêm vào)
    persistence/
      json-file.ts                Đọc JSON (dễ dãi / chặt), ghi atomic, mtime
      app-data-file.ts            File của dashboard hỏng → APP_DATA_FILE_INVALID (không bao giờ coi là rỗng)
      legacy-app-data-migration.ts Chuyển 1 lần <app>/data + accounts.json sang thư mục app-data
      handbook-page-store.ts      Trang sổ tay = file Markdown, lưu có kiểm tra phiên bản
    system/app-paths.ts           Vị trí code và dữ liệu (dữ liệu ngoài thư mục code, theo OS)
    web/                          DiskStaticFiles (file tĩnh), watcher file giao diện (dev)
  interfaces/http/
    create-request-handler.ts     guard → router API → trang
    router.ts                     Bảng route: mỗi endpoint 1 dòng, khai báo public/session
    controllers/                  accounts, projects, handbook, auth: chỉ ánh xạ HTTP → thao tác
    request-body.ts, request-fields.ts  Đọc body có giới hạn (N8), đọc field có kiểu
    http-error-mapper.ts          Mã lỗi → HTTP status (thiếu mã = lỗi biên dịch); lỗi lạ → 500
    http-response.ts, request-guard.ts, dev-live-reload.ts
lib/                              Code cũ đang được chuyển dần sang src/ (Phase 3–4)
  app-paths.js                    Tạm: đường dẫn dữ liệu cho các module lib/ (lấy từ src/infrastructure/system/app-paths.ts)
  system/
    machine-lock.js               Khoá liên tiến trình bằng file tạo độc quyền; khoá của tiến trình đã chết bị thu hồi
    kill-process-tree.js          Dừng tiến trình spawn qua shell (cả cây trên Windows)
    process-tree.js, open-console-window.js
    home-dir.js                   Thư mục home của app (`CAD_HOME` cho test/bản copy)
  accounts/                       Quản lý account Claude Code
    account-listing.js            Danh sách account hiển thị (đang dùng đầu tiên) + lưu nháp
    account-removal.js            Xoá account (đăng xuất, gộp dữ liệu cũ, xoá kho)
    account-registry.js           accounts.json: id, kho token (configDir), snapshot hồ sơ, nháp; account đang dùng = uuid đăng nhập trong ~/.claude
    claude-live-config.js         Đường dẫn ~/.claude + ~/.claude.json (config duy nhất), đọc account đang đăng nhập
    active-account-switcher.js    Chuyển token: đang dùng → kho, đích → ~/.claude (mỗi token chỉ 1 chỗ)
    account-switch-service.js     Switch đầy đủ cho dashboard + CLI: khoá → xem trước/đóng mọi tiến trình Claude Code → gộp dữ liệu cũ → chuyển token
    account-switch-lock.js        Khoá chung dashboard + CLI; chặn claude -p / login / logout trong lúc switch
    claude-session-inventory.js   Danh sách tiến trình Claude Code sẽ bị đóng (OS + `claude agents --json`)
    claude-session-control.js     list/terminate cho switch, tiêm được; fixture `CAD_PROCESS_FIXTURE` chỉ khi `CAD_HOME` là sandbox
    claude-agents-reader.js       Đọc `claude agents --json` (lệnh chính thức liệt kê session)
    claude-process-termination-plan.js  Kế hoạch đóng (thuần): session tổ tiên đóng riêng, không bao giờ đóng chính mình
    vault-identity-guard.js       Kết nối lại phải đúng account cũ, sai thì khôi phục kho
    file-snapshot.js              Chụp/khôi phục file từng byte (rollback)
    claude-config-data-merge.js   Gộp 1 lần thư mục account kiểu cũ vào ~/.claude (không mất gì)
    claude-code-process-control.js Nhận diện tiến trình Claude Code (trừ app Desktop), liệt kê tiến trình OS, thực thi kế hoạch đóng
    latest-conversation-picker.js Conversation để resume: mới nhất CÓ câu trả lời (bỏ qua session chỉ /status…)
    account-status-reader.js      Trạng thái + hồ sơ Claude (không bao giờ trả token)
    account-config-dir-setup.js   Tạo kho token ~/.claude-acc-N cho account mới
    account-config-dir-cleanup.js Huỷ nháp, xoá thư mục an toàn (chỉ ~/.claude-*)
    claude-cli-env.js             Env chạy `claude` theo account (đang dùng: bỏ CLAUDE_CONFIG_DIR; khác: kho), bỏ biến CLAUDECODE kế thừa
    claude-login-session-manager.js  `claude auth login/logout` chạy nền
    claude-terminal-launcher.js   Mở cửa sổ PowerShell (qua `cmd /c start`) chạy `claude --dangerously-skip-permissions` (account đang dùng)
    claude-onboarding-state.js    Đánh dấu onboarding xong sau `claude auth login` (tránh bị hỏi login lại)
    claude-print-runner.js        Chạy ẩn `claude -p … --output-format json` (dùng cho Activate và /usage)
    claude-session-activator.js   Nút Activate: `claude -p Hi` tối giản + ghi giờ activate lần cuối
  memory/                         Memory dùng chung theo dự án
    project-memory-service.js     Trạng thái, bật/tắt, liệt kê dự án, trust từng account
    project-memory-merge.js       Gộp memory các account (không mất dữ liệu, idempotent)
    claude-project-paths.js       Project root (git/thư mục), slug thư mục như Claude Code
  setup-map/                      Dữ liệu cho sơ đồ tương tác (GET /api/handbook/setup-map)
    claude-setup-map-service.js   Ghép account + global + dự án
    claude-user-scope-reader.js   ~/.claude và từng account (junction/copy, MCP cá nhân)
    claude-project-scope-reader.js Thư mục từng chạy claude: CLAUDE.md, .claude/, .mcp.json, trust, memory
    claude-scope-dir-inspector.js Đọc 1 thư mục .claude: skills/agents/rules/settings (chỉ tên/số lượng)
  usage/
    claude-usage-limits-reader.js `claude -p "/usage"` theo account, cache ~90s, gộp request trùng
    claude-usage-limits-parser.js Chữ /usage → { percent, resetsAt } (thuần, có test)
    session-log-usage-scanner.js  Đọc .jsonl, lọc trùng, cache theo mtime
    usage-summary-aggregator.js   Hôm nay / 7d / 30d / theo ngày / theo model
public/                           Trang chủ (không cần đăng nhập): home.*, theme.css
dashboard/                        Trang quản lý (chỉ phục vụ khi có session)
  app.js                          Controller: load danh sách, nối các component
  account-list-renderer.js        Danh sách thu gọn + chi tiết
  usage-limits-renderer.js        Hạn mức: số trên hàng thu gọn + thanh tiến độ trong chi tiết
  usage-panel-renderer.js         Phần usage
  login-panel-controller.js       Trạng thái đăng nhập web (poll, gửi code)
  connect-account-dialog.js       Popup kết nối account (nháp → Lưu/Huỷ)
  delete-account-dialog.js        Popup xoá + Windows Hello
  switch-account-dialog.js        Popup switch: danh sách tiến trình Claude Code sẽ bị đóng → xác nhận
  project-memory-section.js       Danh sách dự án dùng chung memory
  project-memory-dialog.js        Popup bật/tắt (xem trước → Windows Hello)
  passkey-step-up.js              Xin xác thực Windows Hello cho 1 thao tác
  html-escape.js                  esc() dùng chung
  dashboard-api-client.js         api() + toast dùng chung cho các trang
  handbook.html, handbook-app.js  Trang sổ tay: danh sách trang, mục lục, sửa + xem trước
  markdown-renderer.js            Markdown → HTML an toàn (không phụ thuộc thư viện); ```widget:<tên>``` → chỗ gắn component
  setup-map-widget.js             Sơ đồ tương tác: chọn ô, làm mờ phần không liên quan, panel, toàn màn hình
  setup-map-view-model.js         Dữ liệu → các tầng/ô, mỗi ô gắn với một thành phần Claude Code
  setup-map-renderer.js           Ô → HTML (chữ thật) + chú thích theo phạm vi / cơ chế
  setup-map-wires.js              Dây nối SVG giữa các tầng, đo từ vị trí ô thật
  setup-map-node-details.js       Panel: dữ liệu thật trên máy cho từng ô
  setup-map-knowledge.js          Ghi chú phạm vi (nằm ở đâu, ai dùng chung)
  claude-component-mechanisms.js  Cơ chế từng thành phần + các thời điểm trong session (nguồn duy nhất)
  component-mechanism-card.js     Thẻ "Cơ chế hoạt động" dùng chung
  mechanisms-widget.js            Bảng vòng đời session (lọc theo cơ chế, mở hàng xem chi tiết)
  mechanism-examples.js           "Trên máy bạn" cho từng thành phần
handbook/                         Nội dung sổ tay (*.md, commit vào git)
scripts/claude-switch.mjs         Lõi CLI (Node): list | emails | switch <email> | pick <dir>
scripts/claude-switch.ps1         Lệnh PowerShell claude-switch <email>: switch cả máy + mở Claude (skip permissions)
test/                             node:test: logic thuần, filesystem trên home tạm, tiến trình OS thật (không Claude)
test/unit/                        Unit test cho src/ (TypeScript), xếp theo khu vực
test/characterization/           Ghi lại hành vi hiện tại của mọi API + CLI (lưới an toàn cho refactor)
test/support/                     Sandbox (home/data tạm, chặn home thật), `claude` giả đặt đầu PATH, server test
test/real-claude/                 Test với Claude Code thật (`npm run test:real-claude`)
```

Luồng request: `request-guard` → `/api/*` qua `Router` (`/api/auth/*` public, còn lại cần session; lỗi → `http-error-mapper`) | `/manage/*` (cần session) | `public/`.

Phân tầng (kiểm tra tự động bằng `npm run depcruise`): `domain` không import gì ngoài domain; `application` chỉ dùng domain + ports; chỉ `infrastructure` (và composition root) được đụng `fs`/`child_process`/`os`; `interfaces` không import thẳng `infrastructure`.

## Quy ước code

- **ESM**, Node 24 (chạy thẳng `.ts` bằng type stripping, chỉ cú pháp "erasable"). Phụ thuộc runtime duy nhất: `@simplewebauthn` (server + browser bundle). Dev: TypeScript 6 (`tsc --noEmit`), ESLint, Prettier (code TS mới), dependency-cruiser (luật phân tầng trong `.dependency-cruiser.cjs`).
- **Tên file** kebab-case, mô tả đầy đủ (`claude-login-session-manager.js`). Mỗi file một trách nhiệm, mục tiêu < 200 dòng.
- **Header comment** đầu mỗi file: file làm gì, ràng buộc quan trọng.
- **Ngôn ngữ:** code/comment tiếng Anh. Text hiển thị cho người dùng (UI, message lỗi trả về) tiếng Việt có dấu. Riêng hint trong terminal PowerShell để ASCII.
- **Style:** 2 space, single quote, có semicolon, `const` mặc định, early return.
- **Bảo mật:**
  - Không trả token ra API.
  - Mọi text đưa vào HTML phải qua `esc()`.
  - Lệnh shell chỉ dùng tham số cố định hoặc đã kiểm tra bằng regex.
  - Thao tác nguy hiểm phải qua step-up passkey (`authenticationOptions('<action>:<id>')` + `verifyAuthentication`). Ngoại lệ có chủ ý: **switch account** (việc thường ngày, chủ máy quyết định không cần Windows Hello).
- **Lỗi:** lỗi dành cho người dùng là `DomainError('<MÃ>', params)` (khai báo mã ở `src/domain/shared/error-codes.ts`, câu ở `src/i18n/error-messages-vi.ts`, status ở `http-error-mapper.ts`). Không `throw new Error('<câu tiếng Việt>')`. Lỗi khác bị coi là bug: client nhận câu chung, chi tiết chỉ ghi log server. API trả `{ error, code }`; 401 chỉ dành cho "chưa đăng nhập" (trang coi 401 là bị khoá), step-up sai là 403.
- **Dữ liệu:** chỉ hiển thị số có nguồn gốc rõ ràng (xem mục "Độ chính xác dữ liệu").

## Mở rộng

- **API mới:** thêm một dòng `router.get/post(...)` trong controller của khu vực (`src/interfaces/http/controllers/`). Controller chỉ đọc input có kiểu (`request-fields.ts`) rồi gọi thao tác; luật nghiệp vụ nằm ngoài controller. Lỗi mới: thêm mã ở `error-codes.ts` (TypeScript sẽ buộc thêm câu + status).
- **Thao tác nguy hiểm mới** (vd đăng xuất có passkey):
  1. Thêm tên action vào `STEP_UP_ACTIONS` (`src/interfaces/http/controllers/auth-routes.ts`).
  2. Ở route, gọi `deps.verifyStepUp(assertion, '<action>:<id>')`.
  3. Ở frontend, xin options qua `/api/auth/step-up/options` (tham khảo `delete-account-dialog.js`).
- **Ô ứng dụng mới ở trang chủ:** thêm `.app-tile` trong `public/home.html`. Nếu cần khoá, dùng lại flow trong `public/home.js`.
- **Chỉ số usage mới:** thêm vào `usage-summary-aggregator.js` kèm test trong `test/`, rồi render ở `usage-panel-renderer.js`.
- **Trang sổ tay mới:** thêm file `handbook/NN-ten.md` (tiêu đề = dòng `# ` đầu tiên), hoặc bấm **+ Trang mới**. Cú pháp Markdown mới: thêm vào `dashboard/markdown-renderer.js` kèm test trong `test/handbook.test.js` (luật trang: `src/domain/handbook/handbook-page.ts`).
- Chạy `npm run check` trước khi commit.

## Dữ liệu trên máy

Trạng thái của dashboard nằm **ngoài thư mục code** (không đồng bộ lên OneDrive cùng code), gọi tắt là `<data>`: Windows `%LOCALAPPDATA%\claude-account-dashboard`, macOS `~/Library/Application Support/claude-account-dashboard`, Linux `$XDG_STATE_HOME/claude-account-dashboard`. Server in đường dẫn này lúc khởi động. Bản cũ để ở `<app>/data/` + `<app>/accounts.json`: lần chạy đầu (server hoặc `claude-switch`) tự chuyển sang, kiểm tra từng byte rồi mới xoá bản cũ; file trùng tên mà khác nội dung thì giữ cả hai và in cảnh báo.

- `<data>/accounts.json`: danh sách account (`id`, `configDir`, snapshot hồ sơ). Do dashboard tự quản lý; đọc lại khi file đổi (mtime), không cần restart.
- `<data>/account-switch.lock`: chỉ tồn tại trong lúc switch (pid + mục đích). Tiến trình giữ khoá đã chết thì khoá tự bị thu hồi.
- `CAD_DATA_DIR` / `CAD_ACCOUNTS_FILE`: đổi chỗ lưu `<data>` / `accounts.json` (test, bản copy `PORT=4399`); khi đặt thì không migrate gì.
- `CAD_HOME`: home tạm thay cho `~` (test): `~/.claude`, `~/.claude.json`, các kho `~/.claude-<id>` đều nằm trong đó, và `claude` do app mở cũng dùng home này.
- `<data>/passkeys.json`: public key passkey. File hỏng → dashboard báo lỗi, không bao giờ coi là "chưa có passkey".
- `<data>/shared-memory-projects.json`: các dự án đã bật memory dùng chung qua dashboard.
- `<data>/session-activations.json`: giờ bấm Activate thành công lần cuối của từng account.
- `~/.claude` + `~/.claude.json`: config **duy nhất** mọi session dùng, chứa token của account đang dùng.
- Kho token `~/.claude-<id>` (account cũ `a` không có `configDir` → `~/.claude-a`): `.credentials.json` + `.claude.json` (hồ sơ, `hasCompletedOnboarding`) khi account **không** dùng. Dashboard chạy `/usage` và Activate bằng kho này. Thư mục account kiểu cũ (có `projects/`, junction…) được gộp vào `~/.claude` ở lần switch đầu, sau đó chỉ còn là kho.
- `~/.claude/backups/.claude.json.before-switch`: bản `~/.claude.json` ngay trước lần switch gần nhất.
