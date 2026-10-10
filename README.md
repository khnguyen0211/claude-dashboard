# Claude Account Dashboard

Dashboard chạy local để quản lý nhiều account Claude Code theo mô hình **một account cho cả máy** (mọi session dùng `~/.claude`; account khác cất token trong kho `~/.claude-<id>`), switch account, xem hạn mức `/usage` và token usage. Trang quản lý được khoá bằng passkey của laptop (Windows Hello).

## Chạy

```powershell
cd claude-account-dashboard
npm install        # lần đầu
npm start          # build giao diện (web/ → dashboard/dist) rồi chạy http://localhost:4317   (đổi port: $env:PORT=5000; npm start)
npm test           # unit + characterization test (node:test; home tạm + `claude` giả, không bao giờ chạy claude thật)
npm run check      # typecheck + lint + format + luật phân tầng + test + test giao diện: chạy trước mỗi commit
npm run test:ui    # giao diện trong Edge/Chrome thật (headless), API thật trên sandbox: mọi trạng thái × 4 độ rộng (1920/1366/768/390); ảnh chụp ở test-output/ui/
npm run test:real-claude   # test với Claude Code THẬT: mở/đóng session; kịch bản tạo file abcd → đọc → ghi → đọc → xoá → mở google.com phải chạy KHÔNG hỏi quyền (permission_denials rỗng). Chỉ đụng tiến trình test tự mở; tốn vài cent (Haiku)
npm run dev        # chế độ phát triển: tự restart + tự tải lại trang (xem bên dưới)
```

Luôn mở bằng `http://localhost:4317`. WebAuthn không chạy với `127.0.0.1`, server tự redirect.

### Chế độ dev (`npm run dev`)

`scripts/dev.mjs`: esbuild watch cho `web/` + server chạy dưới `node --watch` (không cần nodemon), một lệnh, một terminal:

| Sửa file trong | Điều gì xảy ra |
|---|---|
| `server.js`, `src/` | Server tự restart → trang đang mở tự tải lại khi server lên lại |
| `web/` | esbuild build lại vào `dashboard/dist/` (vài ms) → trang tự tải lại |
| `dashboard/`, `public/` (HTML/CSS) | Không cần restart (file đọc từ ổ đĩa mỗi lần) → trang tự tải lại |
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
  - **Sống sót khi bị tắt ngang** (mất điện, kill tiến trình): trước khi ghi, switch ghi một journal `<data>/operations/<id>.json` (chỉ fingerprint, không token). Lần chạy sau (server hoặc CLI) xem token đang nằm đâu: đã sang account đích thì hoàn tất, còn ở account cũ thì trả lại như trước, không rõ thì giữ journal và in cảnh báo để kiểm tra tay.
- **Lần switch đầu** tự gộp dữ liệu cũ của các thư mục account kiểu cũ (`~/.claude-acc-N` có `projects/`, `history.jsonl`…) vào `~/.claude`, mỗi thư mục một lần (đánh dấu bằng `.merged-into-live.json`). Không xoá, không ghi đè: file khác nhau thì giữ cả hai (`*.from-<id>`).
- Xoá account kèm thư mục kho mà kho đó còn dữ liệu kiểu cũ **chưa gộp** → bị từ chối (switch một lần để gộp, hoặc xoá mà giữ thư mục).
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

**Kiểm tra tương thích Claude Code.** Switch chuyển các file `.credentials.json`; nếu Claude Code đổi cách lưu token (macOS dùng Keychain, hoặc file không còn khoá `claudeAiOauth`), switch **bị khoá** (`SWITCH_BLOCKED_INCOMPATIBLE`) thay vì "thành công" mà không chuyển gì. Kiểm tra chạy trước mỗi lần xem trước/switch (dashboard và CLI). Dashboard hiện banner khi có vấn đề hoặc khi Claude Code mới hơn bản đã kiểm chứng (chỉ cảnh báo). `node scripts/claude-switch.mjs doctor` in phiên bản, trạng thái switch và các key trong `~/.claude.json` trông như thuộc account nhưng chưa được phân loại (danh sách key: `src/infrastructure/claude-code/account-scoped-state-keys.json`).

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
- Kiến thức về cơ chế nằm ở **một chỗ**: `web/handbook/mechanisms/claude-component-mechanisms.ts` (đối chiếu docs chính thức, có ngày kiểm tra). Sửa ở đó là cả hai widget cập nhật.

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

