# Deployment & operations guide

Chạy, phát triển và chạy thử an toàn. Dự án chỉ chạy cục bộ trên máy chủ dự án (không deploy lên server).

## Chạy
| Lệnh | Dùng khi |
|---|---|
| `npm install` | Lần đầu / khi `package.json` đổi |
| `npm start` | Dùng hằng ngày: build giao diện **một lần** rồi chạy `http://localhost:4317`. Sửa `web/` hay `src/` phải restart |
| `npm run dev` | Đang phát triển: esbuild build lại khi sửa `web/`, server tự restart khi sửa `src/`, trang tự tải lại; phiên passkey giữ qua restart |
| `$env:PORT=5000; npm start` | Đổi port |

Luôn mở `http://localhost:4317` (WebAuthn không chạy với `127.0.0.1`; server tự chuyển hướng).
Lần đầu: chưa có passkey → console in **mã setup 6 số** → nhập ở trang chủ → Windows Hello tạo passkey.

## Tự chạy khi đăng nhập Windows
Scheduled task `Claude Account Dashboard` (của user hiện tại, không cần admin) chạy lúc đăng nhập:
`conhost.exe --headless` → `scripts/autostart/start-dashboard-hidden.ps1` → `npm start` không có cửa sổ nào,
chờ server nghe port rồi mở `http://localhost:4317` bằng Brave (không có Brave thì trình duyệt mặc định).
| Việc | Lệnh (PowerShell, trong thư mục dự án) |
|---|---|
| Cài / cài lại | `powershell -ExecutionPolicy Bypass -File scripts\autostart\install-autostart.ps1` |
| Gỡ | `... install-autostart.ps1 -Remove` (không tắt server đang chạy) |
| Chạy ngay không cần đăng nhập lại | `Start-ScheduledTask 'Claude Account Dashboard'` |
| Tắt server chạy ngầm | `powershell -ExecutionPolicy Bypass -File scripts\autostart\stop-dashboard.ps1` |
| Xem output (mã setup passkey, cảnh báo) | `<data>\logs\server.log`, lỗi ở `server.err.log`; lần trước ở `*.prev.log` |
- Server đã chạy sẵn (vd `npm run dev`) → script chỉ mở trình duyệt. Build/start lỗi hoặc quá 120 s → mở `server.err.log` bằng Notepad.
- Sửa code xong: `stop-dashboard.ps1` rồi `Start-ScheduledTask ...` (hoặc dùng `npm run dev` như thường).
- Vì sao `conhost --headless`: `powershell -WindowStyle Hidden` vẫn hiện cửa sổ khi Windows Terminal là terminal mặc định.
  Kiểm chứng 11/10/2026 (Windows 11 26200): không tiến trình nào có cửa sổ; cửa sổ "Mở Claude" (`cmd /c start`) vẫn hiện bình thường.
- Thử trên sandbox: đặt biến `CAD_*` + `PORT` như mục "Chạy tay an toàn", chạy `start-dashboard-hidden.ps1` (script theo `PORT`, `CAD_DATA_DIR`).
- Domain riêng qua file `hosts` **không dùng được**: server chỉ nhận Host `localhost`/`127.0.0.1` (chống DNS rebinding) và passkey gắn với `localhost`.

## Kiểm chứng
| Lệnh | Kiểm gì |
|---|---|
| `npm run check` | Tất cả: kiểu, lint, format, phân tầng, unit + characterization, giao diện (Edge/Chrome thật, 4 độ rộng) |
| `npm run test:ui` | Chỉ giao diện; ảnh chụp ở `test-output/ui/` |
| `npm run test:real-claude` | Với Claude Code thật (tốn vài cent, chỉ đụng tiến trình test tự mở) |
| `npm run test:coverage` | Độ phủ |
| `node test/ui/compare-screenshots.mjs <thư mục ảnh gốc>` | So từng pixel khi thay đổi phải trông y như cũ |
| `npm run check:fast` | Như `check` nhưng không có test giao diện (~15 s); hook Stop của agent dùng lệnh này |
| `npm run agent:eval` | Agent (Claude Code thật) có tuân luật không: tốn token, chạy khi đổi luật / model (`docs/agent-evals.md`) |
| `npm run agent:audit` | Rà lịch sử phiên thật tìm lệnh vi phạm luật (chỉ đọc) |

