# Handoff — Conversations review vòng 2 + plan 06 (terminal trong trang) · 2026-10-24 22:15

> Dành cho agent tiếp theo. Đọc hết file này, rồi `AGENTS.md`, `README.md`, `plans/05-conversations-implementation.md`
> (§12, ma trận §11), `plans/06-web-terminal.md`, `docs/decisions.md` #55–58. Handoff trước: `handoffs/2026-10-23_2130-conversations-phase-2.md`.
> `npm run check` xanh lúc 22:10: 374 test unit / characterization + 42 test UI. Chưa chạy lại `npm run test:real-claude` (không đụng phần gọi Claude).

## 1. Đang ở đâu
- **Conversations (plan 05)**: code xong, **chờ chủ dự án test trên UI thật** (cần khởi động lại server, xem §5). Còn 1 hạng mục chờ
  quyết định: số conversation trên thẻ project.
- **Terminal trong trang (plan 06)**: plan + mockup xong, **chờ chủ dự án review vòng cuối**. Chưa code gì (Phase 0 chưa bắt đầu).
- **Chưa commit** (chỉ commit khi chủ dự án bảo): xem §3.

## 2. Đã làm từ handoff trước
| Khi | Việc | Trạng thái |
|---|---|---|
| 23/10 | Markdown cho câu trả lời của Claude (quyết định 55) | commit `f8ccaae` |
| 23/10 | Review code trước khi đóng feature (không đổi hành vi) | commit `15f0bbf` |
| 24/10 | Nghiên cứu "chat ngay trên UI" → chọn terminal thật trong trang (node-pty + xterm.js), quyết định 57–58, plan 06, mockup `mockups/chat-v1.html` | chưa commit |
| 24/10 | Luật mockup: mỗi lần "tạo mockup" = file mới `mockups/<feature>-v<N>.html` (quyết định 56, `AGENTS.md`) | chưa commit |
| 24/10 | Gỡ bản thử Phase 0 của plan 06 làm trước khi được duyệt (5 gói xterm / node-pty, luật depcruise, `web-terminal-harness.mjs`): sai plan (xterm từ CDN, gọi `claude` không qua `ClaudeCliRunner`, mặc định home thật, lint đỏ). Bản lưu tạm ở scratchpad của phiên (patch), không cần giữ | chưa commit (đã gỡ khỏi cây) |
| 24/10 | Review sâu conversations vòng 2, **3 sửa, mỗi cái test đỏ trước** (bảng dưới) | chưa commit |

| Sửa | Lỗi | File | Test |
|---|---|---|---|
| 1 | "Đọc tất cả" lúc khởi động chạy song song với lần đọc của một project → đọc file 2 lần, lần xong trước xoá tiến độ của lần kia nên số trên tab hiện khi chưa đọc xong | `src/application/conversations/conversation-indexer.ts` | `test/unit/application/conversations.test.ts` "waits for it" |
| 2 | Đang xem trang cũ ("Xem cũ hơn") mà Claude Code ghi thêm → mất trang cũ, nhảy xuống cuối | `web/project-detail/conversations/conversations-data.ts`, `components/conversation-pane.ts` | `test/ui/project-conversations.ui.js` "writes more while" |
| 3 | Khối code / bảng rộng dùng thanh cuộn mặc định (dày, có mũi tên) → dùng `.thin-scroll` có sẵn | `components/markdown-view.ts` | `test/ui/project-conversations.ui.js` "the list: days" |

## 3. Thay đổi chưa commit (đề xuất 2 commit)
| Commit đề xuất | File |
|---|---|
| `fix(conversations): ...` (3 sửa ở §2) | `conversation-indexer.ts`, `conversations-data.ts`, `conversation-pane.ts`, `markdown-view.ts`, 2 file test, `plans/05-conversations-implementation.md`, `docs/project-roadmap.md`, `database/erd.html` (mô tả cột cập nhật theo quyết định 50, 53, 54; schema không đổi, vẫn v4), `src/application/ports/launch-log.ts` (chú thích `continue`) |
| `feat(rules): ...` (luật mockup + plan 06; không dùng `docs` / `chore`) | `AGENTS.md`, `docs/decisions.md`, `docs/design-guidelines.md`, `plans/06-web-terminal.md`, `mockups/chat-v1.html` (`mockups/project-detail-v5.html` đã xoá) |

## 4. Bẫy gặp trong phiên này
| Bẫy | Cách tránh |
|---|---|
| Test UI dựa vào làm mới 30 s → chậm 30 s, dễ chập chờn | Làm mới bằng `focus` lặp trong `waitFor` cho tới khi thấy (lần đầu có thể còn trả từ index cũ) |
| Ảnh chụp test UI không hiện thanh cuộn | Kiểm bằng class + `scrollWidth > clientWidth`, ghi rõ "chưa nhìn bằng mắt" |
| Một phiên / người khác bắt đầu code plan chưa duyệt | Đối chiếu `git status` với plan trước khi review; code không đúng plan thì gỡ và báo |
| Máy sleep giữa lệnh nền | Xem lại `git status`, file output, chạy lại check |

## 5. Việc còn lại
| # | Việc | Ai |
|---|---|---|
| 1 | Test conversations trên UI thật: khởi động lại server (`npm start` lại, hoặc `npm run dev` tự build) rồi F5; thử 3 sửa ở §2 | Chủ dự án |
| 2 | Quyết định: số conversation trên thẻ project (thêm = mockup mới `mockups/projects-v<N>.html`, hay bỏ khỏi plan) | Chủ dự án |
| 3 | Commit theo §3 khi chủ dự án đồng ý | Agent |
| 4 | Review plan 06 vòng cuối; còn 5 điểm cần sửa trong plan (dưới) | Chủ dự án → agent |
| 5 | Sau khi duyệt: plan 06 Phase 0 làm lại đúng §3, §9 (gói qua `ClaudeCliRunner` / `claudeEnvFor`, xterm phục vụ cùng origin, sandbox) | Agent |
| 6 | Sau đó: Harness (feature riêng), Sao lưu (chưa có remote) | Chủ dự án chọn |

Plan 06, điểm cần sửa trước khi code (tìm thấy khi review, chưa sửa):
1. K4 cách T2: `CLAUDE_CODE_BS_AS_CTRL_BACKSPACE=1` có thể ngược với tài liệu (`=0`) → đối chiếu docs rồi thử thật ở Phase 0.
2. Đoạn code T3 so `key.key === '\x7f'` (lẫn tên phím với byte) → viết theo `onData`.
3. "HTTP keep-alive giữ thứ tự" sai khi `fetch` song song → POST tuần tự + `seq`.
4. Phương án F1 (tự dừng bất kể trạng thái) trái Q2 "không dừng session đang chạy" → mặc định F2/F3 hoặc hỏi chủ dự án.
5. §9.1b lẫn nhiều câu tiếng Anh → viết lại tiếng Việt.

## 6. Câu hỏi đang mở cho chủ dự án
1. Số conversation trên thẻ project (§5.2).
2. Từ handoff trước, chưa trả lời: ngân sách bộ nhớ 30 MB (RSS 24–34 MB) chấp nhận chưa; `claude-switch <account> -p "..."` có cần giữ không.
3. Thanh cuộn mảnh trong khối code có đủ thấy trên máy thật không (đậm hơn = đổi chung cả trang).