Hạn mức **chỉ** lấy từ `/usage`, không bao giờ suy ra từ log (log không thấy usage trên claude.ai hay máy khác). `/usage` trả về chữ, được tách thành số trong `src/infrastructure/claude-code/usage-text-parser.ts`; nếu Claude Code đổi định dạng, dashboard hiện nguyên văn thay vì số sai.

## Kiến trúc

```
server.js                         Đọc dòng lệnh, gọi composition root, listen
src/                              Kiến trúc Ports & Adapters (plan 02 §3): TypeScript chạy thẳng bằng Node 24
  composition-root.ts             Server: auth + HTTP trên đồ thị ứng dụng; test thay passkey/session/terminal bằng bản giả
  composition/
    app-services.ts               Nơi DUY NHẤT tạo và nối use case + adapter (DI thủ công), dùng chung cho server và CLI
    startup.ts                    Lúc khởi động: migrate dữ liệu (D3) + khôi phục switch bị dừng giữa chừng
    setup-map-sources.ts          Nguồn dữ liệu cho sơ đồ setup
  domain/                         Thuần, không I/O
    account/                      Account (entity, snapshot hồ sơ), account-state (draft/active/ready/disconnected/mismatch, tính chứ không lưu), account-policy (thao tác nào được phép ở trạng thái nào)
    shared/                       error-codes (mã lỗi + kiểu tham số), domain-error, text (stripDiacritics)
    handbook/handbook-page.ts     Luật trang sổ tay: id, tiêu đề, slug, đánh số, nội dung
    usage/usage-summary.ts        Tổng hợp token usage: hôm nay / 7d / 30d / theo ngày / theo model
  application/                    Use case (chỉ phụ thuộc domain + ports)
    ports/                        Interface mà use case cần: AccountRepository, ClaudeConfigs, VaultStorage, TokenVault, ClaudeLogins, ClaudeCli, ClaudeSessionManager, OperationJournal, MachineLockPort, LegacyConfigMerge, StepUpVerifier, EventBus, ProjectMemoryFiles…
    accounts/
      account-reader.ts           Account + dữ kiện từ file Claude Code → state, allowedActions, view trả cho API (không bao giờ có token)
      account-queries.ts          Danh sách (đang dùng đầu tiên), trạng thái 1 account, tìm theo email (CLI)
      connect-account.ts          Popup kết nối: nháp → Lưu (chống trùng) / Huỷ
      account-session-actions.ts  Đăng nhập web, đăng xuất, mở terminal
      account-usage.ts            Hạn mức (/usage), token usage (chỉ account đang dùng)
      remove-account.ts           Xoá: policy → dữ liệu cũ chưa gộp → Windows Hello "delete:<id>" → xoá
      start-usage-window.ts       "Bắt đầu phiên" (một lần chạy mỗi account)
      switch/                     SwitchAccount (tương thích → khoá → đóng session đã xác nhận → gộp dữ liệu cũ → chuyển token), điều kiện trước (planSwitch), các bước saga (token-move), RecoverPendingSwitch
    operations/saga-runner.ts     Chạy saga: từng bước ghi journal, lỗi thì bù trừ ngược
    events/in-process-event-bus.ts  EventBus đồng bộ; subscriber lỗi không làm hỏng use case
    memory/project-memory.ts      Memory dùng chung theo dự án: trạng thái, bật/tắt (Windows Hello), danh sách
  i18n/                           Câu tiếng Việt: lỗi (thiếu mã = lỗi biên dịch), kiểm tra tương thích; ASCII cho CLI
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
      compatibility-probe.ts      Kiểm tra tương thích: khoá switch khi giả định sai, cảnh báo version
      project-memory-files.ts     Port ProjectMemoryFiles: setting autoMemoryDirectory, gộp memory riêng, .git/info/exclude
      claude-project-dirs.ts      projects/<slug>/: slug, thư mục dự án, conversation để resume
      transcript-usage-reader.ts, usage-text-parser.ts, usage-limits-reader.ts  Token usage từ transcript; hạn mức từ /usage
      claude-terminal-launcher.ts Cửa sổ PowerShell chạy `claude --dangerously-skip-permissions`
      vault-onboarding.ts         Đánh dấu onboarding trong kho sau `claude auth login`
      setup-map/                  Sơ đồ setup: COMPONENT_KINDS (mỗi loại thành phần 1 mục), reader user/project
    os/                           Danh sách tiến trình (Windows CIM / POSIX ps), cây tiến trình, kế hoạch đóng, taskkill, cửa sổ console
    auth/                         SessionStore, PasskeyCredentialStore, PasskeyService (WebAuthn tiêm vào)
    persistence/                  json-file (atomic), app-data-file, file-snapshot, legacy-app-data-migration, handbook-page-store, json-account-repository, json-activation-repository, json-operation-journal, json-project-registry, jsonl-audit-log
    system/                       app-paths, home-dir (CAD_HOME), machine-lock, switch-lock, path-key
    web/                          DiskStaticFiles (file tĩnh), watcher file giao diện (dev)
  interfaces/
    http/                         create-request-handler, router (bảng route), controllers/ (accounts, projects, handbook, auth, system: chỉ map HTTP ↔ use case), request-body/fields, http-error-mapper
    cli/                          claude-switch-cli (list | emails | switch | pick | doctor, mã thoát), doctor-command
public/                           Trang chủ (không cần đăng nhập): home.*, theme.css
dashboard/                        Trang quản lý (chỉ phục vụ khi có session): index.html, handbook.html, CSS; dist/ = bundle do `npm run build` sinh ra (không sửa, không commit)
web/                              Code giao diện: TypeScript + Lit, esbuild đóng gói vào dashboard/dist (scripts/build-web.mjs). Kiểu DTO lấy từ src/ bằng `import type` (chỉ type, depcruise kiểm tra)
  shared/                         api-client (mỗi endpoint một method có kiểu, ApiError), api-types (DTO = type của server), store (Store quan sát được + StoreController cho Lit), light-element (component render vào light DOM, host display: contents), account-format (định dạng plan/giờ/ngày/token, thuần), passkey-step-up, toast, html-escape (esc() cho renderer chuỗi)
  dashboard/                      Trang accounts
    main.ts                       Tạo ApiClient, Store, ActionRegistry; nối component; khi nào tải lại (Làm mới, focus, 60s, không phá popup/đăng nhập đang dở)
    dashboard-store.ts, dashboard-data.ts  State của trang + nạp danh sách, hạn mức, token usage (panel nào cho account nào: theo allowedActions)
    action-registry.ts, account-commands.ts  Nút → lệnh đã đăng ký → hành động của AccountPolicy (nút chỉ hiện khi API cho phép); lệnh lạ là lỗi, không có fallback ngầm
    account-row-view.ts, session-list-view.ts  Luật hiển thị thuần (badge theo state, hàng hồ sơ…), có unit test
    login-flows.ts                Đăng nhập web: poll trạng thái, gửi code (state trong Store)
    components/                   <account-list> (+ account-row, usage-limits, token-usage, login-panel, account-profile), <compatibility-banner>, <project-memory-section>, 4 popup: <connect-account-dialog>, <switch-account-dialog>, <delete-account-dialog>, <project-memory-dialog>
  handbook/                       Trang sổ tay: main + handbook-reader (danh sách trang, mục lục, đọc/sửa), markdown-renderer (Markdown → HTML an toàn), widget-registry (```widget:<tên>``` → component tải khi cần)
    setup-map/                    Sơ đồ setup: kiểu JSON (setup-map-types), view-model, renderer, dây SVG, panel chi tiết, ghi chú phạm vi, widget
    mechanisms/                   Cơ chế từng thành phần (nguồn duy nhất), thẻ cơ chế, bảng vòng đời, "Trên máy bạn"
handbook/                         Nội dung sổ tay (*.md, commit vào git)
scripts/claude-switch.mjs         Điểm vào CLI: cùng đồ thị use case với server (cùng khoá, cùng journal), xem src/interfaces/cli
scripts/claude-switch.ps1         Lệnh PowerShell claude-switch <email>: switch cả máy + mở Claude (skip permissions)
test/                             node:test: logic thuần, filesystem trên home tạm, tiến trình OS thật (không Claude)
test/unit/                        Unit test cho src/ (TypeScript), xếp theo khu vực
test/characterization/           Ghi lại hành vi hiện tại của mọi API + CLI (lưới an toàn cho refactor)
test/support/                     Sandbox (home/data tạm, chặn home thật), `claude` giả đặt đầu PATH, server test
test/real-claude/                 Test với Claude Code thật (`npm run test:real-claude`)
test/ui/                          Test giao diện trong trình duyệt thật: dashboard-actions.ui.js (bấm thật từng thao tác), compare-screenshots.mjs (so ảnh từng pixel với một thư mục ảnh gốc khi chuyển màn hình), layout-audit.js (luật bố cục: không cuộn ngang, một cột, không chồng/cắt/ép chữ, nút không xuống dòng), kịch bản từng trang + từng trạng thái
```

