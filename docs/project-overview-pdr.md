# Tổng quan dự án (Product Development Requirements)

> Bản nháp 10/10/2026, suy ra từ những gì chủ dự án đã yêu cầu và duyệt. Mục nào có "❓" cần chủ dự án xác nhận.

## Vì sao có dự án này
Chủ máy dùng **nhiều account Claude Code** (gói Pro/Max) trên **một laptop Windows** để luân phiên hạn mức.
Claude Code không có cách đổi account cho cả máy một cách an toàn: token nằm trong file, xoay vòng khi
refresh, copy sai là mất account; mỗi lần đổi phải đăng nhập lại; không nhìn thấy hạn mức của account
đang chờ. Dự án giải quyết đúng việc đó, chạy **cục bộ**, không gửi dữ liệu đi đâu.

## Người dùng
- **Một người**: chủ máy (tiếng Việt, kỹ thuật tốt, dùng Claude Code hằng ngày qua terminal, VS Code,
  Claude in Chrome). Không có người dùng thứ hai, không multi-tenant, không đăng nhập bằng mật khẩu.
- Agent lập trình (Claude Code và các agent khác) là "đồng nghiệp" phát triển dự án: đọc `AGENTS.md`.

## Mục tiêu (theo thứ tự ưu tiên)
1. **Không bao giờ mất token / account.** An toàn hơn tiện: thà khoá switch còn hơn làm sai.
2. **Một account mặc định cho cả máy, đổi trong vài giây**; mỗi terminal của project chọn được account khác để làm song song (quyết định 87).
3. **Thấy đúng hạn mức của mọi account** (số của Anthropic qua `/usage`) để biết lúc nào nên đổi.
4. **Giữ nguyên ngữ cảnh làm việc khi đổi account**: lịch sử, memory, trust, MCP, skills dùng chung.
5. **Trải nghiệm đẹp, yên tĩnh, đáng tin**: mở ra là thấy ngay thứ cần, không nhiễu, không chờ trống.

## Những gì dự án có
| Phần | Mô tả ngắn |
|---|---|
| Trang chủ `/` | "Workspace home": đồng hồ, lời chào theo giờ, nền trời động, các ô ứng dụng. Công khai |
| Cổng passkey | Windows Hello mở khoá trang quản lý; thao tác nhạy cảm xác thực lại |
| Trang Accounts `/manage/` | Account đang dùng (vòng đo hạn mức, đếm ngược reset), token usage, account khác (switch, bắt đầu phiên, kết nối lại) |
| CLI `claude-switch` | Switch từ terminal, cùng logic với trang web |
| Memory dùng chung theo dự án | Mọi account dùng chung `<dự án>/.claude/memory`. Chỉ còn API, không còn màn hình (quyết định 79) |

## Không làm (non-goals)
- Không chạy trên server / cloud, không cho người khác truy cập, không đồng bộ giữa các máy.
- Không hiển thị con số tự suy đoán (vd hạn mức đoán từ log) hay số giả để "trông đầy đủ".
- Không thay Claude Code: chỉ dùng những gì Claude Code công bố hoặc in ra.
- Không đụng app Claude Desktop.
- Không tự thêm tính năng ngoài yêu cầu; không đổi hành vi đã chốt mà không hỏi.

## Hướng phát triển ❓
- Trang chủ đã có dạng **ô ứng dụng**: dự kiến thành "workspace" cá nhân với nhiều app (❓ xác nhận).
- **Sổ tay Claude Code** sẽ làm lại theo plan mới của chủ dự án (bản cũ đã gỡ, xem `docs/decisions.md`).
- **Design system** (token màu, trang mẫu UI) để đổi "vibe" toàn dự án ở một chỗ.
- Lưu trữ SQLite (`plans/01-sqlite-integration.md`, cần viết lại).
Trạng thái chi tiết: `docs/project-roadmap.md`.

## Tiêu chí chất lượng
- Mọi thay đổi qua `npm run check` (kiểu, lint, phân tầng, test, giao diện trong trình duyệt thật).
- Code theo OOP/SOLID, tầng rõ ràng, module nhỏ: `docs/code-standards.md`, `docs/system-architecture.md`.
- Giao diện theo `docs/design-guidelines.md`.
