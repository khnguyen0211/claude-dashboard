# Design guidelines ("vibe" của dự án)

Mẫu mặc định: **`mockups/admin-refresh-v1/v4/` = giao diện "Hải đăng"** (quyết định 73, thay da của "Quản trị" #71–72), đã chạy trong app
(mục 3.1); icon của app: `public/icons/app.svg` (quyết định 77). "Bầu trời", "Bàn điều khiển" vẫn theo mục 3.
Khi thiết kế mới, làm mockup trước, chủ dự án duyệt rồi mới code.

**Mỗi lần chủ dự án yêu cầu mockup = một THƯ MỤC VÒNG mới** (chủ dự án, 22/11/2026, quyết định 67, thay #56):
`mockups/<tính năng>-v<N>/` (vòng sau `-v<N+1>/`; không sửa vòng cũ). Chi tiết: `mockups/CLAUDE.md`.
- **Mỗi phương án một thư mục con** `v1/`, `v2/`, `v3/`…: một thiết kế hoàn chỉnh, HTML + CSS + JS riêng, mở được bằng file://.
  Dữ liệu mẫu / icon / script đồng bộ dùng chung của vòng đặt ở `shared/` để các phương án so trên cùng nội dung.
- **Một trang review `index.html`** ở gốc vòng: chuyển phương án, màn hình, Sáng / Tối, trạng thái (đang tải…), độ rộng;
  ghi chú từng phương án (ý tưởng, bố cục, màu, chữ, mạnh / yếu) + tab điểm chung và đề xuất cần chủ dự án quyết; chấm điểm,
  sao chép nhận xét. Chủ dự án chỉ mở file này.
- Chụp mọi màn × 4 độ rộng × Sáng / Tối, xem ảnh rồi mới đưa chủ dự án.

## Tinh thần
**Yên tĩnh, ấm, đáng tin.** Một bầu trời đổi màu theo giờ phía sau, các khối kính mờ nổi trên đó, một tâm
điểm rõ ràng mỗi trang, chuyển động nhẹ khi có ý nghĩa. Giống một không gian làm việc cá nhân, không giống
bảng quản trị doanh nghiệp.

## 1. Chỉ hiện thứ chủ máy cần để thao tác
- Mỗi khối trả lời "chủ máy làm gì với nó?". Không làm gì → bỏ, hoặc để trong tooltip ⓘ.
- Giải thích, nguồn số liệu, khoảng ngày, chú thích: đặt trong `title` / ⓘ, không chiếm chỗ trên trang.
- Banner chỉ khi có thứ **chặn** chủ máy (vd switch bị khoá). Cảnh báo không đổi gì cho chủ máy (vd Claude
  Code mới hơn bản đã kiểm chứng) không lên trang; xem bằng `claude-switch doctor`.
- Thông tin kỹ thuật (đường dẫn kho token…) nằm trong "Chi tiết", có nút copy.

## 2. Không bao giờ để trống, không bao giờ số giả
- Đang tải lần đầu: **hình dáng thật, mờ** (vòng đo rỗng có nhãn, ô có nhãn, cột biểu đồ nhạt), dấu "—".
- Có số lần trước: hiện ngay, **làm mờ** + "Số liệu lúc HH:MM · đang cập nhật…", thay khi có số mới.
- Không bao giờ hiện số không do Claude Code báo (luật số 2 trong `AGENTS.md`).
- Thao tác chậm: nút bị khoá + nhãn đang chạy ("Đang gửi…", icon xoay), không bấm trùng được.

## 3. Ngôn ngữ hình ảnh
**Ba giao diện** (plan 08, 11; quyết định 61, 71; "Hải đăng": mục 3.1), chủ máy chọn ở nút "Giao diện" cố định sát góc trên phải màn hình, cùng một chỗ trên mọi trang (quyết định 63),
mỗi giao diện có Theo máy / Sáng / Tối. Mặc định là "Hải đăng" (quyết định 73). Bảng dưới là **"Bầu trời"**. **"Bàn điều khiển"** (mockup gốc redesign-v3, đã gỡ 22/11/2026, còn trong git):
khung nhôm Braun (sáng) / graphite (tối), `.panel` nổi + ốc vít, `.well` lõm, nút là phím vật lý có đế (nhấn lún 2px), đèn LED
cho trạng thái, biển số `.plate`, đồng hồ kim analog cho hạn mức, cột VU cho token, font Space Grotesk / JetBrains Mono / Be
Vietnam Pro (tự lưu, `public/fonts/console/`), trời chỉ trong cửa sổ trời trang chủ và dải mảnh dưới topbar. Token:
`public/console/console-tokens.css`; vật liệu + nút: `console-controls.css`; trang: `public/console/console-home.css`,
`dashboard/console/*.css`.
- **Cùng markup, khác CSS.** Sửa class trong template = sửa cả hai bộ CSS; `npm run test:ui:console` chạy lại mọi kịch bản UI ở
  "Bàn điều khiển". Chỗ markup khác thật đi qua `web/shared/theme-parts.ts` (`byUi({ sky, console, admin })`).
- **Sáng / tối chỉ đọc `:root[data-theme="dark"]`**, không bao giờ `@media (prefers-color-scheme)` (nó bỏ qua lựa chọn của chủ máy).
- Phần tử chỉ một giao diện dùng: `data-only="console"` / `data-only="sky"`; CSS của giao diện kia ẩn nó.
- **Custom property chỉ được giải ở chỗ nó được khai báo**: `--cells: …var(--c)…` đặt trên `.bars` mà `--c` đặt trên `.bar`
  thì `--cells` rỗng, cột VU trống mà không luật layout nào báo. Khai báo biến dẫn xuất ngay trên phần tử có biến gốc.
- **Nút "Giao diện" ở góc màn hình**: bề rộng / vị trí chỉ khai báo một lần (`--corner-key-*` trong `/appearance-picker.css` và
  `/console/console-controls.css`); topbar tự chừa chỗ bằng `calc()` (không số cứng). Thêm thứ gì vào topbar: chạy
  `test/ui/topbar-layout.ui.js` (6 khổ, số liệu dài nhất 100% · 100%, kiểm "một hàng").
- **Popup thả xuống từ một phím = popover** (`popover="auto"` + `popovertarget`, như "Giao diện"): lớp trên cùng, không khung
  nào che / cắt được. Không dùng `absolute` + `overflow` / `z-index` trên khung cha: test (giảm chuyển động) xanh mà trình duyệt
  thật (animation `rise`) cắt mất popup. Thao tác hay hỏng theo animation thì có thêm test `openPage({ motion: true })`.
- Phím của "Bàn điều khiển" giữ quy ước **khung nội dung = một dòng** (`padding` dọc tính từ `--h`, `console-controls.css`):
  đổi cỡ phím thì chỉ đổi `--h` / `padding-inline`, không ghi đè `padding` dọc về 0.

| Thành phần | Quy ước |
|---|---|
| Màu cơ bản | Token trong `public/theme.css` (`--bg`, `--surface`, `--text`, `--muted`, `--accent` đất nung, `--ok`, `--warn`). Tối: `:root[data-theme="dark"]` (chủ máy chọn, hoặc theo Windows) |
| Nền trời | `public/ambient-sky.css` + `web/shared/ambient-sky.ts`: aurora + hạt sáng, màu theo giờ (sáng sớm / ngày / chiều / đêm, `web/shared/time-of-day.ts`). Trang chủ đầy đủ (`HOME_SKY`, `--sky-strength: 1`), trang có số liệu nhẹ hơn (`PAGE_SKY`, `.5`) |
| Bề mặt | Kính mờ `.glass` (nền trong suốt + blur + viền nhạt), bo 18px; khối con bo 12px |
| Nhấn | Gradient accent cho nút chính, vòng đo, cột hôm nay. Accent dành cho hành động chính, không rải khắp nơi |
| Trạng thái | Xanh `--ok` = đang dùng / sẵn sàng; vàng `--warn` = cần chú ý (≥80%, mất kết nối); đỏ = nguy hiểm (≥95%, xoá) |
| Tâm điểm | Mỗi trang một: trang chủ là đồng hồ; trang Accounts là thẻ "Đang dùng cho cả máy" |
| Chữ | Hệ thống (Segoe UI); số dùng `tabular-nums`; tiêu đề ngắn |
| Icon | SVG nét, `stroke="currentColor"`; icon của app là **một file** `public/icons/app.svg` ("Pixel", quyết định 77) cho tab, menu và mọi giao diện, chỉ hiện ở 16 / 32 / 48 px (tự vẽ, không dùng logo Claude chính thức: quy định thương hiệu Anthropic) |

### 3.1 "Hải đăng" (plan 11, 12)
- **Một ý, một khoảnh khắc**: ngọn hải đăng = workspace. Khoá thì đèn tắt; mở khoá thì đèn sáng, tia đèn quét đúng một vòng (3,6 giây). Đổi
  account hoặc sang phút mới: thêm một vòng chậm. Đổi Sáng / Tối: màu mới dâng lên như thuỷ triều. Còn lại chỉ **mặt nước gợn nhẹ** (quyết định 75), trời và đảo đứng yên. Không thêm hiệu ứng khác.
- **Khung giống hệt trên mọi trang**: menu nằm trên nền xanh biển (logo, 4 trang, account đang dùng ở đáy, thu gọn) | **một tờ bo góc** gồm thanh trên và
  trang. Trong tờ không có hộp: các mục ngăn nhau bằng kẻ mảnh. Trang cuộn, khung đứng yên; ≤ 1100px menu chỉ còn icon, điện thoại thành thanh dưới.
  `test/ui/admin-layout.ui.js` so toạ độ khung trên mọi trang.
- **Trang chủ** (`public/admin/home.html`, `web/admin-home/`): biển đầy màn hình, đồng hồ viết trên trời, thẻ nằm trước biển như bến tàu. Chữ trên cảnh đổi màu
  theo độ sáng phía sau (`data-tone`, đo từ chính bức vẽ), không đặt cứng theo Sáng / Tối.
- **Màu**: xanh biển = giao diện, đỏ tín hiệu = hải đăng và chỗ đang đứng (`--acc2`), vàng đèn = ánh sáng (nút chính ở Tối, phím mở khoá). Sáng = trời sớm trong;
  Tối = biển đêm đậm màu, không xám. Token: `public/admin/admin-tokens.css`; nút, ô nhập, popup: `admin-controls.css`, `admin-dialogs.css`; hạn mức, dấu
  trạng thái, khung cảnh: `admin-limits.css` (cùng thư mục, dùng chung với trang chủ); trang: `dashboard/admin/`. Chữ: Be Vietnam Pro, JetBrains Mono.
- **Cảnh** (`web/admin/scene/`): một shader, biên dịch nền; trong lúc đợi hoặc không có WebGL thì hiện bức vẽ lần trước hoặc trời và biển bằng CSS **cùng màu với cảnh** (`first-picture.ts`),
  không bao giờ một màu khác. Lúc nghỉ chỉ vẽ lại nước (~5 ms một khung ở 1920×1080 trên Iris Xe). Mỗi hàm nặng chỉ gọi một chỗ (trình biên dịch D3D chép
  mọi lời gọi: từng làm hình đầu tiên đợi hơn 10 giây). Màu theo giờ là bảng thuần có test (`lighthouse-palette.ts`).
- **Hai ngôn ngữ**: chữ Việt thường dài hơn chữ Anh, bố cục phải đứng được với cả hai (`test/ui/admin-english.ui.js` chạy lại mọi trang bằng tiếng Anh).
- **Bảng trước, biểu đồ sau**: chỉ 2 biểu đồ (lịch sử hạn mức, token 14 ngày). Hàng của bảng là link; nút trên hàng làm đúng việc của nó.
- **Chuyển động**: khối hiện lần lượt khi vào trang, hàng trượt về chỗ mới khi sắp xếp / lọc, thanh và cột mọc lên một lần, khung đứng yên khi
  đổi trang (view transition). Không có gì chạy ở nền.
- Component có host `display: contents` nằm trong cột flex: khối bên trong phải có `flex: none`, nếu không sẽ bị ép đè lên nhau (luật đo 4 đã soi xuyên host).

## 4. Chuyển động
- Có mục đích: hiện dần khi mở trang, vòng đo chạy lên, số đồng hồ trượt, thẻ nghiêng nhẹ theo chuột,
  icon xoay khi đang tải.
- Số liệu đổi (số lần trước → số mới, ↻): số **chạy** từ số cũ sang số mới (1,2 s), vòng đo / thanh / cột
  trượt theo; lần đầu xuất hiện chạy từ 0. Số: `countUp()` (`web/shared/count-up.ts`); vòng đo, thanh: CSS
  transition (animation vào trang dùng fill `backwards` để transition nhận việc sau đó). Khung cuối luôn là số thật.
- Luôn tắt khi Windows bật "giảm chuyển động" (chỉ còn trạng thái cuối).
- Không nhấp nháy gây chú ý trừ trạng thái đang chờ.

## 5. Bố cục
- Một cột `.page`; mọi khối hiển thị nằm trong cột (luật test tự động). Ngoại lệ duy nhất: khối `[data-wide]` (khung
  làm việc của trang project, quyết định 51) được rộng hơn cột, tối đa 1200px, cách mép màn hình ≥ 48px, tâm trùng tâm
  cột (luật 3 của `layout-audit.js`, đã chứng minh đỏ trên bản lỗi); thanh trên cùng vẫn nằm trong cột.
- **Thanh trên cùng giống hệt nhau trên mọi trang quản lý** (Accounts, Projects, trang project…): cùng cột, cùng
  các nút (logo + Trang chủ, nav, chip account, Ctrl K, cài đặt terminal, khoá), cùng vị trí, cùng luật thu gọn khi
  hẹp. Đổi trang hay đổi UI thì nav / header **không được nhảy chỗ**. Làm trang mới hay sửa một trang thì **không
  đổi** thanh này, khung `.page` hay bố cục của các trang khác; muốn đổi chung thì hỏi chủ dự án trước.
- Chạy tốt ở 1920 / 1366 / 768 / 390 px; trên điện thoại các lưới thành một cột.
- Thứ tự trang Accounts: Đang dùng → Token usage → Đang ngốn hạn mức → Account khác → Memory dùng chung.

## 6. Chữ cho người dùng
Tiếng Việt, ngắn, nói việc cần làm ("Kết nối lại và chọn đúng account."). Lỗi nói rõ chuyện gì xảy ra và
làm gì tiếp; không lộ chi tiết kỹ thuật (chi tiết ở log server).

## 7. Checklist UI/UX — bắt buộc trước khi đưa chủ dự án xem (mockup hoặc code)
Rút từ review mockup Projects v1 (18/10/2026). Chủ dự án không muốn phải nhắc lại các lỗi này. Mục ✔ đo được bằng
script/test, còn lại tự kiểm bằng mắt trên ảnh chụp 4 độ rộng, sáng và tối.

| # | Kiểm | Cách đo |
|---|---|---|
| 1 | **Thẳng hàng**: phần tử lặp (thẻ, dòng) cùng cấu trúc; thẻ cùng hàng cao bằng nhau, nút hành động dính đáy và thẳng hàng ngang | ✔ đáy khối nút của các thẻ cùng hàng bằng nhau |
| 2 | **Không rớt dòng**: nút, chip, pill, tab, nav luôn một dòng; thông tin phụ một dòng, cắt bằng … (đường dẫn giữ phần cuối) | ✔ chiều cao / số dòng của chip, nút |
| 3 | **Không chồng nhau, không tràn ngang**: phần tử cùng hàng không đè lên nhau; thanh trên cùng một hàng; không cuộn ngang | ✔ giao nhau của hộp; `scrollWidth` |
| 4 | **Thứ chính ở tầm mắt**: nội dung để thao tác (vd danh sách conversation) nằm trong màn hình đầu ở 1366×768; header/tiêu đề gọn, không chiếm giữa màn hình | ✔ toạ độ khối chính < 40% chiều cao |
| 5 | **Ít chữ**: mỗi thông tin trả lời "chủ máy làm gì với nó"; một dòng thay vì hai; chi tiết để ở màn chi tiết / ⓘ; nhãn ngắn (vd "Lần cuối 16:05", không kèm tiêu đề conversation) | mắt |
| 6 | **Dữ liệu có thật**: mỗi ô dữ liệu trên mockup có dòng trong bảng nguồn dữ liệu của plan (nguồn, phase, chi phí). Không có nguồn hoặc chưa tới phase thì không vẽ | bảng trong plan |
| 7 | **Đồng bộ mọi trang**: cùng token màu, bo góc, chuyển động (`--ease`, thời lượng, `rise` khi vào trang, hover nâng + phát sáng theo chuột); không phát minh hiệu ứng riêng cho một trang | mắt + token |
| 8 | **Mọi trạng thái**: trống, đang tải, lỗi, thư mục mất, rất nhiều dữ liệu, chữ rất dài, điện thoại | ảnh chụp |
| 9 | **Cảm ứng**: nút chính không chỉ hiện khi rê chuột | mắt |
| 10 | **Header không nhảy**: thanh trên cùng (nav, chip, nút) cùng toạ độ trên mọi trang quản lý ở cả 4 độ rộng (§5) | ✔ `test/ui/topbar-layout.ui.js` (Projects ↔ trang project: mọi nút; Accounts: logo + nav) |

Luật đo mới phải được chứng minh **đỏ** trên bản lỗi trước khi tin (như `test/ui/support/layout-audit.js`).

## Đổi vibe sau này
Thêm một giao diện = một bộ CSS (`<link data-ui="…">` trong 4 trang) + một dòng trong `UiTheme` / `UI_THEMES` + một nhánh trong
`theme-parts.ts` nếu cần markup riêng (plan 08 §2.6). "Bầu trời" còn vài màu riêng trong CSS/TS của trang (vòng đo).