Luồng request: `request-guard` → `/api/*` qua `Router` (`/api/auth/*` public, còn lại cần session; lỗi → `http-error-mapper`) | `/manage/*` (cần session) | `public/`.

Luồng một thao tác: controller (HTTP) hoặc `claude-switch-cli` → **use case** (`application/`) → `AccountPolicy.assertAllowed(state, action)` → ports → adapter (`infrastructure/`). Mỗi account trả về kèm `state` và `allowedActions`: giao diện và CLI hiển thị theo đó, không tự suy luật. Use case không biết ai phản ứng với nó: nó phát sự kiện (`AccountSwitched`, `AccountRemoved`…) lên `EventBus`; xoá cache hạn mức và ghi audit log là subscriber (đăng ký ở `composition/app-services.ts`).

Phân tầng (kiểm tra tự động bằng `npm run depcruise`): `domain` không import gì ngoài domain; `application` chỉ dùng domain + ports; chỉ `infrastructure` (và composition root) được đụng `fs`/`child_process`/`os`; `interfaces` không import thẳng `infrastructure`.

## Quy ước code

- **ESM**, Node 24 (chạy thẳng `.ts` bằng type stripping, chỉ cú pháp "erasable"). Phụ thuộc runtime duy nhất: `@simplewebauthn` (server + browser bundle). Dev: TypeScript 6 (`tsc --noEmit`), ESLint, Prettier (code TS mới), dependency-cruiser (luật phân tầng trong `.dependency-cruiser.cjs`).
- **Tên file** kebab-case, mô tả đầy đủ (`claude-login-session-manager.js`). Mỗi file một trách nhiệm, mục tiêu < 200 dòng.
- **Header comment** đầu mỗi file: file làm gì, ràng buộc quan trọng.
- **Ngôn ngữ:** code/comment tiếng Anh. Text hiển thị cho người dùng (UI, message lỗi trả về) tiếng Việt có dấu. Riêng hint trong terminal PowerShell để ASCII.
- **Style:** 2 space, single quote, có semicolon, `const` mặc định, early return.
- **Bảo mật:**
  - Không trả token ra API.
  - Giao diện dựng bằng template Lit (tự escape); không dùng `unsafeHTML` với dữ liệu từ API. Renderer dựng HTML bằng chuỗi (Markdown, sơ đồ setup) phải đưa mọi text qua `esc()` (`web/shared/html-escape.ts`).
  - Lệnh shell chỉ dùng tham số cố định hoặc đã kiểm tra bằng regex.
  - Thao tác nguy hiểm phải qua step-up passkey (`authenticationOptions('<action>:<id>')` + `verifyAuthentication`). Ngoại lệ có chủ ý: **switch account** (việc thường ngày, chủ máy quyết định không cần Windows Hello).
