# Handoff — Site learning + cache guard (phase 1 xong, phase 2 plan + mockup) · 2026-10-26 00:10

> Dành cho agent tiếp theo. Đọc hết file này, rồi `AGENTS.md`, `README.md` (mục "Cache guard"), `plans/07-cache-guard.md` (toàn bộ;
> phase 2 = §7–§13), `docs/decisions.md` #59. Handoff trước: `handoffs/2026-10-24_2215-conversations-review-and-web-terminal-plan.md`
> (các việc còn lại ở đó vẫn còn nguyên, xem §6). Claude Code 2.1.310 · Opus 5.5 · gói Pro (cả 3 account).
> `npm run check:fast` xanh lúc 00:10 ngày 26/10: 394/394 test, lint, format, depcruise. Chưa chạy `npm run test:ui` (phiên này không
> đổi UI của app; 2 mockup đã chụp 4 khổ × sáng/tối bằng Edge thật). Máy được tắt tự động sau khi viết file này (chủ dự án yêu cầu).

## 1. Đang ở đâu
- **Cache guard phase 1**: code + test xong, **đã cài trên máy chủ dự án** (`~/.claude/hooks/cache-guard/` + 2 entry trong
  `~/.claude/settings.json`, sao lưu `settings.json.before-cache-guard`). Thanh trạng thái đã hiện trong terminal thật.
- **Cache guard phase 2**: plan chi tiết (`plans/07-cache-guard.md` §7–§13) + 2 mockup, **chờ chủ dự án review sáng 26/10**. Chưa code.
- **Site học cá nhân** `learning/` (không thuộc app): 10 trang + script `learning/tools/session-usage-report.mjs`.
- **Chưa commit gì** (chỉ commit khi chủ dự án bảo): xem §3.

## 2. Đã làm trong phiên này (25/10 chiều → 26/10 00:10)
| Việc | Kết quả |
|---|---|
| Điều tra "một `continue` ăn 14%" ở project sample-app | Session 695K token, cache 1 giờ nguội → ghi lại 664K ($6.03 giá niêm yết, 89% là ghi cache). Cả session có 4 lần dựng lại cache ($18.32 / ~$45), 1 lần do **switch account** (audit log `AccountSwitched` 23/10 16:13:38, ghi lại 379K sau 11 phút) |
| Site `learning/` (phong cách Claude Code Docs) | Khái niệm (vòng đời, context window, prompt caching, usage), case study sample-app, cẩm nang, tra cứu, nhật ký. Một manifest duy nhất `learning/assets/js/learning-nav-manifest.js`; khối "con số quan trọng" (TTL cache) định nghĩa một lần trong `docs-keyfacts.js`. Cách thêm bài: `learning/README.md` (+ `learning/CLAUDE.md` nạp khi agent đụng thư mục này) |
| Cache guard phase 1 (plan 07, quyết định 59) | `scripts/cache-guard/` (rules, state, statusline, prompt hook, installer) + 20 test `test/unit/cache-guard/`; luật "nguội đúng lúc `expires_at`" chứng minh đỏ. Claude thật: prompt bị chặn → `num_turns` 0, chi phí 0 |
| Research docs chính thức | Có sẵn: hộp thoại **"Resume this conversation?"** (Pro/Max, ≥ 2.1.304), `SessionStart` resume có `seconds_since_last_response` / `context_tokens` / `prompt_cache_likely_expired` / `estimated_cache_write_usd` (≥ 2.1.251), idle compaction (≥ 2.1.299), đồng hồ cache trong VS Code. **Không có**: cảnh báo khi gõ tiếp trong cùng terminal sau TTL, bất cứ gì cho switch account, nhắc chủ động khi sắp hết hạn mức. Mod không có dữ liệu TTL chính thức. Chi tiết + nguồn: plan 07 §6, §8 |
| K1 (Claude thật, $0.0034) | `SessionStart` resume nhận đủ 4 trường (plan 07 §13). Transcript tạm đã xoá |
| Plan 07 phase 2 + mockup | §7 phạm vi + Q1–Q5, §8 tầng A/B, §9 kiến trúc theo tầng, §10 luật, §11 ma trận dòng 12–29, §12 bước, §13 nguồn dữ liệu. Mockup: `mockups/cache-guard-terminal-v1.html` (8 trạng thái thanh trạng thái / lời chặn), `mockups/switch-cache-cost-v1.html` (hộp thoại switch, 5 trạng thái); đã chụp 4 khổ × sáng/tối, không tràn, không rớt dòng |

