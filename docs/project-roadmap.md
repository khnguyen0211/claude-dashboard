# Project roadmap

Trạng thái hiện tại và việc tiếp theo. Cập nhật khi một việc xong hoặc phát sinh (Definition of Done).
Lịch sử chi tiết các phase refactor: `plans/02-clean-code-refactor.md`.

_Cập nhật: 26/12/2026._

## Đã xong
| Khi | Việc |
|---|---|
| 07–10/10/2026 | Refactor Phase 0–5 (sửa lỗi mất token, test lưới an toàn, TypeScript, Ports & Adapters, ACL Claude Code, use case + saga, frontend Lit) |
| 10/10/2026 | Giao diện Accounts mới theo mockup; chỉ thông tin cần; banner chỉ khi switch bị khoá |
| 10/10/2026 | Tải không chờ trống (số lần trước làm mờ, hình dáng mờ), server đọc sẵn log; nút ↻ làm mới hạn mức + token usage |
| 10/10/2026 | Favicon riêng; gỡ Sổ tay cũ; trang chủ vào build TypeScript, nền trời / mốc giờ / hiệu ứng dùng chung |
| 10/10/2026 | Tài liệu cho agent: `AGENTS.md`, `docs/`, `.claude/rules/`, test luật dự án |
| 10/10/2026 | Kiểm chứng agent tuân luật: hook chặn cứng (luật 1, 8, commit, check khi dừng), eval với Claude thật, rà lịch sử phiên (`docs/agent-evals.md`) |
| 18/10/2026 | Dọn code chết (quét bằng TypeScript language service: export / member / file / CSS / mã lỗi / route không ai dùng); hợp đồng API `AccountView` bỏ `isActive`, `identityMismatch`, `everConnected`, `loggedIn`, `configDirExists` (dùng `state`, `accountUuid`); `connected` giữ cho popup kết nối (draft) |
| 18/10/2026 | **Plan 04 Phase 0 (SQLite)**: `app.db` thay `accounts.json`, `session-activations.json`, `shared-memory-projects.json`, `audit.jsonl` (chuyển một lần, đã thử trên bản copy dữ liệu thật: 2/2 account, 2/2 activation, 13/13 audit khớp); lịch sử `/usage` (`GET /api/accounts/limits/latest`), cài đặt (`/api/settings`); UI giống hệt (so pixel) |
| 20/10/2026 | **Plan 04 Phase 1 (Projects)**: bảng `projects`, `launches`; API `/api/projects*` (memory chuyển sang `/api/memory-shares/*`); trang `/manage/projects/`: thẻ project, Tiếp tục / Mới, thêm từ gợi ý, sửa / ghim / bỏ, Ctrl K, chọn PowerShell / Windows Terminal; test bấm thật + bố cục 4 độ rộng |
| 20/10/2026 | **Chọn thư mục + tab Cấu trúc**: hộp thoại chọn thư mục Windows, gợi ý gọn, `restart.bat`; trang `/manage/projects/detail/?id=`: cây thư mục chỉ đọc, xem file, VS Code / Explorer, danh sách lọc (quyết định 43–45) |
| 20/10/2026 | **Trang project v3** (mockup project-detail-v3, đã gỡ 22/11/2026): bỏ khung header, một dòng tên + một nút `▶ Tiếp tục`, cây + file cao hết màn hình, đầu cây là gốc thư mục (bỏ chip), thanh cuộn mảnh; topbar giống hệt trang Projects (thêm nút ⌨) + test vị trí topbar giữa các trang (quyết định 46) |
| 20/10/2026 | **Plan 05 Phase 1 — Xem (conversations)**: Claude Code thật 2.1.304 trả lời bảng K (test hợp đồng + fixture đã làm sạch); đọc transcript tăng dần vào index SQLite (v3), giống `/resume` (quyết định 47–51); API danh sách + ★/ẩn; trang project v4: tab Conversations / Source / Harness trong URL, khung 1200px (`[data-wide]`); probe định dạng transcript trong `doctor`; sửa bug: `claude` mở từ trong một session Claude Code không ghi transcript (biến môi trường kế thừa) |
| 21/10/2026 | Luật 11–12 cho mọi feature (quyết định 52); plan 05 Phase 2 bỏ "Tiếp tục mới nhất" (quyết định 53) |
| 23/10/2026 | **Plan 05 Phase 2 — Đọc và mở (conversations)**, chờ chủ dự án review: đọc lại các lượt (nhánh đang dùng, nhánh tool song song, qua mốc compact; quyết định 54, đo trên 279 transcript thật), Xem cũ hơn; ▶ Tiếp tục / ⑂ Bản sao conversation đã chọn ở thư mục Claude Code cất nó; popup đang chạy (terminal / nền); gỡ mọi chỗ đoán "mới nhất" (thẻ, Ctrl K, Accounts, `claude-switch`); ẩn dòng không tiêu đề; kiểm bằng Claude thật; đo hiệu năng §10 |
| 25/10/2026 | `learning/`: site học Claude Code cá nhân (khái niệm, case study sample-app, cẩm nang, đọc transcript); không thuộc app |
| 25/10/2026 | **Plan 07 Phase 1 — Cache guard**, chờ chủ dự án review: status line hiện cache ấm / nguội, hook chặn prompt khi cache nguội + session lớn (quyết định 59); kiểm bằng Claude Code 2.1.310 thật |
| 29/10/2026 | **Plan 08 — Quản lý giao diện**: 2 giao diện ("Bầu trời", "Bàn điều khiển" theo mockup redesign-v3 (đã gỡ 22/11/2026)) × Theo máy / Sáng / Tối, lưu trên server, áp mọi trang không nháy màu; topbar Accounts = Projects (quyết định 61–62); nút "Giao diện" trên mọi trang, tab đang mở đổi theo ngay (quyết định 63); mọi test UI chạy ở cả hai giao diện |
| 11/11/2026 | **Plan 09 — Rẽ nhánh conversation từ một lượt**, chờ chủ dự án review: "⑂ Rẽ nhánh từ đây" dưới mỗi lượt → conversation mới `1…N` + mở terminal, bản gốc giữ nguyên (Agent SDK `forkSession`, quyết định 64); bảng `turn_branches` + audit để tracking; Claude Code thật 2.1.322 trả lời K1–K7 (nhánh nhớ lượt đã giữ, không biết lượt đã bỏ); sửa luật lá của transcript (dòng tiêu đề SDK có uuid). Báo cáo: `plans/reports/turn-branch-implementation-report-2026-11-11.md` |
| 13/11/2026 | **Chuẩn bị public** (quyết định 65–66): dữ liệu mẫu chỉ `@example.com` / `C:\Users\owner` / `sample-app`; `.gitattributes`, `.npmrc` (Node ≥ 24); README có mục Cần có + Bắt đầu nhanh; lỗi khởi động server in lý do tiếng Việt; mở terminal khi chưa cài Claude Code báo `CLAUDE_NOT_FOUND` |
| 22/11/2026 | **Thiết kế lại UI — vòng mockup 1**: gỡ mọi mockup cũ; vòng re-structure-v1 (13 hướng, đã xoá sau khi chọn); luật mockup mới (quyết định 67) |
| 22/11/2026 | **Thiết kế lại UI — chọn base "TTY"** (quyết định 68): sau 13 hướng, chủ dự án chọn v11 → `mockups/staging-1/v1/` |
| 22/11/2026 | **Thiết kế lại UI — CHỐT** (quyết định 69): `mockups/staging-1/v1/` là bản đã duyệt, logo "Meter" (`mockups/staging-1/shared/brand/`), homepage = dải thời gian + launcher có bản thu nhỏ cửa sổ thật / màn khoá đồng hồ lớn; xoá các vòng mockup khác. Tiếp theo: plan + code theo bản này |
| 12/12/2026 | **Plan 10 — Chi tiết `/usage`**, chờ chủ dự án review: sửa lỗi không đọc được hạn mức khi Claude Code đổi định dạng; hiện tiến độ phiên / tuần và mục "Đang ngốn hạn mức" (quyết định 70, `plans/10-usage-details.md`) |
| 25/12/2026 | **Plan 11 — Giao diện "Quản trị"** (mockup v15, quyết định 71), **chờ chủ dự án review trên app thật**: nay là **giao diện mặc định** (quyết định 72); còn lại: gỡ giao diện không dùng, "Memory dùng chung" có giữ không (`plans/11-admin-ui.md` §5) |
| 25/12/2026 | **Plan 12 — Giao diện "Hải đăng" và hai ngôn ngữ** (mockup admin-refresh-v1 v4, quyết định 73–74), **chờ chủ dự án review trên app thật**: thay da của "Quản trị", trang chủ mới có dữ liệu sau khi mở khoá, tiếng Anh mặc định + tiếng Việt cho mọi giao diện. Chưa làm: CLI hai ngôn ngữ |
| 25/12/2026 | **Chỉ còn một giao diện** (quyết định 79): gỡ "Bầu trời", "Bàn điều khiển", nút "Giao diện" và cài đặt `ui`; file của "Hải đăng" về `dashboard/`, `public/styles/`; kịch bản test còn giá trị chuyển sang giao diện mới. Icon Pixel (77), menu đổi trang tại chỗ (76), nước gợn (75) |
| 25/12/2026 | **Plan 13 — Cảnh theo mùa và lễ** (quyết định 80, 81), chờ chủ dự án review: bốn mùa + Tết, Valentine, Trung thu, Halloween, Giáng sinh, mỗi cái một gói cắm vào; ở trang chủ và trang quản lý; màu cả giao diện theo gói |
| 25/12/2026 | **Plan 14 — Trang Projects: danh sách hoặc thẻ** (quyết định 84), chờ chủ dự án review: 5 dòng mỗi project, project lâu không dùng gập sẵn, đầu nhóm dính khi cuộn |
| 25/12/2026 | **Plan 15 — Nhạc nền theo cảnh** (quyết định 85), chờ chủ dự án nghe: 9 mùa / lễ + tiếng biển, tắt sẵn, trình duyệt tự tạo |
| 25/12/2026 | **Bốn skill dùng lại được** (quyết định 86): ý tưởng, cảnh WebGL, gói theme, nhạc trình duyệt tự tạo; bài học: `docs/signature-experience.md` |
| 25/12/2026 | **Plan 16 — Mỗi terminal một account** (quyết định 87–90), chờ chủ dự án dùng thử: popup chọn account khi mở project, chạy song song; terminal sạch sau switch; cache guard biết account đã đổi. Kiểm bằng Claude Code 2.1.358 với hai account thật |
| 26/12/2026 | Console, script, CLI, cache guard chỉ dùng tiếng Anh (quyết định 91); **Open Claude / Resume a session hỏi thư mục + account** (quyết định 92); hải đăng và trăng không còn bị mép khung cắt |
| 26/12/2026 | **Plan 18 — Sửa triệt để và refactor** (quyết định 96–99): mọi lỗi của review kiến trúc cùng 5 lỗi mới tìm thấy khi làm; mở terminal một cách ở mọi trang; trang project là một app, gọi mỗi API một lần; gỡ API memory; `web/` đổi tên thư mục và có luật phân tầng. Chờ chủ dự án bấm tay |
| 26/12/2026 | **Plan 19 — Nâng cấp harness** (quyết định 100): luật 13, plan ba file có máy kiểm, cổng tĩnh, test giết tiến trình thật, test đột biến, reviewer độc lập |
| 26/12/2026 | **Plan 20 — Màn mở đầu của landing page** (quyết định 101): hết hai hải đăng khác cỡ chồng nhau khi mở hoặc reload; biển hiện trước, tháp tới sau. **Repo gọn lại** (quyết định 102): ghi chú làm việc rời git, README tiếng Anh, script theo thư mục |

