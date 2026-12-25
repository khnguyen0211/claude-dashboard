# Plan 11 — Giao diện "Quản trị" (mockup v15)

> Trạng thái: **đã triển khai, chờ chủ dự án review trên app thật** (25/12/2026). Quyết định 71.

## 0. Phạm vi
Đưa mockup `mockups/re-structure-v2/v15/` vào app thật: menu trái tối, vùng làm việc sáng, bảng và số liệu trước, trang Tổng quan mở đầu
bằng "Cần chú ý".

| | |
|---|---|
| Cách ghép | **Giao diện thứ ba** của cơ chế plan 08 (`ui = admin`), chọn ở nút "Giao diện". Hai giao diện cũ giữ nguyên để so và quay lại; gỡ khi chủ dự án chốt |
| Mặc định | "Quản trị" (quyết định 72, 25/12/2026; lúc đầu vẫn là "Bầu trời") |
| Chữ | Tiếng Việt (AGENTS.md); mockup viết tiếng Anh theo luật vòng staging |
| Phần mockup chưa vẽ | Trang chủ + khoá, Source, Harness, popup: mặc cùng màu, chữ, nút của v15 |
| Không có trong giao diện này | "Memory dùng chung" (không có trong mockup đã duyệt); vẫn dùng được ở hai giao diện kia |

**Ngoài phạm vi**: luật nghiệp vụ, switch, token (không đổi); tích hợp dev-hub.

## 1. Claude Code
Không đọc thêm gì của Claude Code. Biểu đồ hạn mức vẽ từ các lần đọc `/usage` đã lưu (quyết định 36).

## 2. Kiến trúc
- **Trang**: khung khác hẳn (menu trái, 5 trang) nên có HTML riêng ở `dashboard/admin/`, cùng địa chỉ `/manage/…`. Server chọn file theo giao
  diện (`src/interfaces/http/ui-pages.ts`); địa chỉ chỉ có ở "Quản trị" (`accounts/`, `usage/`) đưa giao diện khác về `/manage/`.
- **Web**: `web/admin/` (vỏ, bảng, trang). Dùng lại store, lệnh account, mọi popup và **nguyên trang project** (`web/project-detail/`).
  Phần nối lệnh + popup account tách ra `web/dashboard/account-actions-wiring.ts`, hai giao diện dùng chung.
- **API mới, chỉ đọc**: `GET /api/accounts/:id/limits/history` = các lần đọc `/usage` 7 ngày qua (`UsageLimitHistory.since`).
- **CSS**: `public/admin/` (token, điều khiển, trang chủ), `dashboard/admin/` (vỏ, bảng, trang, popup, project). Font Public Sans tự host.

Biểu đồ chỉ nối các lần đọc trong cùng một phiên / tuần: qua giờ reset thì ngắt, không vẽ số không đọc được (luật 2).

## 3. Ma trận hành vi ↔ test
| # | Hành vi | Test |
|---|---|---|
| 1 | `ui = admin` hợp lệ; có trong bảng chọn | `test/unit/domain/appearance-settings.test.ts`, `test/unit/web/appearance.test.ts` |
| 2 | Địa chỉ → file theo giao diện; địa chỉ riêng của "Quản trị" đưa giao diện khác về `/manage/` | `test/unit/http/ui-pages.test.ts`, `test/characterization/appearance-pages.test.js` |
| 3 | Mỗi trang chỉ nhận CSS của "Quản trị" | `test/characterization/appearance-pages.test.js` |
| 4 | Lịch sử hạn mức: chỉ của account đó, từ mốc, theo thứ tự; account không đọc được hạn mức bị từ chối | `test/unit/persistence/usage-limit-history.test.ts`, `test/characterization/accounts-actions.test.js` |
| 5 | "Cần chú ý": ≥ 80%, mất kết nối, sai account, thư mục mất; không có gì thì nói vậy | `test/unit/web/admin-attention-view.test.ts` |
| 6 | Bảng conversation: lọc, sắp xếp, nhóm theo project | `test/unit/web/admin-sessions-view.test.ts` |
| 7 | Biểu đồ: bậc thang trong một cửa sổ, ngắt qua reset | `test/unit/web/admin-limit-chart.test.ts` |
| 8 | 5 trang + trang chủ × 4 khổ × sáng / tối; khung đứng yên; menu gập; đang tải, trống, lỗi, popup: không vỡ, không lỗi console | `test/ui/admin-layout.ui.js`, `test/ui/admin-states.ui.js` |
| 9 | Bấm thật: chuyển account, mở Claude, tiếp tục / mở conversation, lọc, sắp xếp, phím tắt, nhớ danh sách giữa hai trang, đổi giao diện qua lại | `test/ui/admin-actions.ui.js` |
| 10 | Hai giao diện cũ không đổi | `npm run check` (toàn bộ test UI cũ) |

## 4. Khác dự kiến
- Luật đo số 4 (`test/ui/support/layout-audit.js`) bỏ sót khối nằm trong component (`display: contents`): Tổng quan và Usage bị ép đè lên nhau mà test
  vẫn xanh, chỉ thấy khi xem ảnh. Đã siết luật (đỏ trên bản lỗi) rồi mới sửa CSS; áp cho cả ba giao diện.
- Trang Accounts hỏi lịch sử đúng lúc account đang bị đăng xuất → 409: chờ lệnh xong mới hỏi.

## 5. Sau khi chủ dự án review
Đã thành mặc định (quyết định 72). Còn chờ chủ dự án: gỡ hai giao diện cũ hay giữ; "Memory dùng chung"; chữ Việt hay Anh.
