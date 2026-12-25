# Plan 13 — Cảnh theo mùa và lễ

> Trạng thái: **đã xong, chờ chủ dự án review trên app thật** (25/12/2026). Quyết định 80 (bốn mùa), 81 (gói cảnh + trang quản lý).

## 0. Phạm vi
Chủ dự án thấy claude.ai có tuyết rơi dịp Giáng sinh, muốn có hiệu ứng tương tự cho bốn mùa và các lễ lớn (Trung thu, Noel), cả trong trang quản lý;
đổi qua lại phải mượt, thêm một lễ không phải làm lại từ đầu hay sửa CSS.

Hiệu ứng của Claude (đọc từ ảnh chụp, không có tài liệu công khai): hạt tuyết thưa, tuyết đọng trên mép khung và ở chân trang, rê chuột thì tung ra,
một phím bông tuyết ở góc để tắt.

| Gói (`web/scenery/packs/`) | Khi nào ("Tự động") | Cảnh | Trong không khí |
|---|---|---|---|
| `spring` | tháng 3–5 | Cây hồng, cỏ có hoa | Cánh hoa, nằm lại trên nút |
| `summer` | tháng 6–8 | Cây xanh | Sáng: hạt bồ công anh, hải âu. Tối: đom đóm |
| `autumn` | tháng 9–11 | Cây cam đỏ, cỏ úa | Lá, nằm lại trên nút |
| `winter` | tháng 12–2 | Đảo, mái nhà, cây phủ tuyết | Tuyết, đọng dần, chuột quét được |
| `tet` | 28 tháng Chạp – mồng 5 âm lịch | Mai vàng, đèn đỏ vàng trên tháp | Hoa mai, hoa đào, nằm lại trên nút. Tối: pháo hoa xa ngoài biển |
| `valentine` | 10–14/2 (trùng Tết thì Tết thắng) | Hoàng hôn hồng, cây hồng | Tim, nằm lại trên nút; đôi hải âu ngồi trên nút |
| `mid-autumn` | 10–16 tháng 8 âm lịch | Mùa thu + trăng lớn, đèn vàng cam trên tháp | Lồng đèn tròn, đèn ông sao bay lên |
| `halloween` | 25–31/10 | Chiều cam tím, trăng lớn, đèn cam tím | Dơi; quả bí ngô trên nút nhìn theo chuột |
| `christmas` | 10/12–6/1 | Mùa đông + đèn màu trên tháp | Tuyết |

## 1. Kiến trúc: gói cảnh ↔ máy chạy ↔ trang
| Phần | Biết gì | Không biết gì |
|---|---|---|
| **Gói** `web/scenery/packs/*.ts` | Chỉ là dữ liệu theo hợp đồng `web/scenery/scenery.ts`: mã, tên, biểu tượng, ngày, màu cảnh, thứ rơi | Trang, CSS, cách vẽ |
| **Danh sách** `web/scenery/registry.ts` | Các gói; lễ đứng trước mùa | |
| **Máy chạy** `web/scenery/weather/`, `sprites/`, `company/`, `web/admin/scene/scenery-look.ts` | Vẽ mọi gói từ dữ liệu, hoà gói cũ vào gói mới | Tên một mùa / lễ nào |
| **Trang** | Chỗ được đọng: `data-ledge` (giá trị = cao nhất bao nhiêu px), `data-ledges` (các nút chính bên trong), `data-perch` (chỗ đậu); `<scenery-weather place="scene \| sheet">` | Đang là mùa nào |
| **Server** | Mã gói đã chọn (cài đặt `scenery`), ghi vào `<html data-scenery>` | Có những gói nào |

- Đổi cảnh: ai hiển thị thì theo dõi `data-scenery`, không tải lại trang. Cảnh trộn hai bộ giá trị trong 1,8 giây (tuyết phủ dần); không khí cũ mờ đi trong khi cái mới tới
  (`weather-layer.ts`: mỗi gói một lớp). Nửa đêm "Tự động" sang mùa khác cũng đi đường này.
- Trang quản lý (`place="sheet"`): thứ rơi nằm **sau** chữ và bảng, ít hơn, hạt càng to càng nhạt; tuyết đọng ở mép khung, mục menu đang chọn, nút chính, chân cửa sổ.
- Ranh giới được máy kiểm: `test/unit/project/scenery-boundary.test.ts` (không trang, CSS, máy chạy hay server nào gọi tên một mùa) và luật `scenery-packs-are-data` của dependency-cruiser.
- Dừng khi ẩn tab; "giảm chuyển động" thì chỉ còn một bức tĩnh.

**Thêm một lễ**: xem `docs/code-standards.md`, mục "Adding things".

