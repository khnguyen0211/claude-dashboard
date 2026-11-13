# Báo cáo triển khai — Rẽ nhánh conversation từ một lượt (plan 09)

Ngày: 11/11/2026 · Plan: `plans/09-conversation-branch.md` · Quyết định: #64 · Trạng thái: **xong, chờ chủ dự án review**

## 1. Kết quả một dòng
`1 → 2 → 3 → 4 → 5`, bấm **⑂ Rẽ nhánh từ đây** dưới lượt 3 → dashboard tạo conversation **mới** `1 → 2 → 3` và mở terminal để
hỏi tiếp `6 → 7`. Bản gốc không đổi một byte. Đã kiểm với **Claude Code thật 2.1.322**: nhánh nhớ lượt được giữ, không biết lượt bị bỏ.

## 2. Đã làm gì
| Phần | Nội dung |
|---|---|
| Cơ chế | Agent SDK `forkSession(sid, { upToMessageId })` (hàm có tài liệu duy nhất cắt tại một message), pin `0.3.321`, chạy trong **tiến trình con** (`sdk-turn-branch-worker.ts`, file duy nhất import SDK) |
| Chọn điểm rẽ | Message gần nhất phía trên prompt của lượt sau: giữ trọn lượt (tool song song, kết quả tool cuối), qua `/compact` thì nhánh mang bản tóm tắt |
| Sửa lỗi đọc transcript | SDK ghi dòng tiêu đề **có uuid** ở cuối file → bộ đọc cũ lấy nó làm lá → nhánh hiện **0 lượt**. Luật mới: lá chỉ lấy từ dòng thuộc cây hội thoại (dữ liệu `tree` trong `transcript-line-types.json`) |
| API | `POST /api/projects/:id/launch { mode: 'turn-branch', sessionId, branchPoint }`; mỗi lượt trả `branchPoint` (null ở lượt cuối); mỗi conversation trả `branchedFrom` |
| Luật | Action `turnBranch`: được ở `ready` / `running` / `running-background`; không ở `no-reply` / `unreadable`; SDK không dùng được → server bỏ action |
| UI | Nút `⑂ Rẽ nhánh từ đây` cuối mỗi lượt (trừ lượt cuối) · popup nói rõ giữ / bỏ lượt nào, code không quay lại, memory dùng chung, cache guard · nhánh mới tự được chọn, có dòng `⑂ Rẽ nhánh từ «…» · sau lượt N` (bấm để về bản gốc) · cả 2 giao diện (Bầu trời, Bàn điều khiển) |
| Log / tracking | (a) bảng `turn_branches` (migration v5): gốc, lượt, số lượt gốc, điểm rẽ, id nhánh, trạng thái `created → opened / open-failed`, `failed`, mã lỗi, engine + version, version Claude Code, thời gian; (b) event `ConversationTurnBranched` / `ConversationTurnBranchFailed` vào `audit_events`; (c) dòng console `[turn-branch] 04bfdfa5@0 -> 970b75a4 255ms agent-sdk 0.3.321` |
| Thích nghi khi Anthropic đổi | SDK đổi API → chỉ sửa worker. SDK thiếu / hỏng → probe báo `unavailable` → nút ẩn, doctor cảnh báo, Tiếp tục / Bản sao không ảnh hưởng. SDK bản mới chưa kiểm → vẫn chạy, doctor cảnh báo. Quy trình nâng SDK: `docs/claude-code-integration.md` § Agent SDK |
| Lỗi cho người | `TURN_BRANCH_UNAVAILABLE` 409 · `TURN_BRANCH_POINT_NOT_FOUND` 409 (UI tải lại lượt) · `TURN_BRANCH_FAILED` 500 · `TURN_BRANCH_OPEN_FAILED` 500 (nhánh đã tạo, vẫn trong danh sách) |

## 3. Test case và kết quả
### 3.1 Ma trận hành vi ↔ test (plan 09 §6)
| # | Hành vi | Tầng | File | Kết quả |
|---|---|---|---|---|
| T1 | Policy `turnBranch` theo trạng thái | unit | `test/unit/domain/conversation-summary.test.ts` | ✅ |
| T2 | Điểm rẽ = message trên prompt lượt sau; lượt cuối null; tool song song | unit | `test/unit/claude-code/transcript-branch-points.test.ts` | ✅ |
| T2b | File nhánh kết thúc bằng dòng tiêu đề SDK đọc đủ lượt; **luật cũ đọc ra 0** (bằng chứng đỏ) | unit | như trên | ✅ |
| T3 | Happy: kiểm điểm → tạo nhánh → mở `resume <nhánh>` ở thư mục gốc → ghi launches + `turn_branches opened` + event + làm mới index | unit (fake) | `test/unit/application/launch-turn-branch.test.ts` | ✅ |
| T4 | Điểm sai → không tạo; SDK lỗi → `failed`; terminal lỗi → `open-failed`; no-reply / unreadable bị từ chối; SDK unavailable | unit (fake) | như trên | ✅ |
| T5 | **SDK thật, offline**, home tạm: nhánh chỉ lượt 0, bản gốc giữ nguyên byte; điểm lạ / id không phải UUID bị từ chối; probe | unit | `test/unit/claude-code/sdk-turn-brancher.test.ts` | ✅ |
| T6 | HTTP thật + SDK thật: `branchPoint` theo lượt; launch 200, mở `resume <nhánh>`; điểm sai 409; thiếu điểm 400; mode lạ 400 | characterization | `test/characterization/conversations.test.js` | ✅ |
| T7 | Bảng `turn_branches` ghi đúng từng cột, `finish` / lần thất bại; nhánh có trong danh sách ngay, `branchedFrom` đúng, đọc được 1 lượt | unit + characterization | `test/unit/persistence/turn-branch-log.test.ts`, như trên | ✅ |
| T8 | UI 4 khổ: nút (trừ lượt cuối), popup; click thật: Huỷ không mở gì, xác nhận → toast, nhánh được chọn, dòng nguồn gốc, bấm về bản gốc | UI (trình duyệt thật) | `test/ui/project-conversations.ui.js` | ✅ (ảnh đã xem, §5) |
| T9 | Claude Code thật: K1–K7 + E2E trình mở terminal của dashboard | Claude thật (Haiku) | `test/real-claude/turn-branch.real.js` | ✅ (§4) |
| T10 | Từ vựng Claude Code chỉ trong ACL; **chỉ worker import SDK** (guard + bằng chứng đỏ) | unit | `claude-code-boundary.test.ts`, `project-guardrails.test.ts` | ✅ |
| — | Câu chữ popup / dòng nguồn gốc | unit | `test/unit/web/turn-view.test.ts` | ✅ |

