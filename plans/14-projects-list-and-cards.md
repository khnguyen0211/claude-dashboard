# Plan 14 — Trang Projects: danh sách hoặc thẻ, gọn khi nhiều project

> Trạng thái: **đã xong, chờ chủ dự án review trên app thật** (25/12/2026). Quyết định 84.

## 0. Vấn đề và phạm vi
Chủ dự án thích bảng nhóm theo project, hỏi có nặng khi dữ liệu lớn không, và muốn có hai cách trình bày để chuyển qua lại.

Đo (dữ liệu giả, máy của chủ dự án): 60 project × 70 conversation mở trong 1,3 giây, bấm sắp xếp / gập dưới 45 ms. Nặng chưa phải vấn đề, **trang dài** mới là: 210 conversation đã
khoảng 8 màn hình. Vì vậy không chia trang (một project bị cắt đôi), mà hiện ít hơn cho mỗi project.

## 1. Thiết kế
- **Nút chuyển** (`data-view`) hai nửa, nửa đang chọn có dấu ✓: danh sách (mặc định) hoặc thẻ. Bộ lọc, tìm kiếm, trạng thái dùng chung.
- **Danh sách**: mỗi nhóm hiện 5 dòng đầu theo thứ tự đang sắp, cộng mọi conversation đang chạy (đang lọc hoặc tìm: 10); còn đúng một dòng thì hiện luôn. Đầu nhóm dính dưới hàng tiêu đề cột khi cuộn.
- **Thẻ**: tên, số conversation, lần cuối dùng, 3 conversation (đang chạy trước, rồi mới nhất; đang lọc: 6), ▷ tiếp tục trong terminal, "Thêm N" sang trang project.
- **Hai cấp dễ phân biệt**: hàng project là một dải nền có biểu tượng chữ cái mang màu riêng của project (như ở Ctrl K) và tên lớn; conversation là chữ thường, lùi vào trong (đang chạy: đậm hơn).
- **Project yên ắng** = không ai làm việc quá 14 ngày (theo thư mục hoặc conversation mới nhất): danh sách thì gập sẵn, có ghi lần cuối dùng; thẻ thì nhỏ, nằm dưới tiêu đề riêng.
  Không bao giờ yên ắng: đã ghim, đang chạy, chưa dùng lần nào, mất thư mục, lỗi tải. Đang lọc hoặc tìm thì không tự gập.
- **Nhớ theo trình duyệt** (`localStorage`, như menu thu gọn): cách xem và những project chủ dự án tự gập / mở. Chỉ có mã project.

Luật thuần: `web/admin/sessions-view.ts` (`isQuiet`, `firstRows`, `cardRows`). Vẽ: `web/admin/components/project-group.ts`, `web/admin/components/project-card.ts` (dùng chung nút và ghi chú).

**Chưa làm**: server vẫn trả cả danh sách của mỗi project. Tải dần chỉ đáng làm khi có trên khoảng 5.000 conversation.

## 2. Ma trận hành vi ↔ test
| # | Hành vi | Test |
|---|---|---|
| 1 | Yên ắng khi quá 14 ngày, theo thư mục hoặc conversation mới nhất | `test/unit/web/admin-sessions-view.test.ts` |
| 2 | Những trường hợp không bao giờ yên ắng | `test/unit/web/admin-sessions-view.test.ts` |
| 3 | 5 dòng đầu + mọi dòng đang chạy; không bao giờ "xem thêm 1"; thẻ bắt đầu bằng cái đang chạy | `test/unit/web/admin-sessions-view.test.ts` |
| 4 | Danh sách và thẻ × Sáng / Tối × 4 khổ không vỡ | `test/ui/projects-view.ui.js` |
| 5 | Project yên ắng gập sẵn, mở ra thì nhớ sau khi tải lại; tìm kiếm vẫn thấy | `test/ui/projects-view.ui.js` |
| 6 | Thẻ: nhớ lựa chọn, lọc, tìm, tiếp tục trong terminal, mở conversation | `test/ui/projects-view.ui.js` |
| 7 | Đầu nhóm dính dưới tiêu đề cột khi cuộn | `test/ui/projects-view.ui.js` |
| 8 | Tìm, lọc, sắp xếp, gập, xem thêm trong danh sách như trước | `test/ui/actions.ui.js` |
