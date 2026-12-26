# Plan 19: Nâng cấp harness — Việc cần làm

## 19-A: trước khi sửa code (cùng bước 0 của plan 18)
- [x] A1 Đồ nghề gây lỗi
- [x] A2 `route-kinds.test.js`
- [x] A3 Luật 13 trong `AGENTS.md`, `docs/feature-workflow.md`, `.claude/rules/`
- [x] A4 `static-gates.test.ts`
- [x] A5 `plan-matrix.test.ts`, mẫu plan ba file
- [x] A6 Hook dừng: so bằng git, không bao giờ chặn quá một lần
- [x] A7 `run-ui-tests.mjs`
- Xong khi: mỗi cổng đã đỏ trên code chưa sửa ở đúng lỗi nó phải bắt (ghi ở bảng dưới)

## 19-B: sau khi sửa xong
- [ ] B1 Reviewer độc lập
- [ ] B2 Skill review hệ thống
- [ ] B3 Quy trình bài học, đường dẫn nạp luật token
- [ ] B4 Test đột biến
- [ ] B6 Eval "tìm lỗi", rồi xoá bản chép
- [ ] B7 Báo cáo: số đo H1, H2

## Bằng chứng "đỏ trước"
| Lỗi | Cổng | Đỏ thế nào trên code cũ |
|---|---|---|
| T1 | `claude-session-inventory.test.js` (pid do Claude Code báo luôn được tính) | Thiếu `claude.exe` cài bằng WinGet trong danh sách |
| T2 | Đồ nghề (`appears`: tiến trình mọc lúc đang đóng) | Token chuyển xong dù có Claude mới |
| T3 | `machine-lock.test.js` (PID cấp lại, máy khởi động lại) | Khoá chết vẫn bị coi là sống |
| T4, LOGOUT | `faults.test.js` (`claude agents` lỗi, rác) | Đăng xuất / xoá trả 200 |
| T5 | `route-kinds.test.js` | `token POST /api/accounts/:id/delete: 200` khi khoá đang giữ |
| T6 | Đồ nghề (`whileFolderInUse`) | Account mất khỏi danh sách, kho còn |
| T7 | `launch-account.test.ts` (switch bắt đầu lúc tra conversation) | Terminal vẫn mở |
| T8 | `static-gates.test.ts` | Không có `fsync` (chạy lại trên code cũ lấy từ git) |
| B1, B2 | Đồ nghề (API chậm, API từ chối) trong trình duyệt | Nút kẹt; hiện "Thiết lập passkey lần đầu" |
| B3 | `session-end.ui.js` (mọi trang) | Trang project còn email trong `sessionStorage` |
| B4 | `conversations.test.ts` | Còn dòng và ★ của transcript đã mất |
| B5 | `static-gates.test.ts` | `transcript-usage-reader.ts` dùng `readline` (code cũ) |
| B6 | `static-gates.test.ts` | `claude-cli-runner.ts` nối dữ liệu không giải mã (code cũ) |
| B7, B8 | Đồ nghề (câu trả lời về muộn, API lỗi) | Khung đăng nhập quay lại; chip báo sai |
| B9 | `api-contract` / `passkey-service.test.ts` (đầu vào rác) | 500 |
| B10, B11 | `parallel-accounts.test.js`; hai tiến trình cùng mở | Lần 2 bị từ chối; 1 trong 6 tiến trình thoát lỗi |
| B12 | `english-wording.test.ts` | "Connecting", "1,7 KB" |
| C7, C8 | `claude-code-boundary`, `static-gates` | 3 file lộ từ vựng; 5 bản `pad`; bảng màu 2 nơi (code cũ) |

**H1: 20 / 21** (9 T + 12 B; chưa có cổng riêng cho T9, tìm ra bằng test chạy đua nhiều tiến trình). Con số này đẹp hơn thật vì lỗi đã biết trước.

## Nhật ký "khác dự kiến"
- **Cổng mới tìm ra lỗi chưa ai biết**, ngoài 21 lỗi của review: B13 (Claude thật trên bản mới), B14 (Claude thật), T10 (giết tiến trình ở từng thao tác file), và ba lỗi do chính đợt sửa này tạo ra rồi bị bắt lại: khoá gỡ nhầm khoá sống (test chạy đua), bản sao lưu DB bị chép đè (hai tiến trình), snapshot lệch vì đồ giả không giống thật.
- **Test Claude thật có thể làm account mất đăng nhập** (26/12/2026, 15:04): test mở Claude bằng account của máy rồi tắt cứng sau vài giây; ngay sau đó token bị báo "revoked". Nhiều khả năng Claude bị tắt đúng lúc đổi token (chưa chứng minh được). Giờ mọi test thật có tắt Claude phải chạy một lượt ngắn trọn vẹn trước (`renewTokenFirst`), và không chạy khi chưa đăng nhập.
- **Chủ dự án để `npm run dev` mở trên dữ liệu thật** trong lúc agent sửa code: mỗi lần lưu file là chạy thật. Đã thành luật trong `AGENTS.md`; test đột biến vì thế chỉ sửa trong bộ nhớ.
- **B4**: 222 dòng hỏng, bắt 202 (91%). Lần chạy đầu cho thấy `fs-vault-storage.ts` không có test riêng và "cổng" gỡ khoá chết không được test nào canh; đã bổ sung.
