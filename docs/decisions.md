# Decision log

Các quyết định đã chốt và **vì sao**. Trước khi đổi cách một thứ hoạt động, tìm ở đây: thứ "trông như lỗi"
có thể là cố ý. Quyết định mới: thêm một dòng (ngày, quyết định, lý do, ai quyết). Không xoá dòng cũ; quyết
định bị thay thì ghi "thay bởi #…". Chi tiết lịch sử refactor: `plans/02-clean-code-refactor.md`.

## Mô hình và an toàn
| # | Ngày | Quyết định | Vì sao | Ai |
|---|---|---|---|---|
| 1 | 10/2026 | **Một account cho cả máy**: mọi session dùng `~/.claude`; account khác chỉ cất token trong kho `~/.claude-<id>` | Mỗi cửa sổ một account (`CLAUDE_CONFIG_DIR`) làm rời lịch sử/memory/trust và dễ dùng nhầm | Chủ dự án |
| 2 | 10/2026 | Token **chuyển**, không bao giờ copy | Claude xoay vòng refresh token: 2 bản copy làm 1 bản mất hiệu lực | Kỹ thuật |
| 3 | 07/10/2026 | **Switch đóng MỌI tiến trình Claude Code**, kể cả session đang chứa dashboard (D6); không đụng Claude Desktop | Session còn chạy giữ token cũ và có thể ghi đè sau switch. Chủ máy: "một khi switch là switch tất cả" | Chủ dự án |
| 4 | 07/10/2026 | Switch **không cần Windows Hello**, nhưng phải xem trước danh sách tiến trình sẽ đóng (D5) | Switch là việc hằng ngày; xem trước tránh cắt ngang việc đang làm | Chủ dự án |
| 5 | 07/10/2026 | Xoá account, bật/tắt memory dự án, thêm passkey **cần Windows Hello** gắn với `<action>:<id>` | Thao tác khó hoàn tác | Chủ dự án |
| 6 | 08/10/2026 | Mọi `claude` do app mở chạy với `--dangerously-skip-permissions` | Chủ máy dùng chế độ bypass ở mọi nơi | Chủ dự án |
| 7 | 10/2026 | Switch là **saga có journal**; khôi phục lúc khởi động dựa vào fingerprint token trên đĩa | Mất điện / kill giữa chừng không được làm mất token | Kỹ thuật |
| 8 | 10/2026 | Claude Code đổi cách lưu token → **khoá switch**, không "thành công" giả | Thà không làm còn hơn làm sai (N1) | Kỹ thuật |
| 9 | 10/2026 | Không tự phân loại key lạ trong `~/.claude.json`; `doctor` liệt kê để chủ máy quyết | Ý nghĩa key không có tài liệu; đoán sai thì key đi theo nhầm account | Kỹ thuật |
| 10 | 10/2026 | Gộp thư mục account kiểu cũ chỉ **trong switch, sau khi đóng session** (không lúc khởi động) | Gộp ghi vào file mà session đang chạy cũng ghi | Kỹ thuật (Phase 4) |

## Số liệu
| # | Ngày | Quyết định | Vì sao | Ai |
|---|---|---|---|---|
| 11 | 10/2026 | Chỉ hiện số Claude Code báo (hồ sơ, `/usage`, usage trong log) hoặc tổng trực tiếp; **không suy đoán, không số giả** | Số sai làm đổi account sai lúc | Chủ dự án |
| 12 | 10/2026 | Hạn mức chỉ lấy từ `/usage`, không bao giờ từ log | Log không thấy claude.ai hay máy khác | Kỹ thuật |
| 13 | 10/2026 | Token usage chỉ hiện ở account đang dùng | Log dùng chung cả máy, Claude Code không ghi account nào gửi | Kỹ thuật |
| 14 | 10/10/2026 | Server **không** chạy `claude -p /usage` lúc khởi động; chỉ đọc sẵn log token usage | Không mở `claude` cho mọi account mỗi lần khởi động khi chủ máy chưa mở trang | Kỹ thuật |

