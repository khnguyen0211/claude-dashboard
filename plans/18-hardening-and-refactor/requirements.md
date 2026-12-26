# Plan 18: Sửa triệt để và refactor — Yêu cầu

> 26/12/2026. Đầu vào: `plans/reports/architecture-review-2026-12-26.md` (mã T / B / C lấy từ đó). Thiết kế: `design.md`. Việc: `tasks.md`.
> Chủ dự án duyệt và cho làm từ đầu tới cuối, không chờ duyệt từng bước.

## 1. Vì sao
Review tìm thấy 9 lỗ hổng quanh an toàn token, 12 lỗi chức năng và 9 chỗ "mỗi nơi một kiểu". Đợt này vừa sửa vừa refactor, nên rủi ro lớn nhất là
**âm thầm đổi hành vi**. Kiểm thử là phần chính của plan, không phải phần cuối.

## 2. Mục tiêu
| # | Mục tiêu | Đo bằng |
|---|---|---|
| M1 | Không còn đường nào làm mất / để lộ token trong 9 mục T | Mỗi mục có test đỏ trước, xanh sau |
| M2 | 12 lỗi B hết hẳn | Như trên |
| M3 | Một cách làm cho mỗi việc (C1–C9) | Còn một bản cài đặt; ảnh và hợp đồng API không đổi |
| M4 | Không đổi hành vi nào ngoài danh sách §4 | So với mốc chụp ở bước 0 |
| M5 | Trang project mỗi API gọi 1 lần khi làm mới; một lượt quét tiến trình | Đếm trong test UI |

## 3. Quyết định của chủ dự án (26/12/2026)
| Việc | Quyết |
|---|---|
| Đăng xuất account đang dùng khi còn session | Cảnh báo kèm số session, xác nhận mới làm |
| "Tiếp tục" conversation đang chạy | Hỏi ngay tại chỗ, giống nhau ở mọi trang |
| `packages` ở tab Source | Vẫn ẩn |
| API memory dùng chung | Gỡ |
| `claude.exe` lạ | Hiện ra kèm đường dẫn, chủ máy tự bấm đóng |
| Claude thật, terminal thật, đọc transcript thật | Được phép, càng sâu càng tốt |
| Đổi tên thư mục `web/` | Làm, với điều kiện test phủ đủ |

## 4. Danh sách đóng: hành vi được phép đổi
Khác mốc mà không có ở đây = refactor sai, phải dừng và sửa.
1. Switch tính cả Claude cài bằng WinGet; thêm nhóm "Không nhận ra"; có Claude mới lúc đang đóng thì dừng và hiện danh sách mới.
2. Khoá của tiến trình đã chết được gỡ đúng, nên khôi phục switch chạy sau khi máy sập.
3. Đăng xuất / xoá bị từ chối khi không đọc được session; xoá bị từ chối khi đang switch hoặc kho đang bị giữ.
4. Đăng xuất account đang dùng khi còn session: hỏi kèm số session.
5. Mở terminal bị từ chối nếu switch bắt đầu trong lúc chuẩn bị.
6. "Tiếp tục" conversation đang chạy: hỏi tại chỗ ở mọi trang.
7. Mất kết nối ở trang chủ, chip account, huỷ đăng nhập, hết phiên, passkey quá hạn: báo đúng sự thật.
8. Dữ liệu conversation đã mất transcript được dọn; token usage đếm đủ (có thể tăng nhẹ).
9. Chữ và số tiếng Anh ở B12. B13 (tìm thấy lúc chạy Claude thật ở bước 0): lượt trước `/compact` hiện lại đủ.
10. Mở thư mục bất kỳ cũng phát event mở terminal.
11. API memory trả 404; bảng `memory_shares` bị xoá (dự án đang bật vẫn chạy, setting và file không bị đụng).
12. Trang project gọi mỗi API một lần khi làm mới.

## 5. Không làm
- Hạn giữ cho `audit_events`, `launches`: dữ liệu nhỏ, xoá thì mất "lần mở cuối".
- Terminal trong trang, tính năng Harness mới, CI Windows (chủ dự án: không cần).
- Agent không tự switch hai account thật: việc đó đóng mọi Claude Code trên máy, kể cả phiên đang làm. Chủ dự án bấm tay ở cuối.
