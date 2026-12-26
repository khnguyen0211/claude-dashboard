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
- [x] 3.1 C1, C2, C5 mở terminal
- [x] 3.2 C3 trang project một app
- [x] 3.3 C4 một nguồn "đang chạy"
- [x] 3.4 C7 từ vựng về ACL
- [x] 3.5 C6, C8 gom helper
- [x] 3.6 C9 luật phân tầng `web/`, đổi tên thư mục

## Bước 4: Gỡ và dọn
- [x] 4.1 Gỡ API memory · 4.2 migration + sao lưu
- [x] 4.3 Code chết, ghi chú sai, tài liệu mâu thuẫn, `VERIFIED_UP_TO`
- [x] 4.4 `/api/projects` không chặn server · 4.5 cảnh rơi nhẹ hơn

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

- **T9, lỗi do chính bước 1 tạo ra, bắt được bằng test chạy đua**: gỡ khoá chết có thể gỡ nhầm khoá sống vừa thay chỗ; 6 tiến trình dưới tải: 3 lần hai bên cùng giữ trong 1.317 lượt. Đã sửa (một bên gỡ mỗi lúc, chỉ gỡ đúng thứ vừa đọc): 0 lần trong 1.273 lượt.
- **3.1**: trong lúc popup đang hỏi, nút của conversation ở trang project mờ đi như các bảng khác (trước đây không). Ngoài ra không ảnh nào đổi: so 617 ảnh ở chế độ "đứng yên" (`CAD_UI_STILL=1`), khác còn lại là đếm ngược, cuộn mượt, cảnh vẽ chưa kịp.
- **3.4**: API cây thư mục thêm trường `settingsFiles` (tên thật các file settings) để web không phải biết tên của Claude Code. Chỉ thêm, không đổi trường cũ.
- **3.6**: `web/dashboard` → `accounts`, `web/admin` → `manage`, `web/admin/scene` → `scene`, `web/project-detail` → `project`. Plan và handoff cũ giữ tên của ngày đó.
- **4.2**: lần viết đầu, bản sao lưu có thể bị tiến trình thứ hai chép đè bằng bản **đã** nâng cấp. Test "hai tiến trình mở cùng lúc" bắt được; giờ kiểm phiên bản của bản chép trước khi đặt tên.
- **4.2, trên máy chủ dự án**: `npm run dev` của chủ dự án đang chạy trên dữ liệu thật nên tự nạp code đang viết và đã nâng `app.db` lên v7 lúc 14:37. Đã kiểm chỉ đọc: `integrity_check` ok, số dòng mọi bảng khớp bản sao lưu v6; `memory_shares` vốn rỗng.
- **4.3**: không gỡ token / model trong index conversation và `brief` của dòng tool: đang được lưu, không gây sai; gỡ thì phải đổi bảng thêm lần nữa.
- **4.5**: đo trên Edge headless, màn hình 144 Hz: cảnh tuyết ở trang Projects để yên bận 31,7% → 12,3% luồng chính (tắt cảnh: 5,3%). Nguyên nhân chính: vẽ 144 lần mỗi giây. Đo lại: `node test/perf/scenery.perf.js`.

- **T10, lỗi mới (bước 5.1)**: tiến trình bị tắt cứng giữa lúc ghi file tạm và đổi tên thì bản sao thứ hai của token nằm lại mãi ở `.credentials.json.<pid>.tmp` (có từ trước plan này). Giờ lúc khởi động (server và CLI) xoá file ghi dở của tiến trình đã chết: `src/infrastructure/persistence/half-written-files.ts`.
- **5.1**: `test/e2e/` (`npm run test:e2e`, ~30 s, nằm trong `npm run check`): tiến trình thật bị giết trước **từng** thao tác file: switch 31 điểm (20 lần về account cũ, 11 lần sang account mới), xoá account 6 điểm (4 còn nguyên, 2 mất hẳn), không lần nào dở dang. Server và CLI chạy cùng lúc, bấm switch từ hai bên cùng thời điểm: token không lẫn.

- **Reviewer độc lập** (ngữ cảnh mới, 26/12/2026) tìm thêm 11 điểm, tái hiện được 9; tôi đối chiếu từng điểm với code rồi sửa cả 11, mỗi điểm có test (R1–R10):
  | # | Lỗi | Sửa |
  |---|---|---|
  | R1 | Đăng xuất A đúng lúc switch A→B vừa xong: `claude auth logout` chạy vào `~/.claude`, lúc này là token của B | Đếm session xong thì xem lại account nằm ở đâu |
  | R2 | Xoá account mà ghi DB lỗi: token kẹt trong thư mục đã đổi tên | Trả thư mục về chỗ cũ |
  | R3 | Mở terminal bằng account đó khi hộp thoại Windows Hello đang hiện | Kiểm lại dưới khoá (snapshot `effect-order` đổi: danh sách đóng mục 3) |
  | R4 | Phần mềm khác giữ file khoá đúng lúc nhả: khoá kẹt tới khi khởi động lại server | Thử lại; tiến trình nhớ mình đã nhả |
  | R5 | Không hỏi được giờ bắt đầu tiến trình một lần thì coi là "đang giữ" mãi | Hỏi lại sau 30 giây |
  | R6 | Bấm "Tiếp tục" hai conversation đang chạy liên tiếp: cả hai câu hỏi cùng biến mất | Sự kiện đóng của câu cũ không đóng câu mới |
  | R7 | Ghi file lỗi để lại bản tạm (có thể chứa token) | Xoá ngay |
  | R8 | Khởi động CLI lúc dashboard đang xoá account | Tên thư mục ghi PID; tiến trình còn sống thì để yên; việc dọn giữ khoá |
  | R9 | `claude agents --json` do chính app chạy bị tính là session | Bỏ các lệnh hỏi đáp |
  | R10 | Quét tiến trình lâu hơn 5 giây thì không dùng chung được | Tính 5 giây từ lúc có kết quả |
  | — | CLI in "This closes…" trong khi không đóng gì | Đổi câu |
