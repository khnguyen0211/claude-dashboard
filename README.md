# Claude Account Dashboard

Dashboard chạy local để quản lý nhiều account Claude Code (mỗi account một thư mục config qua `CLAUDE_CONFIG_DIR`) và xem token usage của từng account. Trang quản lý được khoá bằng passkey của laptop (Windows Hello).

## Chạy

```powershell
cd claude-account-dashboard
npm install        # lần đầu
npm start          # http://localhost:4317   (đổi port: $env:PORT=5000; npm start)
npm test           # unit test (node:test, không cần cài thêm)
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

- Session sống qua các lần restart: lưu **hash** cookie vào `data/dev-sessions.json` (vẫn khoá sau 30 phút idle / 8 giờ). `npm start` vẫn giữ session trong RAM như cũ.
- Restart sẽ dừng các tiến trình `claude auth login` đang chạy dở (đăng nhập lại từ popup).
- Live reload chỉ có ở `npm run dev`: `npm start` không chèn script, không mở `/__dev/events`.

## Tính năng

### Trang chủ + khoá passkey

- `/` là trang chủ công khai. Click **Claude Management** → Windows Hello (PIN) → `/manage/`.
- Trang chủ có đồng hồ giờ:phút:giây (chữ số trượt khi đổi), lời chào + nền aurora đổi tông theo giờ trong ngày, lớp hạt sáng phản ứng với chuột, ô ứng dụng nghiêng 3D. Tự tắt chuyển động khi Windows bật "giảm chuyển động" và tạm dừng khi tab bị ẩn (`public/home-clock.js`, `public/home-effects.js`).
- **Lần đầu:** chưa có passkey → nhập **mã setup 6 số** in trong console khi `npm start` → Windows Hello tạo passkey. Sai 5 lần → mã đổi.
- Session: cookie HttpOnly + SameSite=Strict, lưu trong RAM. Tự khoá khi idle 30 phút, tối đa 8 giờ, hoặc khi restart server. Nút **Khoá** để khoá ngay.
- Mất passkey (vd cài lại Windows): xoá `data/passkeys.json`, restart → đăng ký lại bằng mã setup mới.

### Danh sách account

- Chỉ hiện account **đã kết nối Claude** (đang hoặc từng kết nối). Không có tên tự đặt.
- Tiêu đề: `Claude · PLAN · Tên` (vd `Claude PRO · Pham Nguyen`, Max hiện `MAX 5x`/`MAX 20x`).
- **Đang kết nối**: Mở Claude · Tiếp tục session · Đăng xuất · Xoá.
- **Mất kết nối** (token hết hạn / đã đăng xuất): hiện bằng snapshot hồ sơ lần cuối → Kết nối lại · Xoá.
- **+ Kết nối account** → popup → Đăng nhập Claude → kiểm tra Tên/Email/Gói → **Lưu**. Lưu chỉ mở khi đã kết nối. Account trùng (cùng `accountUuid`) bị chặn.
- **Xoá** → popup hiện lại thông tin → tuỳ chọn xoá luôn thư mục config → **bắt buộc Windows Hello**. Challenge gắn với `delete:<accountId>`, dùng một lần. Không xoá được account mặc định.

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
| Token usage | Tổng `usage` mà API trả về, trong log `projects/**/*.jsonl` | Số đúng. **Chỉ Claude Code trên máy này**, không gồm claude.ai / máy khác. Log bị Claude Code xoá sau ~30 ngày |
| Số lớn ở ô usage | Input + Output + Cache write (không tính Cache read) | Tổng dùng để hiển thị, **không phải** chỉ số hạn mức của Anthropic |

**Không hiển thị** hạn mức 5 giờ / tuần: log cục bộ không thấy được usage trên claude.ai hay máy khác, nên mọi cửa sổ/giờ reset suy ra từ log đều có thể sai. Nguồn chính xác duy nhất là `/usage`, hoặc `rate_limits` mà Claude Code gửi cho [statusline](https://code.claude.com/docs/en/statusline) (cần cấu hình statusline, chưa tích hợp).

## Kiến trúc

```
server.js                         HTTP server: guard → routing → static files
lib/
  app-paths.js                    Đường dẫn của app (data/, accounts.json, public/, dashboard/)
  http/
    http-helpers.js               sendJson · readBody · serveFile · redirect
    request-guard.js              Chặn Host/Origin lạ, POST phải là JSON
  dev/
    dev-live-reload.js            npm run dev: SSE /__dev/events, theo dõi file giao diện, chèn script tải lại
  auth/                           Khoá passkey (WebAuthn)
    auth-routes.js                /api/auth/*  (status, register, login, step-up, logout)
    passkey-auth-service.js       Tạo/verify challenge (gắn purpose, dùng 1 lần) + mã setup
    passkey-credential-store.js   data/passkeys.json (chỉ public key)
    auth-session-store.js         Session cookie trong RAM
  accounts/                       Quản lý account Claude Code
    account-routes.js             /api/accounts/*  (cần session)
    account-registry.js           accounts.json: id, configDir, snapshot hồ sơ, nháp
    account-status-reader.js      Trạng thái + hồ sơ Claude (không bao giờ trả token)
    account-config-dir-setup.js   Tạo ~/.claude-acc-N + junction skills/hooks/...
    account-config-dir-cleanup.js Huỷ nháp, xoá thư mục an toàn (chỉ ~/.claude-*)
    claude-cli-env.js             Env chạy `claude` theo account (CLAUDE_CONFIG_DIR)
    claude-login-session-manager.js  `claude auth login/logout` chạy nền
    claude-terminal-launcher.js   Mở PowerShell chạy `claude` cho account
    claude-onboarding-state.js    Đánh dấu onboarding xong sau `claude auth login` (tránh bị hỏi login lại)
  memory/                         Memory dùng chung theo dự án
    project-memory-routes.js      /api/projects/*  (cần session; bật/tắt cần passkey)
    project-memory-service.js     Trạng thái, bật/tắt, liệt kê dự án, trust từng account
    project-memory-merge.js       Gộp memory các account (không mất dữ liệu, idempotent)
    claude-project-paths.js       Project root (git/thư mục), slug thư mục như Claude Code
  handbook/                       Sổ tay Claude Code (file Markdown trong handbook/)
    handbook-routes.js            /api/handbook/*  (cần session)
    handbook-store.js             Liệt kê/đọc/tạo/lưu trang, chống ghi đè khi file bị sửa nơi khác
  setup-map/                      Dữ liệu cho sơ đồ tương tác (GET /api/handbook/setup-map)
    claude-setup-map-service.js   Ghép account + global + dự án
    claude-user-scope-reader.js   ~/.claude và từng account (junction/copy, MCP cá nhân)
    claude-project-scope-reader.js Thư mục từng chạy claude: CLAUDE.md, .claude/, .mcp.json, trust, memory
    claude-scope-dir-inspector.js Đọc 1 thư mục .claude: skills/agents/rules/settings (chỉ tên/số lượng)
  usage/
    session-log-usage-scanner.js  Đọc .jsonl, lọc trùng, cache theo mtime
    usage-summary-aggregator.js   Hôm nay / 7d / 30d / theo ngày / theo model
public/                           Trang chủ (không cần đăng nhập): home.*, theme.css
dashboard/                        Trang quản lý (chỉ phục vụ khi có session)
  app.js                          Controller: load danh sách, nối các component
  account-list-renderer.js        Danh sách thu gọn + chi tiết
  usage-panel-renderer.js         Phần usage
  login-panel-controller.js       Trạng thái đăng nhập web (poll, gửi code)
  connect-account-dialog.js       Popup kết nối account (nháp → Lưu/Huỷ)
  delete-account-dialog.js        Popup xoá + Windows Hello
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
test/                             node:test cho logic thuần (usage, guard, renderer)
data/ , accounts.json             Trạng thái trên máy (gitignored)
```

Luồng request: `request-guard` → `/api/auth/*` (public) | `/api/accounts/*`, `/api/projects/*`, `/api/handbook/*` (cần session) | `/manage/*` (cần session) | `public/`.

## Quy ước code

- **ESM**, Node ≥ 18. Phụ thuộc ngoài duy nhất: `@simplewebauthn` (server + browser bundle). Frontend không có build step: ES module thuần, phục vụ trực tiếp.
- **Tên file** kebab-case, mô tả đầy đủ (`claude-login-session-manager.js`). Mỗi file một trách nhiệm, mục tiêu < 200 dòng.
- **Header comment** đầu mỗi file: file làm gì, ràng buộc quan trọng.
- **Ngôn ngữ:** code/comment tiếng Anh. Text hiển thị cho người dùng (UI, message lỗi trả về) tiếng Việt có dấu. Riêng hint trong terminal PowerShell để ASCII.
- **Style:** 2 space, single quote, có semicolon, `const` mặc định, early return.
- **Bảo mật:**
  - Không trả token ra API.
  - Mọi text đưa vào HTML phải qua `esc()`.
  - Lệnh shell chỉ dùng tham số cố định hoặc đã kiểm tra bằng regex.
  - Thao tác nguy hiểm phải qua step-up passkey (`authenticationOptions('<action>:<id>')` + `verifyAuthentication`).
- **Dữ liệu:** chỉ hiển thị số có nguồn gốc rõ ràng (xem mục "Độ chính xác dữ liệu").

## Mở rộng

- **API account mới:** thêm `case` trong `lib/accounts/account-routes.js`. Logic đặt trong module riêng ở `lib/accounts/`.
- **Thao tác nguy hiểm mới** (vd đăng xuất có passkey):
  1. Thêm tên action vào `STEP_UP_ACTIONS` (`lib/auth/auth-routes.js`).
  2. Ở route, gọi `verifyAuthentication(assertion, '<action>:<id>')`.
  3. Ở frontend, xin options qua `/api/auth/step-up/options` (tham khảo `delete-account-dialog.js`).
- **Ô ứng dụng mới ở trang chủ:** thêm `.app-tile` trong `public/home.html`. Nếu cần khoá, dùng lại flow trong `public/home.js`.
- **Chỉ số usage mới:** thêm vào `usage-summary-aggregator.js` kèm test trong `test/`, rồi render ở `usage-panel-renderer.js`.
- **Trang sổ tay mới:** thêm file `handbook/NN-ten.md` (tiêu đề = dòng `# ` đầu tiên), hoặc bấm **+ Trang mới**. Cú pháp Markdown mới: thêm vào `dashboard/markdown-renderer.js` kèm test trong `test/handbook.test.js`.
- Chạy `npm test` trước khi commit.

## Dữ liệu trên máy

- `accounts.json`: danh sách account (`id`, `configDir`, snapshot hồ sơ). Do dashboard tự quản lý. Server đọc khi khởi động, nên nếu sửa tay thì phải restart.
- `data/passkeys.json`: public key passkey.
- `data/shared-memory-projects.json`: các dự án đã bật memory dùng chung qua dashboard.
- Thư mục account phụ `~/.claude-acc-N`:
  - junction tới `skills, hooks, rules, agents, commands, plugins, output-styles` của `~/.claude`;
  - copy `settings.json`, `CLAUDE.md`;
  - `projects/` tách riêng.
  - MCP server cấp user có thể phải add lại.
