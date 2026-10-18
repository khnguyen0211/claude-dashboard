# Design guidelines ("vibe" của dự án)

Mẫu đã duyệt: `mockups/account-management-v1.html` (mở trực tiếp bằng trình duyệt). Khi thiết kế mới,
làm mockup trước, chủ dự án duyệt rồi mới code.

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
| Thành phần | Quy ước |
|---|---|
| Màu cơ bản | Token trong `public/theme.css` (`--bg`, `--surface`, `--text`, `--muted`, `--accent` đất nung, `--ok`, `--warn`). Sáng/tối theo cài đặt Windows |
| Nền trời | `public/ambient-sky.css` + `web/shared/ambient-sky.ts`: aurora + hạt sáng, màu theo giờ (sáng sớm / ngày / chiều / đêm, `web/shared/time-of-day.ts`). Trang chủ đầy đủ (`HOME_SKY`, `--sky-strength: 1`), trang có số liệu nhẹ hơn (`PAGE_SKY`, `.5`) |
| Bề mặt | Kính mờ `.glass` (nền trong suốt + blur + viền nhạt), bo 18px; khối con bo 12px |
| Nhấn | Gradient accent cho nút chính, vòng đo, cột hôm nay. Accent dành cho hành động chính, không rải khắp nơi |
| Trạng thái | Xanh `--ok` = đang dùng / sẵn sàng; vàng `--warn` = cần chú ý (≥80%, mất kết nối); đỏ = nguy hiểm (≥95%, xoá) |
| Tâm điểm | Mỗi trang một: trang chủ là đồng hồ; trang Accounts là thẻ "Đang dùng cho cả máy" |
| Chữ | Hệ thống (Segoe UI); số dùng `tabular-nums`; tiêu đề ngắn, tiếng Việt có dấu |
| Icon | SVG nét, `stroke="currentColor"`; favicon riêng từng trang trong `public/icons/` (tự vẽ, không dùng logo Claude chính thức: quy định thương hiệu Anthropic) |

## 4. Chuyển động
- Có mục đích: hiện dần khi mở trang, vòng đo chạy lên, số đồng hồ trượt, thẻ nghiêng nhẹ theo chuột,
  icon xoay khi đang tải.
- Số liệu đổi (số lần trước → số mới, ↻): số **chạy** từ số cũ sang số mới (1,2 s), vòng đo / thanh / cột
  trượt theo; lần đầu xuất hiện chạy từ 0. Số: `countUp()` (`web/shared/count-up.ts`); vòng đo, thanh: CSS
  transition (animation vào trang dùng fill `backwards` để transition nhận việc sau đó). Khung cuối luôn là số thật.
- Luôn tắt khi Windows bật "giảm chuyển động" (chỉ còn trạng thái cuối).
- Không nhấp nháy gây chú ý trừ trạng thái đang chờ.

## 5. Bố cục
- Một cột `.page`; mọi khối hiển thị nằm trong cột (luật test tự động).
- Chạy tốt ở 1920 / 1366 / 768 / 390 px; trên điện thoại các lưới thành một cột.
- Thứ tự trang Accounts: Đang dùng → Token usage → Account khác → Memory dùng chung.

## 6. Chữ cho người dùng
Tiếng Việt, ngắn, nói việc cần làm ("Kết nối lại và chọn đúng account."). Lỗi nói rõ chuyện gì xảy ra và
làm gì tiếp; không lộ chi tiết kỹ thuật (chi tiết ở log server).

## Đổi vibe sau này
Hiện màu nằm ở `public/theme.css` + `public/ambient-sky.css`, còn vài màu riêng trong CSS/TS của trang.
Bước "design system" (`docs/project-roadmap.md`) sẽ gom toàn bộ thành token để đổi vibe ở một chỗ.