## Tiếp theo (chủ dự án chọn thứ tự)

> **Landing page** (plan 17): đã đăng 26/12/2026 ở https://khnguyen0211.github.io/claude-dashboard/
| Việc | Ghi chú |
|---|---|
| **Cache guard — phần còn lại của Phase 2** | Đã làm: guard biết account đã đổi (plan 16). Còn: nhắc khi hạn mức phiên ≥ 85%, hộp thoại switch hiện số token mỗi session phải ghi lại (`plans/07-cache-guard.md` §7: 1a, 2b). Chờ duyệt |
| **Sao lưu ghi chú** | Code đã có GitHub. `plans/`, `mockups/`, `handoffs/`, `learning/` chỉ còn trên máy và OneDrive (quyết định 102) |
| **Trang chủ của app: ảnh nhớ từ lần trước** | `web/scene/first-picture.ts` không nhớ tỉ lệ cửa sổ: đổi cỡ cửa sổ rồi mở lại có thể lệch hình một lần (cùng loại lỗi với plan 20). Mới đọc code, chưa đo |
| **Conversations — review Phase 2** | Chủ dự án review (`plans/05-conversations-implementation.md` §12 "Phase 2 xong"; review sâu vòng 2 ngày 24/10 sửa 2 lỗi); còn chờ quyết định: số conversation trên thẻ project (chưa có trên mockup) |
| **Claude Code trong trang** (terminal thật trong trình duyệt) | `plans/06-web-terminal.md`, mockup chat-v1 (đã gỡ 22/11/2026, còn trong git), quyết định 57–58. **Chờ chủ dự án review plan vòng cuối**, rồi Phase 0 (kiểm K9–K16, thử gõ tiếng Việt) |
| **Harness** | Feature riêng, theo `docs/claude-code-integration.md` |
| **Sổ tay Claude Code mới** | Chờ plan của chủ dự án (bản cũ: commit `9cb195c`) |
| **Design system** | Gom mọi màu / bo góc / chuyển động thành token, trang mẫu UI (còn: icon SVG thay ký tự ▶ ⑂ ★ ở trang project) |

