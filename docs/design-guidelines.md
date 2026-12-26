# Design guidelines ("vibe" của dự án)

Mẫu mặc định: **`mockups/admin-refresh-v1/v4/` = giao diện "Hải đăng"** (quyết định 73, thay da của "Quản trị" #71–72), đã chạy trong app
(mục 3.1); icon của app: `public/icons/app.svg` (quyết định 77). Đây là giao diện duy nhất của app (quyết định 79).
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
**Yên tĩnh, có chiều sâu, đáng tin.** Biển và ngọn hải đăng theo giờ trong ngày, một tâm điểm rõ ràng mỗi trang, một khoảnh khắc
động có nghĩa. Giống một không gian làm việc cá nhân, không giống bảng quản trị doanh nghiệp.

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
- **Sáng / tối chỉ đọc `:root[data-theme="dark"]`**, không bao giờ `@media (prefers-color-scheme)` (nó bỏ qua lựa chọn của chủ máy).
- **Custom property chỉ được giải ở chỗ nó được khai báo**: biến dẫn xuất phải khai báo ngay trên phần tử có biến gốc, nếu không nó rỗng mà
  không luật layout nào báo.
- **Icon**: SVG nét, `stroke="currentColor"` (`web/manage/admin-icons.ts`). Icon của app là **một file** `public/icons/app.svg` ("Pixel", quyết định 77), chỉ hiện ở
  16 / 32 / 48 px; tự vẽ, không dùng logo Claude chính thức (quy định thương hiệu Anthropic).

### 3.1 "Hải đăng" (plan 11, 12)
- **Một ý, một khoảnh khắc**: ngọn hải đăng = workspace. Khoá thì đèn tắt; mở khoá thì đèn sáng, tia đèn quét đúng một vòng (3,6 giây). Đổi
  account hoặc sang phút mới: thêm một vòng chậm. Đổi Sáng / Tối: màu mới dâng lên như thuỷ triều. Còn lại chỉ **mặt nước gợn nhẹ** (quyết định 75), trời và đảo đứng yên, và **cảnh theo mùa / lễ** (quyết định 80, 81,
  plan 13): tuyết, cánh hoa, lá, lồng đèn. Trang chủ: không che chữ của nút và thẻ. Trang quản lý: rơi sau chữ và bảng số, chỉ đọng trên phần tử có `data-ledge`. Không cản cú bấm. Gói cảnh không có CSS riêng, màu giao diện của nó suy ra từ vài màu gốc. Không thêm hiệu ứng khác.
- **Khung giống hệt trên mọi trang**: menu nằm trên nền xanh biển (logo, 4 trang, account đang dùng ở đáy, thu gọn) | **một tờ bo góc** gồm thanh trên và
  trang. Trong tờ không có hộp: các mục ngăn nhau bằng kẻ mảnh. Trang cuộn, khung đứng yên; ≤ 1100px menu chỉ còn icon, điện thoại thành thanh dưới.
  `test/ui/layout.ui.js` so toạ độ khung trên mọi trang.
- **Trang chủ** (`public/home.html`, `web/home/`): biển đầy màn hình, đồng hồ viết trên trời, thẻ nằm trước biển như bến tàu. Chữ trên cảnh đổi màu
  theo độ sáng phía sau (`data-tone`, đo từ chính bức vẽ), không đặt cứng theo Sáng / Tối.
- **Màu** (gốc, khi không chọn cảnh nào; mùa / lễ thay sắc độ của các token này, quyết định 83, `web/scenery/colours/`: code chỉ dùng token, không viết mã màu): xanh biển = giao diện, đỏ tín hiệu = hải đăng và chỗ đang đứng (`--acc2`), vàng đèn = ánh sáng (nút chính ở Tối, phím mở khoá). Sáng = trời sớm trong;
  Tối = biển đêm đậm màu, không xám. Token: `public/styles/tokens.css`; nút, ô nhập, popup, hạn mức,
  khung cảnh: `public/styles/` (dùng chung với trang chủ); khung và từng trang: `dashboard/styles/`. Chữ: Be Vietnam Pro, JetBrains Mono.
- **Cảnh** (`web/scene/`): một shader, biên dịch nền; trong lúc đợi hoặc không có WebGL thì hiện bức vẽ lần trước hoặc trời và biển bằng CSS **cùng màu với cảnh** (`first-picture.ts`),
  không bao giờ một màu khác. **Không vật nào bị mép khung cắt dở** (chóp hải đăng, trăng, bờ đảo) ở mọi khổ: `test/unit/web/lighthouse-frame.test.ts` tính từ chính hình trong shader; đổi camera thì tăng số trong `first-picture.ts`. Lúc nghỉ chỉ vẽ lại nước (~5 ms một khung ở 1920×1080 trên Iris Xe). Mỗi hàm nặng chỉ gọi một chỗ (trình biên dịch D3D chép
  mọi lời gọi: từng làm hình đầu tiên đợi hơn 10 giây). Màu theo giờ là bảng thuần có test (`lighthouse-palette.ts`).
- **Hai ngôn ngữ**: chữ Việt thường dài hơn chữ Anh, bố cục phải đứng được với cả hai (`test/ui/english.ui.js` chạy lại mọi trang bằng tiếng Anh).
- **Bảng trước, biểu đồ sau**: chỉ 2 biểu đồ (lịch sử hạn mức, token 14 ngày). Hàng của bảng là link; nút trên hàng làm đúng việc của nó.
- **Chuyển động**: khối hiện lần lượt khi vào trang, hàng trượt về chỗ mới khi sắp xếp / lọc, thanh và cột mọc lên một lần, khung đứng yên khi
  đổi trang (view transition). Không có gì chạy ở nền.
- Component có host `display: contents` nằm trong cột flex: khối bên trong phải có `flex: none`, nếu không sẽ bị ép đè lên nhau (luật đo 4 đã soi xuyên host).

### 3.2 Landing page (plan 17)
Mẫu: `mockups/landing-page-v1/v1/`. Dùng token, cảnh và component của app; riêng nó được có chữ lớn và cảnh đầy màn. Hiệu ứng ở khung riêng, chạy
một lần khi tới rồi nghỉ, tia đèn nghỉ ở phía không có chữ (`REST` trong `web/landing/scene/stands.ts`). Khung mới hoặc camera mới: thêm vào
`test/unit/web/landing-scene.test.ts` để đảo và tháp không bị cắt.
**Màn mở đầu "Cập đảo trong đêm"** (quyết định 101, mẫu `mockups/landing-reveal-v1/v6/`): biển đêm, tháp nhỏ ở chân trời, tiến lại gần trong lúc trời sáng dần, đèn bật rồi tia quét
một vòng. Số liệu ở `web/landing/scene/approach.ts`: lần đầu 4,5 giây, xem lại trong cùng tab 2,5 giây. Lúc chờ là biển vẽ thật (`approach-shaders.ts`), nền CSS phía sau chỉ có trời và nước
(`plain-sea.ts`): **không bao giờ đặt ảnh có hải đăng sau cảnh**, ảnh đó chỉ cho máy không script / không WebGL. Đổi quãng đường: `test/unit/web/landing-approach.test.ts` giữ tháp, đảo, trăng trọn khung.
Chiều cao thật của cửa sổ thấp hơn màn hình nhiều (chủ dự án: 1382 × 637, đã trừ tab, địa chỉ, bookmark và phóng to): mỗi cảnh phải trọn trong một khung hình
trên danh sách cỡ cửa sổ của `test/ui/landing.ui.js`.

## 4. Chuyển động
- Có mục đích: hiện dần khi mở trang, thanh đo chạy lên, số đồng hồ trượt, icon xoay khi đang tải. Khung (menu, thanh trên) không có hiệu ứng.
- Số liệu đổi (số lần trước → số mới, ↻): số **chạy** từ số cũ sang số mới (1,2 s), thanh / cột
  trượt theo; lần đầu xuất hiện chạy từ 0. Số: `countUp()` (`web/shared/count-up.ts`); thanh: CSS
  transition (animation vào trang dùng fill `backwards` để transition nhận việc sau đó). Khung cuối luôn là số thật.
- Luôn tắt khi Windows bật "giảm chuyển động" (chỉ còn trạng thái cuối).
- Không nhấp nháy gây chú ý trừ trạng thái đang chờ.

## 5. Bố cục
- **Menu và thanh trên giống hệt nhau trên mọi trang quản lý**: cùng các phím, cùng vị trí, cùng luật thu gọn khi hẹp. Bấm menu thì khung
  **không vẽ lại, không nhảy chỗ** (quyết định 76). Làm trang mới hay sửa một trang thì **không đổi** khung hay bố cục của các trang khác;
  muốn đổi chung thì hỏi chủ dự án trước.
- Chạy tốt ở 1920 / 1366 / 768 / 390 px; trên điện thoại các lưới thành một cột.

## 6. Chữ cho người dùng
Tiếng Anh và tiếng Việt, ngắn, nói việc cần làm ("Kết nối lại và chọn đúng account."). Lỗi nói rõ chuyện gì xảy ra và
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
| 7 | **Đồng bộ mọi trang**: cùng token màu, bo góc, chuyển động (`--ease`, thời lượng, `data-in` khi vào trang); không phát minh hiệu ứng riêng cho một trang | mắt + token |
| 8 | **Mọi trạng thái**: trống, đang tải, lỗi, thư mục mất, rất nhiều dữ liệu, chữ rất dài, điện thoại | ảnh chụp |
| 9 | **Cảm ứng**: nút chính không chỉ hiện khi rê chuột | mắt |
| 10 | **Header không nhảy**: thanh trên cùng (nav, chip, nút) cùng toạ độ trên mọi trang quản lý ở cả 4 độ rộng (§5) | ✔ `test/ui/layout.ui.js`, `test/ui/actions.ui.js` |

Luật đo mới phải được chứng minh **đỏ** trên bản lỗi trước khi tin (như `test/ui/support/layout-audit.js`).

## Đổi vibe sau này
Màu, chữ, bo góc nằm ở `public/styles/tokens.css`. App chỉ giữ **một** giao diện (quyết định 79): vibe mới = mockup, chủ dự án chọn, rồi thay tại chỗ.