- **Lỗi:** lỗi dành cho người dùng là `DomainError('<MÃ>', params)` (khai báo mã ở `src/domain/shared/error-codes.ts`, câu ở `src/i18n/error-messages-vi.ts`, status ở `http-error-mapper.ts`). Không `throw new Error('<câu tiếng Việt>')`. Lỗi khác bị coi là bug: client nhận câu chung, chi tiết chỉ ghi log server. API trả `{ error, code }`; 401 chỉ dành cho "chưa đăng nhập" (trang coi 401 là bị khoá), step-up sai là 403.
- **Dữ liệu:** chỉ hiển thị số có nguồn gốc rõ ràng (xem mục "Độ chính xác dữ liệu").

## Mở rộng

- **API mới:** thêm một dòng `router.get/post(...)` trong controller của khu vực (`src/interfaces/http/controllers/`). Controller chỉ đọc input có kiểu (`request-fields.ts`) rồi gọi thao tác; luật nghiệp vụ nằm ngoài controller. Lỗi mới: thêm mã ở `error-codes.ts` (TypeScript sẽ buộc thêm câu + status).
- **Thao tác mới trên account:** thêm `AccountAction` + dòng trong bảng `ALLOWED` (`src/domain/account/account-policy.ts`), một use case trong `src/application/accounts/` gọi `assertAllowed`, đăng ký ở `composition/app-services.ts`, một dòng route, một method trong `web/shared/api-client.ts`, rồi một lệnh `register(...)` trong `web/dashboard/account-commands.ts` (nút tự ẩn/hiện theo `allowedActions`).
- **Thao tác nguy hiểm mới** (vd đăng xuất có passkey):
  1. Use case nhận `StepUpVerifier` và tự gọi `stepUp.verify(assertion, '<action>:<id>')` **sau** các kiểm tra có thể từ chối (đừng bắt người dùng quét vân tay cho một thao tác chắc chắn bị từ chối). Mọi điểm vào (HTTP, CLI) đều qua nó, không quên được.
  2. Thêm tên action vào `STEP_UP_ACTIONS` (`src/domain/shared/step-up-purpose.ts`), dùng `stepUpPurpose(action, id)`: use case và route step-up dùng chung danh sách này.
  3. Ở frontend, xin options qua `/api/auth/step-up/options` (`confirmWithPasskey` trong `web/shared/passkey-step-up.ts`, tham khảo `web/dashboard/components/delete-account-dialog.ts`).