## Chạy tay an toàn (sandbox) — BẮT BUỘC
Không bao giờ chạy server hay `claude-switch` bằng tay trên dữ liệu thật của chủ máy, **kể cả lệnh chỉ đọc**
(ngày 10/10/2026 một lần chạy `claude-switch doctor` không có sandbox đã tự chuyển dữ liệu thật sang chỗ mới).
```powershell
$sb = "$env:TEMP\cad-sandbox"; mkdir "$sb\home","$sb\data" -Force
$env:CAD_HOME="$sb\home"; $env:CAD_DATA_DIR="$sb\data"; $env:CAD_ACCOUNTS_FILE="$sb\accounts.json"; $env:PORT=4399
npm start        # hoặc: node scripts/claude-switch.mjs doctor
```
- `CAD_HOME`: home tạm (`~/.claude`, kho `~/.claude-<id>` và mọi `claude` app mở đều dùng home này).
- `CAD_DATA_DIR` / `CAD_ACCOUNTS_FILE`: chỗ lưu dữ liệu app (`app.db` nằm trong `CAD_DATA_DIR`) / `accounts.json` cũ
  để chuyển vào DB; khi đặt thì không chuyển thư mục cũ trong `<app>/`. Thử chuyển dữ liệu thật: **copy** các file JSON
  vào `$sb\data` (không bao giờ trỏ thẳng vào `%LOCALAPPDATA%`), chạy `claude-switch list` với 3 biến trên.
- Test tự động đã làm việc này (`test/support/sandbox.js`, `claude` giả trong `test/support/`).
- Đọc log token usage thật (chỉ đọc, không ghi) là chấp nhận được để đo hiệu năng; chạy `claude` thật thì không.

## Dữ liệu của app
`%LOCALAPPDATA%\claude-account-dashboard` (server in đường dẫn lúc khởi động). Danh sách file và ý nghĩa:
`docs/user-guide.md` § "Dữ liệu trên máy". Xoá `passkeys.json` rồi restart = đăng ký lại passkey.

## Landing page trên GitHub Pages
App chỉ chạy trên máy chủ dự án; **chỉ landing page** được đăng công khai (quyết định 94, `plans/17-landing-page.md`).

1. **Một lần**: GitHub → repo `claude-dashboard` → Settings → Pages → Build and deployment → **Source: GitHub Actions**.
2. Push `develop`. Workflow "Landing page" (`.github/workflows/landing.yml`) build và đăng, chỉ khi `landing/`, `web/`, `public/` hoặc script build có đổi. Chạy tay: tab Actions → Landing page → Run workflow.
3. Xem ở https://khnguyen0211.github.io/claude-dashboard/ (tiếng Việt: thêm `vi/`).

Lỗi ở bước đăng "Pages site not found" = chưa làm bước 1. Đổi tên repo hoặc dùng tên miền riêng: sửa địa chỉ trong `landing/page.html` và `test/unit/project/landing-build.test.ts`.

## Khi có sự cố
| Triệu chứng | Làm gì |
|---|---|
| Switch báo "bị khoá để tránh mất token" | Claude Code đổi cách lưu token: chạy `claude-switch doctor`, đừng ép switch |
| Còn file trong `<data>/operations/` | Một lần switch bị tắt ngang chưa tự khôi phục được: đọc cảnh báo ở console, kiểm tra `~/.claude` và kho token; bản `~/.claude.json` trước switch ở `~/.claude/backups/` |
| Giao diện không đổi sau khi sửa code | Đang chạy `npm start`: restart, hoặc dùng `npm run dev` |
| "Dashboard không khởi động được. Port … đang được dùng" | Dashboard đã chạy ở cửa sổ khác: mở trang đó, hoặc `restart.bat`, hoặc `$env:PORT=5000; npm start`. Không có gì bị đụng (khôi phục switch, mã setup chỉ chạy khi đã giữ được port) |
| "Dashboard không khởi động được. File dữ liệu … bị hỏng" / "Không mở được cơ sở dữ liệu" | Dòng "Chi tiết" cho biết lỗi gốc. Khôi phục file từ bản sao lưu; `passkeys.json` hỏng thì xoá nó để đăng ký lại passkey |
| "Cần Node.js 24 trở lên" | Cài Node 24 LTS, chạy lại `npm install` |
| `npm run check` báo sai định dạng ở rất nhiều file sau khi clone | Clone trước khi repo có `.gitattributes`: `git rm --cached -r . -q; git reset --hard` (chỉ khi không có thay đổi chưa commit) |