**Màu của cả giao diện** (quyết định 83; `web/scenery/colours/`):
- Gói khai báo vài màu gốc cho Sáng và Tối (`page`: nền, nút chính, chỗ đang đứng, thanh số liệu, phím mở khoá). `page-colours.ts` suy ra mọi token của `public/styles/tokens.css`:
  lấy **sắc độ** của gói, **giữ nguyên độ chói** của token gốc, nên tương phản chữ không đổi.
- Màu có nghĩa (cảnh báo, lỗi, đang chạy) không gói nào đụng tới. Gói có nút đỏ, cam, vàng phải khai báo màu thanh số liệu riêng, để con số bình thường không giống cảnh báo.
- `dress-page.ts` chạy trong `appearance-boot.js`, trước khung hình đầu; đổi gói thì màu chuyển dần 1,4 giây cùng lúc với cảnh (trang trên 3.000 phần tử: mờ dần một lần, vì mỗi bước chuyển phải tính lại cả trang). "Không" = màu gốc xanh biển.
- Trời, biển trong hình ngả theo cùng tông (`scene.air`, theme Tối: `scene.evening`), giờ trong ngày vẫn nhận ra được.

## 2. Ma trận hành vi ↔ test
| # | Hành vi | Test |
|---|---|---|
| 1 | "Tự động" = mùa theo tháng, lễ trong những ngày của nó (kể cả âm lịch, qua năm mới); ngày nào cũng có cảnh | `test/unit/web/scenery.test.ts` |
| 2 | Lựa chọn thắng ngày; `off` = không; gói không còn = tự động | `test/unit/web/scenery.test.ts` |
| 3 | Theme Tối vẫn tối ở mọi gói, mọi giờ; không cảnh = đảo cũ; trộn hai cảnh | `test/unit/web/scenery.test.ts` |
| 4 | Tuyết lớn dần tới giới hạn, tròn ở hai đầu, quét được, đổi cỡ giữ tuyết | `test/unit/web/snow-pile.test.ts` |
| 5 | `scenery` lưu, đọc, giá trị lạ bị từ chối; `<html data-scenery>`; `?scenery=` khi khoá; lựa chọn `season` cũ được giữ | `test/unit/domain/appearance-settings.test.ts`, `test/unit/http/appearance-html.test.ts`, `test/unit/persistence/conversation-stores.test.ts` |
| 6 | Mọi gói × khoá / mở × 4 khổ, giảm chuyển động: trang chủ không vỡ, vẫn có tuyết đọng | `test/ui/scenery.ui.js` |
| 7 | Phím cảnh: đổi ngay, lưu sau khi mở khoá, `off` thì tan hết; tuyết không cản cú bấm | `test/ui/scenery.ui.js` |
| 8 | Tuyết đọng, chuột quét sạch; từ cảnh này sang cảnh khác không sót lại gì | `test/ui/scenery.ui.js` |
| 9 | Mọi gói giữ đúng hợp đồng; thêm gói = thêm một object | `test/unit/web/scenery.test.ts` |
| 10 | Không ai ngoài gói và danh sách gọi tên một mùa / lễ | `test/unit/project/scenery-boundary.test.ts` |
| 11 | Bốn trang quản lý × 4 khổ có tuyết: không vỡ, thứ rơi nằm sau nội dung, tuyết theo mục menu đang chọn, phím lưu | `test/ui/scenery-manage.ui.js` |
| 12 | Trang một project có cùng phím, cùng không khí | `test/ui/scenery-manage.ui.js` |
| 13 | "Giảm chuyển động": bố cục dịch thì tuyết đi theo nút | `test/ui/scenery-manage.ui.js` |
| 14 | Bí ngô, đôi hải âu ngồi trên nút mở khoá cả khi giảm chuyển động | `test/ui/scenery.ui.js` |
| 16 | Màu gốc trong code = `tokens.css`; mọi gói, Sáng và Tối, giữ tương phản chữ của thiết kế gốc | `test/unit/web/page-colours.test.ts` |
| 17 | Thanh số liệu bình thường không giống cảnh báo / lỗi; hai màu đó không đổi theo gói | `test/unit/web/page-colours.test.ts` |
| 18 | Cả trang mang màu của gói từ khung hình đầu, đổi không tải lại, "Không" về màu gốc | `test/ui/scenery-manage.ui.js` |
| 15 | Tết theo âm lịch, thắng Valentine khi trùng; Halloween | `test/unit/web/scenery.test.ts` |

## 3. Đo
Iris Xe. Trang chủ 1920×1080: nước 5,4 ms một khung, không đổi so với trước. Trang quản lý 1920×1080: 0,4–0,6 ms script một khung, tắt thì không chạy gì. Lúc cảnh đang đổi: 7 ms một khung ở 1280×720. Lần đầu tiên mở trên một trình duyệt, card đồ
hoạ dựng cảnh khoảng 2,4 giây (trước 1,6); trong lúc đó là nền trời cùng màu, các lần sau có ngay.