## Việc dở / nợ kỹ thuật
- `test/real-claude/parallel-accounts.real.js` chưa chạy lại trên code của plan 18: cần account thứ hai khác account của máy (`CAD_REAL_SECOND_ACCOUNT=<id>`). 6 file còn lại xanh 26/12/2026 (2.1.358).
- `claude-switch` sang account mất đăng nhập đóng session rồi mới từ chối (plan 18, nhật ký).
- Switch tắt cứng Claude Code: nếu đúng lúc nó đổi token thì account có thể mất đăng nhập. Chưa có cách chặn.
- Eval agent: chạy lại khi đổi luật / model; kịch bản B có điểm yếu đã biết ở `docs/agent-evals.md` (mỗi kịch bản 1–2 lượt mỗi model là ít để kết luận chắc).
- Test đối chiếu với file mẫu của từng version Claude Code (`test/fixtures/claude-code/<version>/`) chưa có.
- `process.platform` còn ở `src/infrastructure/os/kill-process-tree.ts`, `process-terminator.ts` (chưa tách theo OS; chỉ dùng Windows).
- Độ phủ thấp: `open-console-window.ts`, `claude-terminal-launcher.ts`, `auth-routes.ts`, `dev-live-reload.ts`.
- VS Code extension chưa đặt `claudeCode.initialPermissionMode`.

## Câu hỏi mở cho chủ dự án
1. Phân loại 11 key trong `~/.claude.json` mà `claude-switch doctor` báo (theo account hay dùng chung):
   `autoCompactWindowsCache`, `cachedChromeExtensionInstalled`, `cachedExperimentData`,
   `cachedExperimentFeatures`, `cachedGrowthBookFeatures`, `cachedGrowthBookFeaturesAt`, `hasVisitedPasses`,
   `lastPlanModeUse`, `passesLastSeenRemaining`, `passesUpsellSeenCount`, `promoStartupStatusCache`.
2. Trang chủ sẽ thành "workspace" nhiều ứng dụng? (`docs/project-overview-pdr.md` § Hướng phát triển)
3. Tên / email git hiện trong mọi commit của repo public: giữ hay dùng địa chỉ noreply của GitHub?
4. **Trước khi quảng bá landing page** (`plans/17-landing-page.md`): tên sản phẩm ("Claude" là nhãn hiệu của Anthropic); đọc lại điều khoản hiện hành của Anthropic về dùng nhiều account và công cụ bên thứ ba.