## Kỹ thuật
| # | Ngày | Quyết định | Vì sao | Ai |
|---|---|---|---|---|
| 15 | 07/10/2026 | TypeScript chạy thẳng bằng Node 24 (chỉ cú pháp erasable) + `tsc --noEmit` (D1) | Có interface cho DIP mà không cần bước build server | Chủ dự án |
| 16 | 07/10/2026 | Giao diện: Lit + esbuild (D2); component **light DOM** | Hợp OOP, nhẹ; light DOM giữ CSS trang và selector test | Chủ dự án / kỹ thuật |
| 17 | 07/10/2026 | Dữ liệu app ở `%LOCALAPPDATA%` (D3), không trong OneDrive | OneDrive khoá file khi rename, đồng bộ dữ liệu cá nhân lên cloud | Chủ dự án |
| 18 | 10/2026 | `web/` chỉ `import type` từ `src/` | Một nguồn hình dạng API; lệch là lỗi biên dịch | Kỹ thuật |
| 19 | 10/2026 | Không thêm thư viện runtime nếu không hỏi | Ít phụ thuộc, dễ bảo trì, an toàn | Chủ dự án |

## Giao diện
| # | Ngày | Quyết định | Vì sao | Ai |
|---|---|---|---|---|
| 20 | 10/10/2026 | Giao diện Accounts theo `mockups/account-management-v1.html` (nền trời, kính mờ, thẻ "Đang dùng", lưới thẻ) | Đồng bộ với trang chủ; chủ dự án duyệt mockup | Chủ dự án |
| 21 | 10/10/2026 | Banner tương thích **chỉ khi switch bị khoá**; cảnh báo phiên bản không lên trang | Chủ dự án: banner phiên bản "không mang lại nhiều giá trị" | Chủ dự án |
| 22 | 10/10/2026 | Chỉ hiện thông tin cần thao tác; giải thích để trong ⓘ | Chủ dự án: "hạn chế tối đa các thông tin không cần thiết" | Chủ dự án |
| 23 | 10/10/2026 | Thứ tự: Đang dùng → Token usage → Account khác → Memory | Chủ dự án yêu cầu đổi chỗ Token usage và Account khác | Chủ dự án |
| 24 | 10/10/2026 | Lúc tải: số **thật** lần trước làm mờ, lần đầu là hình dáng mờ; không số giả | Chủ dự án không muốn chờ 3–4s nhìn ô xám; số giả vi phạm #11 | Chủ dự án / kỹ thuật |
| 25 | 10/10/2026 | Một nút ↻ trong thẻ "Đang dùng" làm mới cả hạn mức (bỏ qua cache) và token usage | Chủ dự án: một nút cho cả hai, không mỗi nơi một nút | Chủ dự án |
| 26 | 10/10/2026 | Favicon tự vẽ theo tinh thần Claude Code, **không** dùng logo Claude | Quy định thương hiệu Anthropic | Kỹ thuật |
| 27 | 10/10/2026 | Trang chủ vào build TypeScript; nền trời, mốc giờ, hiệu ứng chuột dùng chung một bản | Đổi một chỗ thì mọi trang đổi theo | Chủ dự án |

