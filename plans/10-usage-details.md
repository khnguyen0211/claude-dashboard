# Plan 10 — Hiện chi tiết của `/usage` trên trang Accounts

> Trạng thái: **đã triển khai, chờ chủ dự án review** (12/12/2026). Quyết định 70.

## 0. Tại sao
12/12/2026 `/usage` của Claude Code chèn thêm một đoạn vào dòng hạn mức (`2% used · 11m of 5h · resets …`), dashboard không
nhận ra dòng nào và báo lỗi định dạng. Sau khi sửa, chủ dự án yêu cầu hiện luôn thông tin mới, càng chi tiết càng tốt.

**Ngoài phạm vi**: dịch các gợi ý của Claude; lưu lịch sử phần phân tích; tự tính tiến độ phiên theo đồng hồ.

## 1. Claude Code làm gì → dashboard làm gì
Nguồn: chữ `claude -p "/usage"` in ra, đã xem với 2.1.341, 2.1.345, 2.1.346. Định dạng không có tài liệu = **tầng B**: chỉ để hiển thị.

| Claude Code in | Dashboard |
|---|---|
| `11m of 5h` (phiên) | "đã qua 0h11 / 5h" dưới đồng hồ và trên thẻ account |
| `day 7 of 7` (tuần) | "ngày 7/7" |
| `Last 24h` / `Last 7d · N requests · N sessions` | Mỗi khoảng một cột, kèm số request / session |
| `80%  <gợi ý> · <chi tiết>` | %, thanh, gợi ý **nguyên văn** của Claude |
| `Top skills / subagents / MCP servers` | Dòng Skill / Subagent / MCP server; nhóm lạ giữ tên của Claude |
| `Approximate · sessions on this machine only · shares overlap` | Trong ⓘ; mục này chỉ hiện ở account đang dùng |

Đoạn lạ → bỏ qua; không có phần phân tích → không hiện mục đó. Hạn mức vẫn hiện bình thường trong cả hai trường hợp.

## 2. Kiến trúc
- Port: `UsageLimit.progress`, `UsageLimitsReport.contributors` (`src/application/ports/usage-sources.ts`).
- ACL: `usage-text-parser.ts` (tiến độ), `usage-contributors-parser.ts` (phân tích).
- Web: `progressLabel` (`web/shared/account-format.ts`), `web/dashboard/usage-contributors-view.ts`,
  `<usage-contributors-section>`; CSS riêng cho từng giao diện.
- Tiến độ là số tại lúc đọc, nên không lưu vào lịch sử `app.db`.

## 3. Ma trận hành vi ↔ test
| Hành vi | Test |
|---|---|
| Dòng hạn mức có đoạn tiến độ vẫn đọc được %, giờ reset; đoạn lạ bị bỏ qua | `test/unit/claude-code/usage-text-parser.test.js` |
| Phân tích: khoảng, request, gợi ý, top; kiểu chữ cũ; không có / không đọc được | `test/unit/claude-code/usage-contributors-parser.test.ts` |
| Nhãn tiếng Việt, nhóm lạ, ⓘ | `test/unit/web/usage-contributors-view.test.ts` |
| Hiện đủ ở 4 khổ × 2 giao diện, sáng / tối; tên và đường dẫn dài | `test/ui/dashboard-layout.ui.js` ("typical", "light", "all-states") |
| Đang tải: hình mờ, không số giả | `test/ui/dashboard-layout.ui.js` ("figures-loading") |
| Số liệu trình duyệt lưu từ bản cũ, `/usage` lỗi: không hiện mục, không vỡ trang | `test/ui/dashboard-layout.ui.js` ("figures-stale", "limits-error") |