- **Thao tác ghi nhiều file / đụng token:** viết các bước thành `SagaStep` (có `compensate`), chạy bằng `runSaga` với `OperationJournal` (thêm một kiểu record + recovery của riêng nó, như `RecoverPendingSwitch`), và giữ `MachineLockPort` trong lúc chạy.
- **Phản ứng khi có chuyện xảy ra với account** (vd làm mới gì đó sau switch): subscriber mới trên `EventBus`, không sửa use case.
- **Ô ứng dụng mới ở trang chủ:** thêm `.app-tile` trong `public/home.html`. Nếu cần khoá, dùng lại flow trong `public/home.js`.
- **Chỉ số usage mới:** thêm vào `src/domain/usage/usage-summary.ts` kèm test trong `test/unit/domain/`, rồi render ở `web/dashboard/components/token-usage.ts`.
- **Trang sổ tay mới:** thêm file `handbook/NN-ten.md` (tiêu đề = dòng `# ` đầu tiên), hoặc bấm **+ Trang mới**. Cú pháp Markdown mới: thêm vào `web/handbook/markdown-renderer.ts` kèm test trong `test/handbook.test.js` (luật trang: `src/domain/handbook/handbook-page.ts`).
- **Giao diện:** mọi khối hiển thị nằm trong khung `.page` (không có khối nào rộng hơn trang). Khối có điều kiện mới (banner, badge, popup, trạng thái lỗi) phải có kịch bản trong `test/ui/`; chạy `npm run test:ui` rồi **xem ảnh** trong `test-output/ui/`. Hàng account co giãn theo bề rộng danh sách (container query), không theo cửa sổ.
- Chạy `npm run check` trước khi commit.

