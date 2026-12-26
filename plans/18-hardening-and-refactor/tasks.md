# Plan 18: Sửa triệt để và refactor — Việc cần làm

Thứ tự chung: **19-A → 18 → 19-B**. Mỗi bước xong khi `npm run check:fast` xanh, test UI liên quan xanh, mốc chỉ khác ở mục được phép.

## Bước 0: Chụp hiện trạng
- [x] 0.1 `api-contract.test.js`: mọi route × trạng thái account / project
- [x] 0.2 `effect-order.test.js`: switch, mở, đăng xuất, xoá
- [x] 0.3 `request-budget.ui.js` + bộ ảnh mốc
- [x] 0.4 Chạy bộ Claude thật trước khi sửa, lưu kết quả
- Xong khi: chạy hai lần cho kết quả giống hệt nhau

## Bước 1: An toàn token
- [x] 1.1 T1 nhận diện tiến trình; nhóm "Không nhận ra" (server, popup, CLI)
- [x] 1.2 T2 quét lại sau khi đóng
- [x] 1.3 T3, T9 khoá máy
- [x] 1.4 T4 "không biết" khác "không có"
- [x] 1.5 T5, T6 xoá account
- [x] 1.6 T7 mở terminal
- [x] 1.7 T8 `fsync`
- [x] 1.8 Đăng xuất account đang dùng: hỏi kèm số session

## Bước 2: Lỗi chức năng
- [x] 2.1 B1 popup · 2.2 B2 trang chủ mất kết nối · 2.3 B3 hết phiên
- [x] 2.4 B4 dọn index · 2.5 B5, B6 bộ đọc và giải mã
- [x] 2.6 B7 đăng nhập · 2.7 B8 chip
- [x] 2.8 B9 passkey · 2.9 B10 dấu kho · 2.10 B11 nâng cấp DB · 2.11 B12 chữ

## Bước 3: Gom về một cách
- [ ] 3.1 C1, C2, C5 mở terminal
- [ ] 3.2 C3 trang project một app
- [ ] 3.3 C4 một nguồn "đang chạy"
- [ ] 3.4 C7 từ vựng về ACL
- [ ] 3.5 C6, C8 gom helper
- [ ] 3.6 C9 luật phân tầng `web/`, đổi tên thư mục

## Bước 4: Gỡ và dọn
- [ ] 4.1 Gỡ API memory · 4.2 migration + sao lưu
- [ ] 4.3 Code chết, ghi chú sai, tài liệu mâu thuẫn, `VERIFIED_UP_TO`
- [ ] 4.4 `/api/projects` không chặn server · 4.5 cảnh rơi nhẹ hơn

## Bước 5: Kiểm e2e
- [ ] 5.1 `test/e2e/`: hành trình đầy đủ, CLI và server là hai tiến trình, tắt cứng từng bước
- [ ] 5.2 So bộ đọc cũ và mới trên transcript thật (chỉ đọc, chỉ in số)
- [ ] 5.3 Claude thật, terminal thật
- [ ] 5.4 `npm run check` đầy đủ; ảnh so mốc
- [ ] 5.5 Danh sách bấm tay cho chủ dự án

## Nhật ký "khác dự kiến"
- **B13, lỗi mới (bước 0.4)**: test Claude thật đỏ ngay trên code cũ. Từ 2.1.358 `compact_boundary.logicalParentUuid` trỏ tới một dòng không bao giờ được ghi, nên mọi lượt trước `/compact` biến mất và không rẽ nhánh được. Trên máy chủ dự án: 9 / 300 conversation bị ẩn 50 lượt. Đã sửa, thêm fixture 2.1.358.
- **1.3**: không dùng mốc "30 phút là chết" như thiết kế đầu (máy ngủ giữa lúc switch sẽ thành hai chủ khoá); hỏi giờ bắt đầu của tiến trình thay vào.
- **1.5**: `claude auth logout` chạy sau khi nhả khoá, trên kho đã đổi tên: `ClaudeCliRunner` không cho chạy lệnh cần token khi khoá đang giữ.
- **Chưa sửa, cần chủ dự án quyết**: `claude-switch switch` sang account **đã mất đăng nhập** đóng hết session rồi mới báo không switch được. Web không cho bấm nên chỉ gặp ở CLI. Ngoài danh sách đóng nên chỉ ghi lại.

- **B14, lỗi mới (chạy Claude thật sau bước 1)**: khi một session đang tìm kiếm, Claude Code 2.1.358 mở thêm chính `claude.exe` dưới tên `rg --ant-search-server`; switch bấm đúng lúc đó báo nhầm "có session mới". Tiến trình phụ do một session đã liệt kê mở ra không còn tính là session riêng.
- **2.5 (B5)**: so trên 422 transcript thật: bộ đọc mới không thiếu phản hồi nào của bộ cũ (37.610 so với 37.609).
- **2.9 (B10)**: nguyên nhân là kho kiểu cũ chưa có file dấu nhưng **không có gì để gộp**; sau khi nối thư mục dùng chung vào thì trông như có. Giờ ghi dấu trước khi nối; kho có dữ liệu thật vẫn phải chờ switch gộp.
- **2.6, 2.7**: test của `web/` có dùng DOM viết bằng `.test.js` (tsc ở gốc không có kiểu DOM).