## 3. Thay đổi chưa commit của phiên này (đề xuất 3 commit; message tiếng Anh, Conventional Commits)
| Commit đề xuất | File |
|---|---|
| `feat(cache-guard): warn before sending a prompt into a cold cache (plan 07 phase 1)` | `scripts/cache-guard/*`, `test/unit/cache-guard/*`, `plans/07-cache-guard.md`, `docs/decisions.md` (#59), `docs/project-roadmap.md`, `docs/codebase-summary.md`, `README.md`, `eslint.config.js` |
| `feat(learning): personal Claude Code learning site` | `learning/**` (+ dòng `learning/` trong `docs/codebase-summary.md`, globals trong `eslint.config.js`) |
| `feat(cache-guard): phase 2 plan and mockups` | `plans/07-cache-guard.md` §7–§13, `mockups/cache-guard-terminal-v1.html`, `mockups/switch-cache-cost-v1.html`, file handoff này |

`git status` còn các thay đổi **của phiên trước** (3 sửa conversations, plan 06, mockup redesign/dashboard…): xem handoff 24/10 §3,
đừng gộp vào commit của cache guard.

## 4. Sáng 26/10: chủ dự án test (mục đích + cách đọc kết quả)
| Bước | Mong đợi | Ghi lại vào |
|---|---|---|
| Mở lại conversation này (`claude --resume` hoặc nút "▶ Tiếp tục"); máy đã tắt nên chắc chắn không có idle compaction | (a) Có thể thấy hộp thoại chính thức "Resume this conversation?" (K2: hiện hay không ở ~450K token, ghi %); (b) thanh trạng thái `○ cache nguội · lượt tới ghi lại ~450K` | plan 07 §13 K2 |
| Gõ một prompt bất kỳ | **Bản phase 1 đang chạy sẽ chặn** (kể cả sau khi chọn Resume ở hộp thoại chính thức → đây là "cảnh báo hai lần" mà phase 2 / Q2 sửa). `/usage`: % phiên không đổi | plan 07 §5 / §13 |
| Chọn: gửi lại đúng prompt trong 3 phút (tốn ~ một lượt như `continue`) hoặc `/clear` + đọc handoff | Gửi lại → qua; `/clear` → session mới, rẻ | |
| Gõ `/hooks` | `UserPromptSubmit` có `cache-guard-prompt-hook.mjs` | |
Không được hỏi lại các quyết định đã chốt (chặn + gửi lại để xác nhận; code trong repo, cài vào `~/.claude`).

## 5. Việc tiếp theo (theo thứ tự)
| # | Việc | Ai |
|---|---|---|
| 1 | Test §4, báo kết quả (K2, chặn có đúng không) | Chủ dự án |
| 2 | Review plan 07 phase 2: trả lời Q1–Q5 (§7.3), duyệt 2 mockup | Chủ dự án |
| 3 | Ghi quyết định #60 vào `docs/decisions.md` theo câu trả lời | Agent |
| 4 | Implement theo §12: 2A.1 (K4: `rate_limits` trong status line thật) → 2A.2–2A.4 (add-on, test đỏ trước cho dòng 15, 17) → cài lại → 2B.1–2B.4 (dashboard) | Agent |
| 5 | Commit theo §3 khi chủ dự án đồng ý | Agent |

## 6. Việc còn lại từ handoff 24/10 (chưa đụng tới)
Test conversations trên UI thật, quyết định số conversation trên thẻ project, review plan 06 vòng cuối (5 điểm cần sửa ghi ở handoff đó), Harness, Sao lưu.

## 7. Bẫy gặp trong phiên này
| Bẫy | Cách tránh |
|---|---|
| ESLint của repo quét cả `learning/**` (không có globals trình duyệt → lỗi `document`) | Đã thêm `learning/assets/**` (browser) và `learning/tools/**` (node) vào `eslint.config.js` |
| `no-control-regex` khi viết regex có `\x1b` trong test | Dựng regex bằng `String.fromCharCode(27)` |
| Chạy `claude -p` thật trong thư mục tạm để lại thư mục transcript trong `~/.claude/projects/` | Sau mỗi lần kiểm, xoá đúng thư mục đó (đã làm 2 lần) |
| Thứ tự dòng bảng `docs/decisions.md` khi chèn bằng Edit | Kiểm `git diff` sau khi sửa |
| Trust lưu theo chuỗi đường dẫn có phân biệt `C:` / `c:` (VS Code hay mở bằng `c:`) | Thư mục chưa trust: status line + hook không chạy (docs) → cache guard không bảo vệ ở đó |
| Một conversation chỉ có số liệu sau khi có response từ lúc cài; resume ngay thì chưa có | Phase 2 1b dùng `SessionStart` (đã kiểm K1) |

## 8. Câu hỏi đang mở cho chủ dự án
1. Q1–Q5 trong plan 07 §7.3 (ngưỡng 85%, prompt đầu sau resume, ngưỡng 100K, hộp thoại switch chỉ thông tin, số quyết định #60).
2. Lúc 22:07 ngày 25/10 có thấy hộp thoại "Resume this conversation?" không? (biết được ngưỡng của Claude Code).
3. Có muốn thử `/autocompact 300k` cho Opus 5.5 vài tuần không (ghi kết quả vào `learning/journal.html`)?
