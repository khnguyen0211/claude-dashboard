# Plan 13 — Bốn mùa ở cảnh hải đăng

> Trạng thái: **đã xong, chờ chủ dự án review trên app thật** (25/12/2026). Quyết định 80.

## 0. Phạm vi
Chủ dự án thấy claude.ai có tuyết rơi dịp Giáng sinh, muốn trang chủ có hiệu ứng tương tự cho cả bốn mùa.

Hiệu ứng của Claude (đọc từ ảnh chụp, không có tài liệu công khai): hạt tuyết thưa, tuyết đọng thành đống trên mép khung và ở chân trang, rê chuột
thì tung ra, một phím bông tuyết ở góc để tắt. **Khác biệt của mình**: chính cảnh đổi theo mùa, hạt rơi chỉ là lớp phủ; tuyết không bao giờ che chữ.

| Mùa | Cảnh | Trước cảnh |
|---|---|---|
| Xuân (3–5) | Cây hồng, cỏ non có hoa | Cánh hoa bay, nằm lại trên nút |
| Hạ (6–8) | Cây xanh, trời xanh hơn | Ngày: hạt bồ công anh, hải âu (một con đậu trên nút, thấy chuột thì bay). Đêm: đom đóm |
| Thu (9–11) | Cây cam đỏ, cỏ úa, trời ngả vàng | Lá rơi, nằm lại trên nút |
| Đông (12–2) | Đảo, mái nhà, cây phủ tuyết; 10/12–6/1 hải đăng quấn đèn màu | Tuyết rơi, đọng dần trên nút và thẻ, chuột quét được |

**Ngoài phạm vi**: trang quản lý chỉ có cảnh đổi mùa (khối hải đăng ở Tổng quan), không có gì rơi trước bảng số liệu.

## 1. Kiến trúc
- Cài đặt `season` (`auto` mặc định | bốn mùa | `off`) đi cùng đường với `mode`, `language`: server ghi `<html data-season>`, trang chủ đang khoá dùng `/?season=…`.
- `web/shared/season.ts` (mùa theo tháng, thuần), `web/shared/season-key.ts` (`<season-key>`, popover).
- Cảnh: `web/admin/scene/season-look.ts` (màu và giá trị của mùa, thuần), cây + tuyết + đèn trong `lighthouse-shader.ts`; `scene-uniforms.ts` gom mọi giá trị của một khoảnh khắc.
- Lớp trước cảnh: `web/home/weather/` (`<season-weather>`, một canvas 2D, `pointer-events: none`): `falling` (chuyển động), `snow-pile` (độ cao tuyết, thuần), `ledges` (mép nút, thẻ),
  `gulls`, `sprites`. Dừng khi ẩn tab; "giảm chuyển động" thì chỉ còn một bức tĩnh.

## 2. Ma trận hành vi ↔ test
| # | Hành vi | Test |
|---|---|---|
| 1 | Mùa theo tháng, lựa chọn thắng, `off` = không mùa; server và trang cùng danh sách | `test/unit/web/season.test.ts` |
| 2 | Đèn màu chỉ 10/12–6/1 và chỉ mùa đông | `test/unit/web/season.test.ts` |
| 3 | Theme Tối vẫn tối ở mọi mùa, mọi giờ; không mùa = cảnh cũ | `test/unit/web/season.test.ts` |
| 4 | Tuyết lớn dần tới giới hạn, tròn ở hai đầu, quét được, đổi cỡ giữ tuyết | `test/unit/web/snow-pile.test.ts` |
| 5 | `season` lưu, đọc, giá trị lạ bị từ chối; `<html data-season>`; `?season=` khi khoá | `test/unit/domain/appearance-settings.test.ts`, `test/unit/http/appearance-html.test.ts` |
| 6 | Bốn mùa × khoá / mở × 4 khổ, giảm chuyển động: bố cục không vỡ, vẫn có tuyết đọng | `test/ui/home.ui.js` |
| 7 | Phím mùa: đổi ngay, lưu sau khi mở khoá, `off` thì không vẽ gì; tuyết không cản cú bấm | `test/ui/home.ui.js` |
| 8 | Tuyết rơi thật, chuột quét sạch mép nút | `test/ui/home.ui.js` |

## 3. Đo
Iris Xe, 1920×1080: nước 5,4 ms một khung (không đổi so với trước), lớp thời tiết 0,6 ms script một khung. Lần đầu tiên mở trên một trình duyệt, card đồ hoạ
dựng cảnh lâu hơn (khoảng 2,4 giây, trước 1,6); trong lúc đó là nền trời cùng màu. Các lần sau có ngay.