### 3.2 Toàn bộ dự án
`npm run check` (typecheck · lint · format · depcruise · unit + characterization · UI 4 khổ · UI giao diện Bàn điều khiển): **xanh** — 429 unit + characterization, 52 UI (Bầu trời) + 52 UI (Bàn điều khiển) ở 4 khổ; typecheck, ESLint, Prettier, depcruise sạch. Test Claude thật chạy 2 lần, đều xanh (~88 s mỗi lần).

## 4. Đã verify với Claude Code thật (2.1.322, SDK 0.3.321, Haiku)
| Kiểm | Bằng chứng |
|---|---|
| **K1** nhánh nhớ đúng lượt | Lượt 0 "nhớ APPLE", lượt 1 "nhớ BANANA"; rẽ sau lượt 0, hỏi "Which code words…" → Claude trả **`APPLE`** |
| **K1b** prompt mới nối đúng điểm rẽ | `parentUuid` của prompt gõ trong nhánh = message cuối của nhánh |
| **K2** lượt có tool bị ngắt giữa chừng | Rẽ sau lượt đó → resume trả lời bình thường |
| **K3** qua `/compact` | Rẽ sau lượt ngay trước compact → resume trả lời bình thường |
| **K5** nhánh không bị ẩn | Mọi dòng giữ `entrypoint: "cli"` |
| **K6** bản gốc đang chạy | Rẽ khi `claude agents --json` báo bản gốc đang mở: nhánh đúng, bản gốc chỉ được ghi thêm |
| **E2E** | Trình mở terminal của dashboard (`openClaudeSession`, `resume <nhánh>`) mở nhánh; `claude agents --json` báo nhánh **interactive** |
| Thời gian rẽ nhánh | 197–310 ms mỗi lần, 8 lần đo qua 2 lượt chạy (gồm khởi động tiến trình con) |
| Mạng | SDK không thử kết nối lần nào khi rẽ nhánh (chạy với preload chặn mạng) |
| Transcript thật của máy (chỉ đọc, chỉ cấu trúc) | 123 file: luật lá mới đổi số lượt ở **0** file; 1 496 điểm rẽ, không điểm nào ở lượt cuối |
| Token trang Accounts | Nhánh giữ `message.id` + `requestId` → khử trùng như cũ, **không** đếm token 2 lần |

## 5. Ảnh (đã xem)
`test-output/ui/conv-turn-branch-button-*.png` (nút cuối lượt, 4 khổ), `conv-turn-branch-*.png` (popup, 4 khổ),
`conv-turn-branch-made-desktop.png` (nhánh mới được chọn, 1 lượt, dòng nguồn gốc). Không tràn, không chồng chữ; nút chạm ≥ 40 px trên điện thoại.

## 6. Chưa verify / còn lưu ý
| Mục | Ghi chú |
|---|---|
| Rewind **thật** trước điểm rẽ (K7) | `/rewind` cần bàn phím: chỉ kiểm bằng transcript tổng hợp + SDK thật. Hành vi SDK: chép theo thứ tự dòng trong file (kể cả nhánh bỏ nằm trước điểm), nhánh đang dùng vẫn đúng |
| Picker `/resume` của Claude Code (K5) | Kiểm gián tiếp qua `entrypoint`; chưa mở picker để nhìn |
| Bấm UI trên server thật với account thật | Không làm (luật 8). Chuỗi đã phủ: UI thật → API thật → SDK thật (sandbox) → lệnh terminal (test unit) → Claude thật mở nhánh (test thật) |
| Mockup | Không làm mockup riêng (UI nhỏ, dùng mẫu có sẵn); xem ảnh §5 |
| Dung lượng | `node_modules` 98 MB → 486 MB (binary Claude Code riêng của SDK, dashboard không chạy nó) |
| Code trên đĩa | Nhánh **không** quay code về lượt đã chọn (giới hạn của Claude Code, popup đã nói) |
| Commit | Chưa commit: repo đang có nhiều thay đổi staged từ trước không thuộc phần này; chờ chủ dự án |

## 7. Câu hỏi còn mở
1. Có muốn commit phần này ngay (chỉ các file của plan 09) không?
2. Có muốn xem lịch sử `turn_branches` ở đâu đó (vd `claude-switch doctor`, hay một trang) không? Hiện dữ liệu nằm trong `app.db` (đọc bằng SQLite) + `audit_events`; chưa có màn hình (không làm sẵn để tránh code không ai dùng).
