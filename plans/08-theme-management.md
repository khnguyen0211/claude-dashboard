# Plan 08 — Quản lý giao diện: "Bầu trời" và "Bàn điều khiển", mỗi giao diện có Sáng / Tối

> Chủ dự án chấp nhận toàn bộ đề xuất ngày 29/10/2026 (quyết định #61, #62). Plan này đủ để một developer hay một AI agent
> chưa từng đọc cuộc trao đổi vẫn hiểu **tại sao**, **làm gì**, **bắt đầu từ đâu**.

## 0. Tại sao có plan này

- Hôm nay app chỉ có **một** giao diện ("Bầu trời": kính mờ, trời theo giờ). Sáng / tối **chỉ theo Windows**
  (`@media (prefers-color-scheme)` trong `public/theme.css`, `public/ambient-sky.css`, `dashboard/page-frame.css`), chủ máy
  không chọn được.
- Chủ dự án rất ưng `mockups/redesign-v3.html` ("Bàn điều khiển": nhôm Braun / graphite, phím bấm có hành trình, đèn LED,
  đồng hồ kim, cột VU). Chủ dự án muốn **đổi được cả bộ giao diện**, không chỉ đổi màu, và mỗi bộ đều có Sáng + Tối.
- Mục tiêu: **2 giao diện × 3 chế độ màu** (Theo máy / Sáng / Tối), lưu **một chỗ** (server, `app.db`), áp cho **mọi trang**
  (trang chủ công khai + Accounts + Projects + trang project + mọi popup), không nháy màu khi mở trang.

### 0.1 Ngoài phạm vi
- Giao diện v1 / v2 / v4 của `plans/reports/ui-review-and-redesign-directions-2026-10-25.md` (kiến trúc để mở: thêm một
  giao diện = thêm một bộ CSS + một dòng trong bảng giao diện, xem §2.6).
- Đổi icon chữ (↻ ⚠ ⇄ trong nhãn nút) sang SVG trong "Bàn điều khiển": giữ nguyên chữ để một template phục vụ cả hai
  giao diện (ghi ở §6 rủi ro).
- Không đụng Claude Code (luật 11 không áp dụng: tính năng thuần giao diện, không đọc / ghi gì của Claude Code).

### 0.2 Quyết định đã chốt (chủ dự án, 29/10/2026)
| # | Câu hỏi | Chốt |
|---|---|---|
| Q1 | Bao nhiêu giao diện | 2: `sky` "Bầu trời" (mặc định) và `console` "Bàn điều khiển". Kiến trúc mở cho giao diện sau |
| Q2 | Lưu ở đâu | **Server** (`app_settings`, 2 khoá `ui`, `mode`): một lựa chọn cho mọi trình duyệt |
| Q3 | Nút ở đâu | ~~Trang quản lý: không thêm nút vào topbar; popup "Cài đặt" gồm Giao diện + Màu + Terminal~~ → **đổi 29/10 (quyết định 63)**: nút **"Giao diện" của trang chủ, đúng vị trí của nó (cố định sát góc trên phải màn hình), trên mọi trang** (`mockups/theme-switch-home-v1.html`, cả điện thoại; topbar chừa chỗ, không chứa nút); popup "Cài đặt" chỉ còn Terminal; các tab đang mở đổi theo ngay |
| Q4 | Đổi xong thì sao | Đổi **màu**: áp ngay, không tải lại. Đổi **giao diện**: lưu, mờ dần 200 ms rồi **tải lại trang** (mỗi giao diện chỉ nạp CSS của nó) |
| Q5 | Topbar Accounts | Giống hệt Projects (chip account, Ctrl K, Cài đặt, Khoá) ở **cả hai giao diện**. Bỏ ô "Thư mục làm việc" và ↻ khỏi topbar; ô thư mục chuyển vào khung account đang dùng (dưới các nút Mở Claude…); ↻ đã có sẵn trong khung đó |
| Q6 | Font | Tự lưu `.woff2` trong `public/fonts/console/` (Space Grotesk, JetBrains Mono, Be Vietnam Pro; chỉ latin + latin-ext + vietnamese; giấy phép OFL). Chạy không cần mạng |
| Q7 | Mockup | `theme-switch-home-v1.html` + `console-theme-dialogs-v1.html` hoàn thiện theo v3; thêm `theme-settings-v1.html` (topbar mới + popup Cài đặt) |
| — | Trang chủ đang khoá | Popup Giao diện vẫn mở được nhưng các lựa chọn bị khoá, có dòng "Mở khoá để đổi giao diện" + phím "Mở khoá" (mở cổng Windows Hello, xong quay lại trang chủ). `/api/settings` vẫn cần phiên (không mở API ghi công khai) |

## 1. Hiện trạng (đọc trước khi sửa)

| Chỗ | Hiện tại |
|---|---|
| Cài đặt | `src/domain/settings/app-settings.ts` (bảng khoá → validator, thêm khoá = 1 dòng), `ManageSettings`, `GET/POST /api/settings` (cần phiên), `SqliteAppSettings` (bảng key/value, **không cần migration**) |
| Phục vụ trang | `create-request-handler.ts` → `DiskStaticFiles.serve(..., { transformHtml })`; `transformHtml` hiện chỉ dùng cho live reload |
| CSS Bầu trời | `public/theme.css` (token + `.btn`), `public/ambient-sky.css` (trời), `public/home.css`, `dashboard/page-frame.css` (khung, topbar, `.glass`, `.btn`, toast, skeleton) + 7 file CSS theo trang |
| Topbar | Accounts: home-link, nav, **ô thư mục + ↻**, khoá. Projects + trang project: home-link, nav, `<account-chip>`, Ctrl K, `#settings` (terminal), khoá |
| Đồng hồ hạn mức | `web/dashboard/components/limit-views.ts` `gauge()` vẽ vòng tròn SVG, màu cứng trong template |

## 2. Kiến trúc

### 2.1 Luồng
```
app.db (ui, mode) ──► GET trang .html ──► applyAppearance(html, settings)            [server, thuần]
                                          ├─ <html data-ui="console" data-mode="dark">
                                          └─ bỏ <link data-ui="sky"> (chỉ CSS của giao diện đang chọn)
                     trình duyệt: /dist/appearance-boot.js (script đồng bộ trong <head>)
                                          └─ data-theme = light|dark  (mode=system → theo Windows, nghe thay đổi)
                     CSS: :root[data-theme="dark"] { token tối }   (không còn @media prefers-color-scheme)
Đổi màu   : popup → applyMode(mode) (đổi data-mode/data-theme ngay) → POST /api/settings {mode}
Đổi giao diện: popup → POST /api/settings {ui} → mờ dần → location.reload()
```

### 2.2 Theo tầng (đúng mẫu `docs/feature-workflow.md` §2: một cách cho mỗi việc)
| Tầng | File | Việc |
|---|---|---|
| Domain | `src/domain/settings/app-settings.ts` | Thêm `UiTheme = 'sky' \| 'console'`, `ColorMode = 'system' \| 'light' \| 'dark'`, khoá `ui`, `mode`, mặc định `sky` / `system`, 2 validator |
| Interfaces | `src/interfaces/http/appearance-html.ts` (mới) | `applyAppearance(html, {ui, mode})` thuần: gắn thuộc tính vào `<html>`, bỏ `<link>` có `data-ui` khác |
| Interfaces | `create-request-handler.ts` | `transformHtml` của mọi trang = `applyAppearance` (đọc `settings.get()` mỗi lần, đồng bộ) rồi live reload nếu dev |
| Infrastructure | `static-file-server.ts` | MIME `.woff2` → `font/woff2` |
| Web | `web/shared/appearance.ts` (mới) | Bảng giao diện (`UI_THEMES`), bảng chế độ màu (`COLOR_MODES`), `themeFor(mode, prefersDark)` thuần, `currentUi()`, `applyMode()`, `bootAppearance()` |
| Web | `web/appearance-boot.ts` (mới) → `public/dist/appearance-boot.js` (IIFE) | Gọi `bootAppearance()` trước khi vẽ |
| Web | `web/shared/appearance-picker.ts` (mới) | Template thuần 2 nhóm radio (Giao diện, Màu) dùng chung cho popup Cài đặt và popup trang chủ; `changeAppearance()` (lưu + áp / tải lại) |
| Web | `web/projects/components/terminal-settings-dialog.ts` → **popup "Cài đặt"** | Thêm 2 nhóm của picker trên phần Terminal. Một popup cài đặt cho mọi trang quản lý |
| Web | `web/home/appearance-menu.ts` (mới) | Nút "Giao diện" + popup của trang chủ; khoá → lựa chọn bị khoá + phím Mở khoá |
| Web | `web/shared/page-topbar.ts` (mới) | Gắn sự kiện topbar dùng chung (Ctrl K, Cài đặt, Khoá) cho 3 trang quản lý, thay 3 bản copy |
| Web | `web/dashboard/main.ts`, `dashboard/index.html` | Topbar giống Projects (chip, Ctrl K, Cài đặt, Khoá); ô thư mục vào khung account (`account-hero.ts`) |
| Web | `web/shared/theme-parts.ts` (mới) + `web/dashboard/components/needle-gauge.ts` (mới) | Chỗ markup **thật sự** khác giữa 2 giao diện: đồng hồ hạn mức (vòng tròn ↔ kim analog). Chọn theo `currentUi()` |
| CSS | `public/theme.css`, `ambient-sky.css`, `page-frame.css` | `@media (prefers-color-scheme: dark)` → `:root[data-theme="dark"]` (Bầu trời nhìn y hệt) |
| CSS | `public/console/*.css`, `dashboard/console/*.css` (mới) | Toàn bộ giao diện Bàn điều khiển (§3) |
| HTML | 4 trang | Mỗi `<link>` có `data-ui="sky"` hoặc `data-ui="console"`; `<script src="/dist/appearance-boot.js">` đầu `<head>`; vài phần tử chỉ một giao diện dùng có `data-only="console"` (CSS giao diện kia ẩn) |

### 2.3 Vì sao chọn cách này
- **Server gắn thuộc tính** (không localStorage): một nguồn duy nhất (`app.db`), chạy cả ở trang chủ chưa mở khoá, không
  nháy màu (HTML tới trình duyệt đã đúng giao diện).
- **Bỏ `<link>` của giao diện kia trên server**: mỗi giao diện là một bộ CSS độc lập, không phải viết `[data-ui=…]` trước
  mọi selector, không xung đột cascade. Đổi giao diện = tải lại trang (Q4).
- **Cùng markup, khác CSS** cho gần hết (Store, lệnh, `allowedActions`, template Lit giữ nguyên — luật 6); chỉ chỗ markup
  khác thật (đồng hồ kim) mới đi qua `theme-parts.ts` (Strategy theo giao diện). Không nhân đôi trang hay bundle.
- **Script boot thật nhỏ** chỉ để giải "Theo máy" trước khi vẽ (CSS không biết vừa "Theo máy" vừa ép được Sáng/Tối mà
  không chép token hai lần). Cùng module `appearance.ts` với popup → một cách tính `data-theme`.

### 2.4 Thuộc tính trên `<html>`
| Thuộc tính | Ai gắn | Giá trị |
|---|---|---|
| `data-ui` | server | `sky` \| `console` |
| `data-mode` | server, popup | `system` \| `light` \| `dark` (lựa chọn của chủ máy) |
| `data-theme` | `appearance-boot.js`, popup | `light` \| `dark` (đã giải "Theo máy"); **CSS chỉ đọc thuộc tính này** |

### 2.5 Không có server (file HTML mở trực tiếp, test cũ)
Không có `data-ui` → coi như `sky`; không có `data-mode` → `system`. Trang vẫn đúng như hôm nay.

### 2.6 Thêm một giao diện sau này
1 dòng trong `UiTheme` + validator, 1 dòng trong `UI_THEMES` (tên, mô tả, ô xem trước), 1 bộ `<link data-ui="…">` trong 4
trang, 1 nhánh trong `theme-parts.ts` nếu cần markup riêng. Không đụng store / API / use case.

## 3. Thiết kế "Bàn điều khiển" (nguồn: `mockups/redesign-v3.html`, copy token nguyên văn)

| Phần | Bầu trời (class đang có) | Bàn điều khiển |
|---|---|---|
| Nền | `.bg` trời + hạt | Khung nhôm `--chassis` + hạt nhiễu; trời chỉ trong **cửa sổ trời** trang chủ và **dải trời** dưới topbar |
| Bề mặt | `.glass` | `.panel` nổi (gradient + viền sáng + bóng), ốc vít ở khung chính |
| Ô lõm | input, chip | `.well` (bóng trong) |
| Nút | `.btn`, `.btn.primary`, `.icon-btn` | Phím vật lý `.key` có đế 3px, nhấn lún 2px; phím chính màu cam tín hiệu |
| Nav | `.nav` | Công tắc gạt `.seg.well` |
| Chấm trạng thái | `.live-dot`, `.dot` | Đèn LED (ok / warn / danger) |
| Nhãn đếm | `.count`, `.plan` | Biển số `.plate` (chữ mono in hoa) |
| Hạn mức account đang dùng | vòng tròn | **đồng hồ kim analog 240°**, vạch mỗi 10%, vùng vàng 80–95, đỏ 95–100, ô LCD reset |
| Token 14 ngày | cột | **cột VU** 12 đoạn, hôm nay màu cam |
| Thanh hạn mức | thanh liền | thanh chia đoạn |
| Font | system-ui | Space Grotesk (UI), JetBrains Mono (số), Be Vietnam Pro (đoạn văn) |
| Chuyển động | token `--t*` | token của v3 (`--t-sweep` 1.3 s cho kim, lò xo); giảm chuyển động = tắt hết |

Token đầy đủ: `public/console/console-tokens.css` (sáng = nhôm Braun, tối = graphite). Breakpoint 1100 / 960 / 640 như v3.

## 4. Ma trận hành vi ↔ test
| # | Hành vi | Test |
|---|---|---|
| 1 | Cài đặt nhận `ui` ∈ {sky, console}, `mode` ∈ {system, light, dark}; giá trị khác → `SETTING_INVALID`, không lưu gì | `test/unit/domain/appearance-settings.test.ts` |
| 2 | Chưa chọn gì → `sky` + `system`; giá trị cũ không hợp lệ → mặc định | `test/unit/domain/appearance-settings.test.ts` |
| 3 | `applyAppearance` gắn `data-ui`/`data-mode` vào `<html>`, bỏ `<link data-ui>` của giao diện kia, giữ link không gắn nhãn | `test/unit/http/appearance-html.test.ts` |
| 4 | Mọi trang (`/`, `/manage/…`) tới trình duyệt đã mang giao diện đang lưu (trang chủ khi khoá cũng vậy); font woff2 | `test/characterization/appearance-pages.test.js` |
| 5 | `themeFor`: system → theo Windows; light/dark → ép | `test/unit/web/appearance.test.ts` |
| 6 | Nút Giao diện trên topbar: chọn Tối → trang tối ngay (không tải lại), F5 vẫn tối | `test/ui/appearance.ui.js` |
| 7 | Nút Giao diện trên topbar: chọn giao diện kia → tải lại, trang Accounts / Projects / trang chủ đều là giao diện đó | `test/ui/appearance.ui.js` |
| 8 | Trang chủ đang khoá: lựa chọn bị khoá + "Mở khoá"; đã mở khoá: đổi được | `test/ui/appearance.ui.js` |
| 9 | Topbar Accounts = Projects = trang project (vị trí từng phần tử) ở 4 khổ, ở cả 2 giao diện | `test/ui/topbar-layout.ui.js` |
| 10 | Ô thư mục trong khung account: nhớ giá trị, "Mở Claude" mở terminal ở đó | `test/ui/dashboard-actions.ui.js` |
| 11 | Bàn điều khiển: **mọi** kịch bản UI (mọi trang, mọi trạng thái, 4 khổ, sáng/tối) qua luật layout, không lỗi console / request (font, CSS) | `npm run test:ui:console` (chạy lại toàn bộ `test/ui/*.ui.js` với `CAD_UI_THEME=console`) |
| 12 | Đồng hồ kim: góc kim, mức (thường / vàng / đỏ) theo % | `test/unit/web/needle-gauge.test.ts` |
| 13 | Bầu trời không đổi một pixel sau khi chuyển token sang `data-theme` (Theo máy, Windows tối) | `node test/ui/compare-screenshots.mjs <baseline>` (bằng chứng trong handoff) |
| 14 | Layout test cũ của Bầu trời vẫn xanh | `npm run test:ui` |
| 15 | Trang không qua `applyAppearance` (server chạy từ trước plan 08, file mở trực tiếp, §2.5): chỉ "Bầu trời", không bao giờ hai bộ CSS chồng nhau | `test/ui/appearance.ui.js` |
| 16 | Biểu đồ 14 ngày vẽ cột "hôm nay" ở cả hai giao diện (cột VU của Bàn điều khiển từng trống vì chuỗi custom property) | `test/ui/dashboard-layout.ui.js` (typical) |
| 17 | (#63) Nút Giao diện ở góc màn hình, cùng một chỗ trên trang chủ + 3 trang quản lý ở 6 khổ (4 khổ thường + 1280, 1024), không đè topbar; topbar một hàng với số liệu dài nhất (100% · 100%); popup nằm trên trang, trong màn hình, qua luật layout; "Cài đặt" chỉ còn Terminal | `test/ui/appearance.ui.js`, `test/ui/topbar-layout.ui.js` |
| 18 | (#63) Tab khác đang mở: đổi màu → tab đó đổi ngay, không tải lại; đổi giao diện → tab đó tải lại vào giao diện mới | `test/ui/appearance.ui.js` |
| 19 | (#63) Có chuyển động thật (như trình duyệt của chủ máy): nút góc ở Projects + Accounts chuyển giao diện qua lại 3 lần, lựa chọn luôn nằm trên cùng (bấm được), đổi đủ 3 màu, Esc đóng | `test/ui/appearance.ui.js` |

## 5. Task (thứ tự làm; mỗi task xong chạy `npm run check:fast`)
| # | Task | Xong khi |
|---|---|---|
| T0 | Plan này + quyết định #61 #62 + mockup (§0.2 Q7) | Mockup mở được 4 khổ sáng/tối |
| T1 | Domain: khoá `ui`, `mode` | Test 1–2 xanh |
| T2 | `appearance-html.ts` + gắn vào request handler + MIME woff2 | Test 3–4 xanh |
| T3 | Chụp baseline Bầu trời (`npm run test:ui` → copy `test-output/ui` sang `test-output/ui-baseline-sky`) **trước** khi sửa CSS | Có thư mục baseline |
| T4 | Bầu trời: media → `data-theme`; `<link data-ui="sky">`; script boot | Test 13 (so pixel) |
| T5 | `appearance.ts`, `appearance-boot.ts`, build script thêm entry IIFE | Test 5 |
| T6 | Picker + popup Cài đặt + nút trang chủ | Test 6–8 |
| T7 | Topbar Accounts thống nhất + ô thư mục vào khung account + `page-topbar.ts` | Test 9–10 |
| T8 | Font woff2 + `console-fonts.css` + `console-tokens.css` + `console-base.css` (vật liệu, nút, input, toast, skeleton, popup) + khung trang quản lý (topbar, dải trời) | Ảnh 4 khổ |
| T9 | Bàn điều khiển: trang chủ | Ảnh 4 khổ × sáng/tối |
| T10 | Bàn điều khiển: Accounts + `needle-gauge.ts` qua `theme-parts.ts` | Test 12 + ảnh |
| T11 | Bàn điều khiển: Projects + trang project + conversations | Ảnh |
| T12 | Bàn điều khiển: popup (kết nối, xoá, switch, memory, project, Ctrl K, running, Cài đặt, cổng passkey) | Ảnh |
| T13 | `test:ui:console`, `appearance.ui.js`, cập nhật topbar / dashboard test; kiểm tay bằng Playwright MCP 4 happy case | `npm run check` xanh |
| T14 | Docs: decisions, design-guidelines (§ giao diện), system-architecture, codebase-summary, roadmap, README; handoff | Test docs xanh |

### 5.1 Trạng thái (29/10/2026)
T0–T14 xong. Ngoài dự kiến, phát hiện khi kiểm tay trên server thật của chủ máy:
- Server chạy từ trước plan 08 gửi trang không có `data-ui` và còn đủ `<link>` của hai giao diện → hai bộ CSS chồng nhau
  (chữ đè avatar, nút nhảy). Sửa: `bootAppearance()` giữ đúng CSS của giao diện mặc định khi trang chưa được đánh dấu (§2.5,
  test 15). Sau khi cập nhật code: **khởi động lại server** (`restart.bat`).
- Cột VU trống (test 16), nhãn phím "Kiểm tra" / ô màu bị luật "nút xuống dòng" bắt ở Bàn điều khiển.
- Sau khi dùng thử, chủ dự án đổi Q3 (quyết định 63): `web/home/appearance-menu.ts` → `web/shared/appearance-menu.ts`, gắn
  vào topbar bằng `wireTopbar()`; popup + lựa chọn ở `public/appearance-picker.css` / `public/console/console-controls.css`;
  tab khác theo bằng `BroadcastChannel` (`appearance.ts`). Bản đầu đặt popup `absolute` trong topbar + `overflow-x: clip`:
  trên trình duyệt thật (có animation `rise`) Chrome cắt luôn chiều dọc → popup dùng được một lần, không chuyển ngược lại
  được. Sửa: popup là **popover** (top layer, `appearance-menu.ts` đặt top / right theo phím), một kiểu phím cho mọi trang;
  test 19 chạy **có chuyển động thật** (`openPage({ motion: true })`), đỏ trước khi sửa. Chủ dự án chốt thêm: nút **không
  vào topbar**, đứng đúng chỗ của trang chủ (cố định góc trên phải màn hình) trên mọi trang; topbar `padding-right` khi cột
  trang chạm góc, test "same place on every page, never over the top bar". Để topbar vẫn một hàng (đo bằng trình duyệt):
  ≤ 900px logo đứng một mình làm link về trang chủ (ẩn chữ "← Trang chủ"); ≤ 480px khoảng cách 5px, bỏ khoảng của spacer
  (chip `margin-left: auto`), chữ nav / chip 12px, chip có số liệu bỏ chấm (màu số đã báo mức).
- Rà soát sau đó (chủ dự án yêu cầu sửa triệt để): bỏ số cứng 124px / 40px — bề rộng + vị trí nút khai báo **một lần**
  (`--corner-key-*`), topbar tính phần chừa bằng `calc(… - (100vw - 100%) / 2)`; test topbar thêm khổ 1280 / 1024, kiểm
  "một hàng", dùng số liệu dài nhất 100% · 100% (đỏ ở điện thoại trước khi sửa).
- Test 13 (so pixel Bầu trời): chỉ khác ở chỗ plan đổi có chủ đích (topbar + khung account Accounts theo Q5, popup Cài đặt,
  icon Cài đặt, nút Giao diện trang chủ) và nhiễu của hạt trời / đồng hồ; xem `test-output/ui-diff/`.

## 6. Rủi ro / lưu ý
- **Topbar một kiểu cho mọi trang**: đổi topbar Accounts là đổi hành vi (Q5 đã duyệt). `topbar-layout.ui.js` giờ so sánh
  đủ phần tử ở cả 3 trang.
- **Script boot chặn vẽ**: file nhỏ (< 1 KB), local, không mạng. Thiếu file → trang vẫn hiện (sáng), không lỗi chức năng.
- **Ký tự icon trong nhãn** (↻, ⚠, ⇄): giữ ở cả hai giao diện (một template). Nếu chủ dự án muốn SVG cho Bàn điều khiển:
  thêm phần vào `theme-parts.ts` sau.
- **CSS Bàn điều khiển phụ thuộc tên class hiện tại**: đổi class trong template phải sửa cả hai bộ CSS. `console-layout.ui.js`
  bắt phần lớn chỗ vỡ.
- **Font**: ~15 file woff2 (~400 KB tổng, trình duyệt chỉ tải subset cần nhờ `unicode-range`).
