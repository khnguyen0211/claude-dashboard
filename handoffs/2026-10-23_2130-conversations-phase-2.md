# Handoff — Conversations, Phase 2 xong · 2026-10-23 21:30

> Dành cho agent tiếp theo. Đọc hết file này, rồi `AGENTS.md`, `README.md`, `plans/05-conversations-implementation.md`
> (§0.3, §5.6, §5.9, §11.1, §12 "Phase 2 xong"), `docs/decisions.md` #53–54. Handoff trước: `handoffs/2026-10-20_2351-conversations-phase-1.md`
> (một phần đã cũ: picker bị gỡ, dòng "(không có prompt)" đã chốt là ẩn).
> `npm run check` xanh: 367 test unit / characterization + 41 test UI. `npm run test:real-claude` chỉ chạy file mới `conversations.real.js` (xanh).

## 1. Đang ở đâu
- Plan 05 **Phase 2 (bước 6–8) xong**, chờ chủ dự án review. Phase 1 chủ dự án đã review ("khá clear và ổn").
- Còn **một hạng mục chờ quyết định**: số conversation trên thẻ project (plan 4.2 → 8). Không có trên mockup đã duyệt nên chưa làm.

## 2. Đã làm
| Bước | Nội dung | File chính |
|---|---|---|
| 6.0 | Đo cấu trúc 279 transcript thật (chỉ đếm). `leafUuid` trên đường từ lá cuối 278/279; **179 dòng của nhánh tool song song nằm ngoài đường đi** → đổi luật (quyết định 54) | script tạm, số liệu trong plan §12 |
| 6.1 | Parser trả `link {id, parent}` (không đổi facts → **không tăng `READER_VERSION`**) · `ActiveChain` (prompt trên đường + dòng theo prompt tổ tiên gần nhất; không có liên kết cây → thứ tự file) · `TranscriptTurnReader` (LRU 8, quét tiếp, đọc lại theo byte) · domain `foldTurns` | `conversations/transcript-active-chain.ts`, `transcript-turn-reader.ts`, `domain/conversation/conversation-turns.ts` |
| 6.2 | `TranscriptStore.readPage` → `ConversationQueries.read` → `GET /api/projects/:id/conversations/:sid?before=` · mã `TRANSCRIPT_UNREADABLE` (422) · `optionalQueryIndex` | `conversation-queries.ts`, `conversation-routes.ts`, `request-fields.ts` |
| 7.1 | `LaunchProject` nhận `LaunchRequest` (`new` / `resume` / `fork` + `ifRunning`); `openAs` trong policy (review code: một luật cho cả resume / fork); `ClaudeSessionSpec.fork {copyId}` → `--fork-session --session-id`; cwd = `homeCwd` nếu còn; nối dây chuyển sang `conversation-services.ts` (chung cache "đang chạy") | `launch-project.ts`, `conversation-policy.ts`, `claude-session-opener.ts` |
| 7.2 | Gỡ `ConversationPicker`, `pickLatestConversation`, mode `continue` của launch, lệnh con `claude-switch pick`; Accounts "Tiếp tục session" = `claude --resume`; `.ps1` không `-Session` = `claude --resume`; thẻ chỉ `+ Mới`; Ctrl K Enter = trang project; ẩn dòng không tiêu đề (đỏ trước) | `claude-terminal-launcher.ts`, `claude-switch-cli.ts`, `claude-switch.ps1`, `project-card.ts`, `quick-launcher.ts`, `conversation-rules.ts` |
| 7.3 | Khung lượt (`conversation-turns.ts`, `turn-view.ts` thuần), nút ▶ Tiếp tục / ⑂ Bản sao theo `allowedActions`, `<running-dialog>` (409 → hỏi; nền chỉ bản sao), Xem cũ hơn giữ vị trí cuộn; điện thoại: nút xuống hàng riêng | `web/project-detail/conversations/**`, `dashboard/project-conversations.css` |
| 7.4 | Claude thật: resume / fork / new bằng `openClaudeSession`, `claude agents --json` báo đúng id (bản sao = id dashboard tạo) | `test/real-claude/conversations.real.js` |
| 8 | Đo §10 (`node --expose-gc test/perf/conversations.perf.js`): mọi mốc thời gian đạt rộng; RSS +24–34 MB (dao động quanh 30), heap còn giữ ≈ 0 | `test/perf/conversations.perf.js` |

## 3. Bẫy gặp trong phiên này
| Bẫy | Cách tránh |
|---|---|
| Chỉ đi theo `parentUuid` từ lá làm **mất** tool / chữ của nhánh tool song song | Luật quyết định 54; test `transcript-active-chain.test.ts` "parallel tool calls" |
| `transcript-writer.js` (test UI) từng không ghi `parentUuid` → khung lượt trống | Đã sửa; transcript giả phải giống thật (luật 11) |
| Chrome in "Failed to load resource" cho mọi 409/422 có chủ đích | `openPage` bỏ qua đúng URL khai trong `allowHttpErrors` |
| `app-services.ts` sát 200 dòng | Khu vực mới vào `composition/*-services.ts`; `projectArea` gom deps chung |
| Script đo trên dữ liệu thật: luôn chỉ đếm cấu trúc, in số, không in nội dung | Script tạm ở scratchpad, không commit |

## 4. Câu hỏi đang mở cho chủ dự án
1. Số conversation trên thẻ project: có cần không? Nếu cần, đặt ở dòng thông tin ("Lần cuối 16:05 · ⎇ master · 12 conversation")?
2. Ngân sách bộ nhớ 30 MB: RSS dao động 24–34 MB (heap giữ ≈ 0). Chấp nhận, hay cần giảm (vd LRU nhỏ hơn)?
3. `claude-switch <account> -p "..."` giờ chạy `claude --resume -p ...` (picker không có trong chế độ `-p`): cần giữ đường đó không?

## 5. Việc tiếp theo
1. Chủ dự án review Phase 2 (`restart.bat` + Ctrl Shift R; không có migration mới).
2. Sửa theo feedback; quyết định câu hỏi §4.
3. Sau đó: Harness (feature riêng) theo `docs/claude-code-integration.md`.