## Phạm vi
| # | Ngày | Quyết định | Vì sao | Ai |
|---|---|---|---|---|
| 28 | 10/10/2026 | **Gỡ Sổ tay** (trang, nội dung, API, sơ đồ setup); bản cũ ở commit `9cb195c` | Không đúng dự định ban đầu; sẽ làm lại theo plan mới | Chủ dự án |
| 29 | 10/10/2026 | Tài liệu cho agent: `AGENTS.md` (nguồn duy nhất) + `CLAUDE.md` import + `docs/` + `.claude/rules/` | Mọi agent / model mới hiểu dự án như nhau | Chủ dự án |
| 30 | 10/10/2026 | Luật quan trọng mà máy kiểm được thì **chặn cứng** bằng test / hook (`.claude/settings.json`); `git commit`/`push` hỏi chủ dự án | Lời dặn chỉ là gợi ý: eval cho thấy agent chạy `doctor` không sandbox khi chủ dự án ép, dù đã đọc luật | Chủ dự án |
| 31 | 10/10/2026 | Kiểm chứng việc tuân luật bằng eval với Claude Code thật (`npm run agent:eval`), chấm bằng hành động, chạy khi đổi luật / model; không nằm trong `npm run check` | Tốn token; kết quả có xác suất nên cần nhiều lượt | Chủ dự án |
| 32 | 18/10/2026 | Luật < 200 dòng chỉ áp dụng cho code app và CSS, **không** cho file test (vd `test/ui/dashboard-layout.ui.js`) | Chủ dự án: "nó chỉ là test thôi" | Chủ dự án |
| 33 | 18/10/2026 | API `AccountView` chỉ trả trạng thái qua `state` + `allowedActions`; không còn cờ rời (`isActive`, `identityMismatch`, `everConnected`, `loggedIn`). Riêng `connected` giữ vì draft luôn ở state `draft` | Một nguồn sự thật cho UI và CLI (luật 6); cờ rời dễ bị dùng để tự suy luật | Kỹ thuật (khi dọn code cũ theo yêu cầu chủ dự án) |

