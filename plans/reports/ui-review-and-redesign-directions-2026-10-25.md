# Review UI hiện tại + 3 hướng redesign (25/10/2026)

Nguồn review: ảnh chụp `test-output/ui/` (Home, Accounts, Projects, trang project: Conversations / Harness; 4 độ rộng, sáng/tối),
`docs/design-guidelines.md`, `public/theme.css`, `public/ambient-sky.css`. Đối chiếu checklist của skill `ui-ux-pro-max`
(accessibility, touch, style, layout, typography, motion).

## 1. Điểm tốt (giữ lại ở mọi hướng)
| Điểm | Vì sao giữ |
|---|---|
| Nền trời đổi theo giờ, một tâm điểm mỗi trang | Đúng tinh thần "yên tĩnh, ấm, đáng tin"; là bản sắc riêng |
| Không bao giờ trống / số giả (ghost mờ, số cũ mờ + "đang cập nhật") | Luật 2, đúng mục tiêu tin cậy |
| Accent đất nung chỉ cho hành động chính | Thứ bậc rõ |
| Thứ tự Accounts, topbar cố định, test bố cục 4 độ rộng | Nền tảng vững để đổi "da" mà không vỡ bố cục |

## 2. Vì sao trông "đơn giản, không chiều sâu"
| # | Vấn đề | Thấy ở | Mức |
|---|---|---|---|
| 1 | **Bề mặt phẳng một tầng**: mọi khối cùng một kiểu kính tối, cùng viền, cùng bóng; không có thang độ cao (trang / thẻ / popover) nên mắt không biết cái gì "nổi" hơn | Accounts, Projects | Cao |
| 2 | **Bầu trời bị che gần hết**: trang quản lý gần như nền xám đặc (`--sky-strength .5` + khối kính đặc), bản sắc chỉ còn ở trang chủ | Accounts, Projects, project | Cao |
| 3 | **Chữ không có giọng**: chỉ Segoe UI, thang chữ ít bậc (tiêu đề khối ≈ chữ thường đậm), số lớn không có cá tính | Mọi trang | Cao |
| 4 | **Tâm điểm Accounts yếu**: 2 vòng đo nhỏ nằm góc phải, tên + nút chiếm phần lớn; % tuần 91% (sắp chạm trần) không nổi bật hơn | Accounts | Trung bình |
| 5 | **Token usage chiếm nhiều chỗ nhưng ít tin**: 3 ô số to bằng nhau + biểu đồ 14 ngày cao, hầu hết cột rỗng → khoảng trống lớn | Accounts | Trung bình |
| 6 | **Projects trống trải**: thẻ thấp, nửa dưới màn hình 1366 trống, thẻ không có cấp độ (đang chạy / ghim / chưa mở trông như nhau) | Projects | Trung bình |
| 7 | **Màu model lệch tông**: `claude-sonnet-4` tím neon lạc khỏi bảng màu ấm | Accounts | Thấp |
| 8 | **Topbar Accounts khác Projects**: Accounts có ô "Thư mục làm việc" + ↻; Projects có chip account + Ctrl K + terminal (test hiện chỉ so logo + nav). Trái tinh thần §5 "giống hệt nhau" | Accounts ↔ Projects | Trung bình |
| 9 | **Emoji làm icon** (🌙 lời chào, ★/⚠ ký tự) giữa icon SVG nét: không đồng bộ (skill: `no-emoji-icons`) | Home, Projects | Thấp |
| 10 | **Chuyển động chỉ ở trang chủ**: trang quản lý gần như tĩnh, hover chỉ đổi nền | Accounts, Projects | Thấp |
| 11 | Chữ phụ 11–12px xám trên nền tối (reset, meta conversation) dễ dưới 4.5:1 | Mọi trang | Cần đo |
| 12 | Điện thoại: thẻ "Đang dùng" dài, 3 nút rớt 2 hàng, nút "Đăng xuất" (nguy hiểm vừa) đứng cạnh nút chính | Accounts 390 | Thấp |

## 3. Ba hướng (mỗi hướng = một file mockup, quyết định 56)
Cả 3 giữ nguyên: thông tin kiến trúc (Home → Accounts / Projects → trang project), thứ tự khối, topbar thống nhất ở mọi
trang quản lý, chỉ trường dữ liệu thật, tiếng Việt, bầu trời theo giờ (ở dạng khác nhau), sáng/tối, giảm chuyển động.

| | v1 · Bầu trời sâu | v2 · Sổ tay ấm | v3 · Bàn điều khiển |
|---|---|---|---|
| File | `mockups/redesign-v1.html` | `mockups/redesign-v2.html` | `mockups/redesign-v3.html` |
| Ý tưởng | Phát triển vibe hiện tại: không gian đêm nhiều lớp, kính thật | Sổ tay / bàn giấy: chữ là nhân vật chính | Thiết bị đo chính xác: "máy có MỘT account đang chạy" |
| Màu | Trời đêm/bình minh + đất nung + ánh sao hổ phách | Giấy ấm, mực nâu đen, đất nung đậm | Graphite / nhôm Braun + cam tín hiệu, đèn LED |
| Chữ | Fraunces + Be Vietnam Pro | Newsreader + Be Vietnam Pro + JetBrains Mono | Space Grotesk + JetBrains Mono + Be Vietnam Pro |
| Chiều sâu | Parallax nhiều lớp trời, kính có viền sáng + highlight, 3 bậc độ cao | Các tờ giấy xếp lớp, bóng có hướng, vân giấy | Panel nổi, ô hiển thị lõm, phím có hành trình nhấn |
| Tâm điểm Accounts | "Quỹ đạo": avatar giữa 2 vòng Phiên / Tuần | "Tiêu đề thư": tên + % serif lớn, thước đo mảnh | 2 đồng hồ kim analog, vạch vàng/đỏ |
| Hợp khi | Muốn giữ cảm giác hiện tại nhưng "đã" hơn | Muốn yên tĩnh, dễ đọc lâu, sáng là chính | Muốn cá tính mạnh, cảm giác điều khiển / tin cậy kỹ thuật |
| Rủi ro | Blur nhiều lớp tốn GPU trên laptop yếu | Ít "wow" ở chế độ tối | Dễ thành HUD nếu làm quá tay |

**v4 · Trạm** (`mockups/redesign-v4.html`, làm thêm theo yêu cầu: bố cục làm lại từ đầu): bỏ tách Accounts / Projects và
nav; màn khoá + MỘT không gian làm việc (thẻ account với hạn mức dạng bình chất lỏng, trục "Khi nào hạn mức hồi", bàn làm việc
project + conversation gần nhất, ngăn trượt thay trang project, thanh lệnh Ctrl K). Phá luật hiện tại (topbar giống hệt mọi trang,
một cột `.page`) → chọn thì cần quyết định mới trong `docs/decisions.md`.

Font: cả 4 dùng Google Fonts có bộ tiếng Việt. Khi code thật nên tự host `.woff2` trong `public/` (dashboard chạy cục bộ,
không phụ thuộc mạng) — không thêm dependency npm.

## 4. Câu hỏi mở
- Chọn hướng nào (hoặc ghép: vd tâm điểm của v3 + nền của v1)?
- Topbar Accounts có ô "Thư mục làm việc": giữ (đưa vào cài đặt terminal) hay bỏ để topbar giống hệt các trang khác?
- Có muốn tự host font (thêm ~150–300 KB vào `public/`) hay giữ font hệ thống?