## Dữ liệu trên máy

Trạng thái của dashboard nằm **ngoài thư mục code** (không đồng bộ lên OneDrive cùng code), gọi tắt là `<data>`: Windows `%LOCALAPPDATA%\claude-account-dashboard`, macOS `~/Library/Application Support/claude-account-dashboard`, Linux `$XDG_STATE_HOME/claude-account-dashboard`. Server in đường dẫn này lúc khởi động. Bản cũ để ở `<app>/data/` + `<app>/accounts.json`: lần chạy đầu (server hoặc `claude-switch`) tự chuyển sang, kiểm tra từng byte rồi mới xoá bản cũ; file trùng tên mà khác nội dung thì giữ cả hai và in cảnh báo.

- `<data>/accounts.json`: danh sách account (`id`, `configDir`, snapshot hồ sơ). Do dashboard tự quản lý; đọc lại khi file đổi (mtime), không cần restart.
- `<data>/account-switch.lock`: chỉ tồn tại trong lúc switch (pid + mục đích). Tiến trình giữ khoá đã chết thì khoá tự bị thu hồi.
- `<data>/operations/`: journal của switch đang chạy (mỗi lần một file, chỉ fingerprint + đường dẫn). Bình thường rỗng; còn file nghĩa là có lần switch bị tắt ngang mà chưa khôi phục tự động được.
- `<data>/audit.jsonl`: nhật ký thao tác nhạy cảm (switch, kết nối, đăng xuất, xoá, bật/tắt memory dự án), mỗi dòng một sự kiện kèm giờ + pid. Không có token.
- `CAD_DATA_DIR` / `CAD_ACCOUNTS_FILE`: đổi chỗ lưu `<data>` / `accounts.json` (test, bản copy `PORT=4399`); khi đặt thì không migrate gì.
- `CAD_HOME`: home tạm thay cho `~` (test): `~/.claude`, `~/.claude.json`, các kho `~/.claude-<id>` đều nằm trong đó, và `claude` do app mở cũng dùng home này.
- `<data>/passkeys.json`: public key passkey. File hỏng → dashboard báo lỗi, không bao giờ coi là "chưa có passkey".
- `<data>/shared-memory-projects.json`: các dự án đã bật memory dùng chung qua dashboard.
- `<data>/session-activations.json`: giờ bấm Activate thành công lần cuối của từng account.
- `~/.claude` + `~/.claude.json`: config **duy nhất** mọi session dùng, chứa token của account đang dùng.
- Kho token `~/.claude-<id>` (account cũ `a` không có `configDir` → `~/.claude-a`): `.credentials.json` + `.claude.json` (hồ sơ, `hasCompletedOnboarding`) khi account **không** dùng. Dashboard chạy `/usage` và Activate bằng kho này. Thư mục account kiểu cũ (có `projects/`, junction…) được gộp vào `~/.claude` ở lần switch đầu, sau đó chỉ còn là kho.
- `~/.claude/backups/.claude.json.before-switch`: bản `~/.claude.json` ngay trước lần switch gần nhất.