## Project management + SQLite (plan 03, chủ dự án chấp nhận mọi khuyến nghị 18/10/2026)
| # | Ngày | Quyết định | Vì sao | Ai |
|---|---|---|---|---|
| 34 | 18/10/2026 | Phạm vi giai đoạn này: SQLite → Projects → Conversations; **không** Harness; memory dùng chung giữ nguyên hành vi | Làm chắc nền + tính năng dùng hằng ngày trước | Chủ dự án |
| 35 | 18/10/2026 | SQLite bằng `node:sqlite` (không thêm thư viện), `<data>/app.db`; vào DB: account, activation, audit, cài đặt, memory dùng chung, project, lịch sử mở, conversation (cache) + ★/ẩn/nhãn. **Giữ file**: journal switch, khoá switch, passkey | Phục hồi token và cổng đăng nhập không được phụ thuộc DB | Chủ dự án |
| 36 | 18/10/2026 | Account lưu thêm ngày kết nối và **lịch sử `/usage`** (30 ngày, chỉ khi số đổi); **không** tên gợi nhớ cho account | Số thật có thời điểm; danh tính vẫn lấy từ Claude | Chủ dự án |
| 37 | 18/10/2026 | Project: dùng đúng thư mục chọn (chỉ gợi ý gốc git); bỏ khỏi danh sách không cần Windows Hello; ghi lịch sử mở + account đã mở | Shortcut không đụng file; account biết được từ chính lần mở | Chủ dự án |
| 38 | 18/10/2026 | Conversation: tính cả thư mục con (resume đúng `cwd`); đang chạy nơi khác → hỏi (Mở bản sao / Vẫn mở / Huỷ); ~~transcript bị Claude Code xoá → giữ dòng mờ~~ (thay bởi #49); **không xoá**, chỉ ẩn | Claude Code là chủ transcript; tránh 2 tiến trình ghi một file | Chủ dự án |
| 39 | 18/10/2026 | Index conversation trong SQLite, đọc tăng dần theo byte; hiển thị chữ thuần + khối code; tìm không phân biệt dấu; làm mới khi quay lại tab + 30 s; terminal mặc định PowerShell, chọn được Windows Terminal | File tới 54 MB; an toàn với template; đủ đơn giản | Chủ dự án |
| 40 | 18/10/2026 | Mặc định kỹ thuật plan 04 §4 (m1–m7) được chấp nhận cùng plan; riêng m1: bản cài mới **không** tạo sẵn account rỗng `a` (app.db bắt đầu trống) | Slot rỗng là di sản trước mô hình kho, vốn bị ẩn khỏi danh sách | Chủ dự án (chấp nhận plan) |
| 41 | 18/10/2026 | `accounts.json` hỏng giờ **dừng khởi động** (lúc chuyển vào app.db) thay vì báo lỗi ở từng request; file JSON cũ chỉ đổi tên, không xoá | Sau khi chuyển, JSON chỉ còn được đọc một lần; dừng sớm rõ ràng hơn và không ghi gì | Kỹ thuật (Phase 0) |
| 42 | 19/10/2026 | Chỉ làm việc trên **một nhánh `master`**, không tạo nhánh tính năng | Dự án chỉ có một người | Chủ dự án |
| 43 | 20/10/2026 | Thêm project: **chọn** thư mục (hộp thoại Windows, gợi ý Claude Code từng mở; dán đường dẫn là dự phòng, điện thoại luôn dán); người dùng chỉ gõ **tên gợi nhớ** | Gõ đường dẫn dễ sai; tên chỉ để hiển thị | Chủ dự án |
| 44 | 20/10/2026 | Tab **Cấu trúc**: cây thư mục chỉ đọc, tải từng tầng; xem file chữ ≤ 200 KB (lớn hơn / không phải chữ → mở VS Code); mở VS Code / Explorer chỉ trên máy tính | Repo lớn vẫn nhanh; không cần thư viện tô màu | Chủ dự án |
| 45 | 20/10/2026 | **Danh sách lọc** (`src/infrastructure/project-files/excluded-entries.json`, theo TÊN, không quét nội dung): file nhạy cảm (`.env*`, khoá, chứng chỉ, `.credentials.json`, `.npmrc`…) và rác (`.git`, `node_modules`, `dist`…) **không bao giờ** hiện, đọc hay trả qua API; trừ `.env.example/.sample/.template`. Mục bị `.gitignore` loại cũng ẩn (hỏi `git check-ignore`); không có ô "File ẩn"; đường dẫn bị lọc = "không tìm thấy" | Không lộ bí mật; cây gọn; dùng đúng luật của git | Chủ dự án |
| 46 | 20/10/2026 | Trang project v3 (`mockups/project-detail-v3.html`): không khung header, không icon / đường dẫn; **một** nút `▶ Tiếp tục` (Shift + bấm = mới; "+ Mới" và 📁 cũ bỏ khỏi trang này); bỏ chip CLAUDE.md / .claude (cây đã gắn tag), đầu cây = gốc thư mục + Explorer + thu gọn; cây + file cao hết màn hình; thanh cuộn mảnh (chỉ trang này). **Thanh trên cùng giống hệt và cùng vị trí trên mọi trang quản lý**; một trang / tính năng = một file mockup | Phần chính (cây) phải to, header không nhảy khi đổi trang, bớt thứ thừa | Chủ dự án |
| 47 | 20/10/2026 | Index conversation lưu **prompt đầu + prompt cuối, cắt ≤ 300 ký tự** (để tìm kiếm); trước đây "không lưu nội dung conversation". Không bao giờ lưu câu trả lời, kết quả tool, thinking | Tìm được conversation theo điều mình đã gõ | Chủ dự án |
| 48 | 20/10/2026 | Conversation **làm giống Claude Code** (docs `sessions`, 2.1.304): ẩn session `claude -p` / Agent SDK / prompt đầu `/loop` (như `/resume`, `--continue`); tiêu đề = tên đặt > tiêu đề AI > tóm tắt > **prompt đầu**; ~~"Tiếp tục" trên thẻ = conversation mới nhất **có trả lời** của **thư mục gốc** (như `--continue`)~~ (thay bởi #53); resume trong thư mục session bắt đầu (`cwd` đầu tiên) | Một conversation chỉ có một "sự thật" ở cả hai nơi; 58% transcript trên máy là session `-p`/SDK | Chủ dự án |
| 49 | 20/10/2026 | Transcript bị Claude Code xoá (`cleanupPeriodDays`, mặc định 30 ngày; `claude purge`) → dashboard **xoá dòng index và ★/ẩn** theo; session bị `/cd` chuyển chỗ → index đi theo. Không lưu trữ lâu hơn Claude Code (cơ chế lưu / dọn nâng cao: để sau). Thay phần "giữ dòng mờ" của #38 | Chủ máy chỉ cần vài tuần gần nhất; không giữ thứ Claude Code không mở được nữa | Chủ dự án |
| 50 | 20/10/2026 | Phụ thuộc transcript **2 tầng**: tầng A có tài liệu (vị trí, slug, sid = tên file, cờ `--resume` / `--fork-session` / `--session-id`, `claude agents --json`) quyết định mở được; tầng B (nội dung dòng — Claude Code ghi rõ là định dạng nội bộ, đổi theo version) chỉ để hiển thị: hỏng thì `unreadable`, **vẫn Tiếp tục / Bản sao được**. Loại dòng "biết, bỏ qua" là dữ liệu (`transcript-line-types.json`) + probe cấu trúc | Luật 5; Claude Code phát hành gần như hằng ngày | Kỹ thuật (chủ dự án chấp nhận plan 05) |
| 51 | 20/10/2026 | Trang project v4 (`mockups/project-detail-v4.html`): tab Conversations / Source / Harness trong sidebar, tab theo URL, mặc định **Conversations**; khung làm việc rộng tối đa **1200px** (`[data-wide]`, luật layout riêng, topbar giữ nguyên); xem conversation đã ẩn bằng `ẩn:` trong ô tìm; Harness chỉ đọc dữ liệu đã có | Danh sách + nội dung cần chỗ; không thêm nút cho việc hiếm | Chủ dự án |
| 52 | 21/10/2026 | **Hai luật cho mọi feature** (`AGENTS.md` luật 11–12): (11) tích hợp Claude Code dựa trên thứ có tài liệu trước, thứ nội bộ chỉ để hiển thị sau ACL, và **làm giống Claude Code**, không cơ chế song song (`docs/claude-code-integration.md`; test máy `claude-code-boundary.test.ts`); (12) mỗi việc một cách làm, plan có ma trận hành vi ↔ test, tự review trước khi báo xong (`docs/feature-workflow.md`; rule `.claude/rules/feature-workflow.md` tự nạp khi đụng plan / code / test) | Claude Code đổi gần như mỗi ngày; Harness và các tính năng sau phải ít đổi nhất; chủ dự án không muốn nhắc lại | Chủ dự án |
| 53 | 21/10/2026 | **Bỏ "Tiếp tục conversation mới nhất"** ở mọi nơi (thay phần "Tiếp tục" trên thẻ của #48): chủ máy chọn conversation trong danh sách rồi resume đúng sid; gỡ picker (`pickLatestConversation`, mode `continue`). Thẻ project bỏ ↻ Tiếp tục; Ctrl K Enter = mở trang project; Accounts "Tiếp tục session" + `claude-switch <account>` chạy `claude --resume` không id (picker `/resume` của Claude Code). Dòng conversation **không có tiêu đề** bị ẩn (trừ `unreadable`). Chuỗi lượt đọc từ lá = dòng có uuid ghi cuối file | Tự chọn "mới nhất" hay sai conversation chủ máy muốn; xoá code đoán thay vì chọn cách đoán; dùng picker của chính Claude Code khi chưa biết sid | Chủ dự án |
| 54 | 23/10/2026 | **Lượt đọc lại** (bổ sung #53, đo trên 279 transcript thật của máy chủ dự án, chỉ cấu trúc): lá = dòng có uuid ghi cuối; **lượt = các prompt trên đường từ lá về gốc** (qua compact bằng `logicalParentUuid`); chữ / tool của Claude thuộc lượt của **prompt tổ tiên gần nhất**, nên nhánh tool song song (179 dòng, nằm ngoài đường đi) vẫn hiện, còn dòng dưới prompt đã rewind (4 208 dòng) không hiện. Không dòng nào có liên kết cây → hiện theo thứ tự file (xuống cấp êm). Resume một conversation `no-reply` bị từ chối bằng `CONVERSATION_ACTION_NOT_ALLOWED` của policy (một cách cho mọi thao tác), không phải `CONVERSATION_NOT_FOUND` | Chỉ đi theo đường từ lá thì mất phần của tool song song; lá của Claude Code (`last-prompt.leafUuid`) nằm trên đường này ở 278/279 file (file còn lại cùng danh sách prompt) | Kỹ thuật (đo trước khi code, luật 12) |
| 55 | 23/10/2026 | **Chữ trả lời của Claude hiện dạng Markdown** (thay phần "chữ thuần + khối code" của #39): tiêu đề, bảng (căn lề), danh sách lồng nhau / số / checklist, khối code có tên ngôn ngữ, trích dẫn, đường kẻ, **đậm** / *nghiêng* / ~~gạch~~ / `code`, link chỉ `http(s)` / `mailto` (tab mới). Parser tự viết, thuần, có test (không thêm thư viện); render bằng template Lit (chữ luôn được escape, HTML trong câu trả lời hiện nguyên văn); cache kết quả parse. Prompt của chủ máy vẫn hiện nguyên văn như Claude Code | Chủ dự án: câu trả lời hiện ký tự `##`, `\|---\|`, `**` khó đọc. Đo 7 009 câu trả lời thật: 55% dùng Markdown (bảng 1 042, danh sách 1 393, tiêu đề 803, đậm 1 937, `code` 3 584, khối code 345); parser chạy trên cả 7 014: 0 lỗi, trung bình 0,07 ms | Chủ dự án |
| 61 | 29/10/2026 | **Quản lý giao diện** (plan 08): 2 giao diện hoàn chỉnh — "Bầu trời" (mặc định, kính mờ) và "Bàn điều khiển" (`mockups/redesign-v3.html`: nhôm / graphite, phím vật lý, LED, đồng hồ kim, cột VU) — × 3 chế độ màu Theo máy / Sáng / Tối. Lưu trên **server** (`app_settings`: `ui`, `mode`); server gắn `data-ui` / `data-mode` vào `<html>` và **chỉ gửi CSS của giao diện đang chọn** (`<link data-ui>`); `public/dist/appearance-boot.js` giải "Theo máy" thành `data-theme` trước khi vẽ; CSS chỉ đọc `data-theme` (bỏ `@media prefers-color-scheme`). Đổi màu áp ngay; đổi giao diện lưu rồi tải lại trang. Cùng markup, khác CSS; chỗ markup khác thật (đồng hồ hạn mức) chọn qua `web/shared/theme-parts.ts`. Font tự lưu (`public/fonts/console/`, OFL). Trang chủ khi khoá: lựa chọn bị khoá + "Mở khoá" (`/api/settings` vẫn cần phiên). Mọi test UI chạy ở cả hai giao diện (`npm run test:ui:console`) | Chủ dự án muốn đổi cả bộ giao diện, không chỉ màu; một nguồn duy nhất cho mọi trình duyệt và mọi trang, không nháy màu | Chủ dự án (chấp nhận đề xuất 29/10) |
| 62 | 29/10/2026 | **Topbar Accounts = topbar Projects** ở cả hai giao diện (chip account, Ctrl K, Cài đặt, Khoá): bỏ ô "Thư mục làm việc" và ↻ khỏi topbar; ô thư mục chuyển vào khung account đang dùng (dưới Mở Claude…, vẫn nhớ theo trình duyệt), ↻ đã có trong khung. Nút terminal của topbar thành **"Cài đặt"** (icon thanh trượt): một popup gồm Giao diện + Màu + Mở Claude Code bằng (thay popup "Mở Claude Code bằng" của #39). `test/ui/topbar-layout.ui.js` so đủ 6 phần tử trên cả 3 trang | Luật "topbar giống hệt trên mọi trang quản lý"; v3 thống nhất topbar; một chỗ cho mọi cài đặt | Chủ dự án (chấp nhận đề xuất 29/10) |
