# Plan 12 — Giao diện "Hải đăng" (mockup v4) và hai ngôn ngữ

> Trạng thái: **đã xong, chờ chủ dự án review trên app thật** (25/12/2026). Quyết định 73, 74.

## 0. Phạm vi
Chủ dự án chọn mockup `mockups/admin-refresh-v1/v4/`: "apply toàn diện vào app real, đây là theme mặc định, ngôn ngữ mặc định cũng là EN".

| | |
|---|---|
| Cách ghép | **Thay da và bố cục của giao diện "Quản trị"** (`ui = admin`, đã là mặc định: quyết định 72), không thêm giao diện thứ tư. Tên mới: "Hải đăng" / "Lighthouse". Hai giao diện cũ giữ nguyên |
| Trang chủ | Riêng cho giao diện này: biển, hải đăng, giờ. **Mở khoá xong ở lại trang chủ** và hiện account đang dùng, account khác, conversation gần đây (như mockup). Bấm Claude Management / Projects / Usage khi khoá: mở khoá rồi vào thẳng trang đó, như cũ |
| Ngôn ngữ | Cài đặt mới `language` (`en` mặc định, `vi`), áp cho **mọi giao diện**, câu lỗi của server, chữ cố định trong HTML. Chọn ở phím EN / VI và popup "Giao diện" |
| Không dịch | Chữ của Claude Code (gợi ý `/usage`, nguyên văn lỗi), tên project / conversation; **CLI `claude-switch` và console của server vẫn tiếng Việt** |

**Ngoài phạm vi**: luật nghiệp vụ, switch, token, DB (bảng `settings` đã là key / value, không cần migration).

## 1. Claude Code
Không đọc thêm gì. Trang chủ dùng đúng các API đã có (account, `/usage`, conversation).

## 2. Kiến trúc
- **Domain**: `Settings.language`. **i18n server**: bảng lỗi EN và VI cùng một kiểu (`MessageTable`): thiếu một câu là không biên dịch được.
- **HTML**: server ghi `<html lang>` và chọn chữ trong `{{English|Tiếng Việt}}` (`src/interfaces/http/appearance-html.ts`): không nháy chữ khi mở trang.
- **Web**: `tr(en, vi)` (`web/shared/i18n.ts`), hai câu nằm cạnh nhau ngay chỗ dùng; đổi ngôn ngữ = lưu rồi tải lại, như đổi giao diện.
- **Trang chủ khoá**: chưa có phiên nên không lưu được; phím EN / VI, sáng / tối tải lại trang với `/?language=…&mode=…`, server chỉ nhận giá trị hợp lệ và chỉ
  cho trang này; mở khoá xong thì lưu.
- **Cảnh**: `web/admin/scene/`: `<lighthouse-scene>` (WebGL, không thư viện), vẽ cả cảnh khi có chuyện (vào trang, mở khoá, đổi account, sang phút mới), còn lại chỉ mặt nước gợn (quyết định 75). Shader biên dịch nền,
  không có WebGL thì còn nền trời CSS. Màu mực trên cảnh tự đổi theo độ sáng phía sau chữ.
- **Trang chủ**: `public/admin/home.html` + `web/admin-home/`; dùng lại store, lệnh account, popup (đổi account ngay tại trang chủ). Trước khi mở khoá không gọi API nào có dữ liệu.

## 3. Ma trận hành vi ↔ test
| # | Hành vi | Test |
|---|---|---|
| 1 | `language`: mặc định `en`, chỉ nhận `en` / `vi`, giá trị cũ hỏng thì về mặc định | `test/unit/domain/appearance-settings.test.ts` |
| 2 | HTML mang ngôn ngữ đã chọn, không còn `{{…}}`; trang chủ khoá nhận `?language` / `?mode` hợp lệ | `test/unit/http/appearance-html.test.ts`, `test/characterization/languages.test.js` |
| 3 | Lỗi và cảnh báo tương thích theo ngôn ngữ; mọi mã lỗi có đủ hai câu | `test/unit/errors/domain-error-and-messages.test.ts`, `test/characterization/languages.test.js` |
| 4 | Không chữ tiếng Việt nào trong `web/` nằm ngoài `tr()`; HTML có đủ hai bản | `test/unit/project/ui-languages.test.ts` |
| 5 | Các cách viết ngày, hạn mức, số lượt bằng tiếng Anh | `test/unit/web/english-wording.test.ts` |
| 6 | Trời, biển theo giờ: bảng màu, vòng qua nửa đêm; bảng tối luôn tối | `test/unit/web/lighthouse-palette.test.ts` |
| 7 | Trang chủ khoá: không gọi API dữ liệu, không lộ account; phím ngôn ngữ / màu | `test/ui/admin-home.ui.js` |
| 8 | Mở khoá: ở lại trang chủ, hiện dữ liệu; mở Claude, đổi account, mở conversation, khoá lại | `test/ui/admin-home.ui.js` |
| 9 | Mọi trang × 4 khổ × sáng / tối, khung đứng yên, mọi trạng thái cũ | `test/ui/admin-layout.ui.js`, `test/ui/admin-states.ui.js`, `test/ui/admin-actions.ui.js` |
| 10 | Mọi trang bằng tiếng Anh × 4 khổ: không vỡ, không sót tiếng Việt | `test/ui/admin-english.ui.js` |
| 11 | Hai giao diện cũ: bằng tiếng Việt không đổi, bằng tiếng Anh không vỡ | mọi `test/ui/*.ui.js` cũ, `test/ui/english-layout.ui.js` (cả hai giao diện) |
| 12 | Nước trôi đều, không giật, chạy cả ngày không trôi quá xa | `test/unit/web/sea-drift.test.ts` |
| 13 | Lúc cảnh chưa sẵn sàng: màu của giờ đó; lần sau là bức vẽ lần trước | `test/ui/admin-home.ui.js` |
| 14 | Bấm menu: chỉ nội dung đổi, khung không vẽ lại; địa chỉ, Back / Forward, F5, Ctrl + bấm vẫn đúng | `test/ui/admin-actions.ui.js` |
| 15 | Đồng hồ: chữ số không bị cắt, nằm giữa ô | `test/ui/admin-home.ui.js` |

## 4. Khác dự kiến
- Popup và hạn mức chuyển CSS từ `dashboard/admin/` sang `public/admin/`: trang chủ (công khai) dùng chung, mà `/manage/` cần phiên.
- Hạn mức thứ ba trở đi (vd Opus) trên khối "đang dùng" ở Tổng quan là một dòng mảnh: mockup chỉ vẽ hai hạn mức.
- Font "Public Sans" (`public/fonts/admin/`) app không dùng nữa; giữ file vì mockup v15 còn dùng.
- Trên điện thoại, thanh trên của trang quản lý bỏ phím EN / VI và ☀ / ☾ cho vừa một hàng; cả hai có trong popup "Giao diện".
