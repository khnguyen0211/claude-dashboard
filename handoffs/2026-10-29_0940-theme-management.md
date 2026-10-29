# Handoff — Quản lý giao diện (plan 08) xong · 2026-10-29 09:40

> Dành cho agent tiếp theo. Đọc file này, rồi `AGENTS.md`, `plans/08-theme-management.md` (toàn bộ, nhất là §5.1 trạng thái),
> `docs/decisions.md` #61 #62, `docs/design-guidelines.md` § "Hai giao diện". Handoff trước:
> `handoffs/2026-10-26_0010-learning-site-and-cache-guard.md` (việc của nó vẫn còn nguyên).

## 1. Đang ở đâu
- Plan 08 **xong T0–T14**: 2 giao diện ("Bầu trời", "Bàn điều khiển") × Theo máy / Sáng / Tối, lưu trên server, áp cho mọi
  trang; topbar Accounts = Projects; popup "Cài đặt"; nút "Giao diện" ở trang chủ.
- Đã commit theo từng phần đã verify (chủ dự án cho phép ngày 29/10: "xong + verify thì commit"). Xem `git log`.
- **Server thật của chủ máy phải khởi động lại** (`restart.bat`): server chạy từ trước plan 08 không gắn `data-ui`.

## 2. Đã làm trong phiên này
| Việc | Kết quả |
|---|---|
| Tách CSS quá 200 dòng | `console-dialogs.css` → + `console-project-and-settings-dialogs.css`; `console-project-detail.css` → + `console-project-conversations.css` (link đặt ngay sau file gốc, giữ thứ tự cascade) |
| Bug: server cũ → hai bộ CSS chồng nhau (chữ đè avatar, nút thẻ account nhảy) | `bootAppearance()` giữ đúng CSS của giao diện mặc định khi trang không có `data-ui` (plan §2.5). Test 15 đỏ trước, xanh sau |
| Bug: cột VU 14 ngày trống ở Bàn điều khiển | `--cells` khai báo trên `.bar` / `.bar::before` (custom property giải ở chỗ khai báo). Test 16 đỏ trước, xanh sau |
| Luật "nút xuống dòng" ở Bàn điều khiển | `#pm-check` (giữ padding dọc của phím), `.swatch` (line-height = cỡ ô) |
| Test 13 so pixel Bầu trời | Chỉ khác ở chỗ plan đổi có chủ đích + nhiễu hạt trời / đồng hồ (plan §5.1) |

## 3. Kiểm chứng
Xem báo cáo cuối phiên (kết quả `npm run check`, ảnh đã xem). Chưa kiểm: chuyển động thật (test chạy reduced motion), server
thật của chủ máy sau khi restart.

## 4. Còn mở
- `git status` còn thay đổi **không thuộc plan 08** (chưa commit, cố ý): sửa conversations sau review 24/10 (indexer, pane,
  markdown thin-scroll, test), quyết định 56–59, `learning/`, cache guard (plan 07), plan 06, mockup chat / cache-guard /
  switch-cache-cost / dashboard-v1, `AGENTS.md` (luật mockup #56), `eslint.config.js`, `database/erd.html`. Xem handoff 24/10 §3 và 26/10 §3.
- Icon chữ (↻ ⚠ ⇄) → SVG cho Bàn điều khiển: chưa làm (plan §0.1).
