# Plan 07 — Cache guard: cảnh báo trước khi gửi prompt vào session có cache đã nguội

> Viết 25/10/2026. Claude Code **2.1.310** · Node 24.13.0 · Windows 11. Theo luật 11 (`docs/claude-code-integration.md`) và luật 12
> (`docs/feature-workflow.md`). Quyết định: `docs/decisions.md` #59. Bối cảnh: `learning/case-studies/2026-10-25-sample-app-continue.html`
> (một prompt `continue` ăn 14% hạn mức phiên vì cache 1 giờ đã nguội, phải ghi lại 664K token).
> **Trạng thái: phase 1 xong và đã cài trên máy chủ dự án (chờ review, xem §5 "chưa kiểm"). Phase 2 = §7–§13, viết 25/10 tối,
> chờ chủ dự án review sáng 26/10 rồi mới code.** Mockup: `mockups/cache-guard-terminal-v1.html`, `mockups/switch-cache-cost-v1.html`.

## 0. Phạm vi

### 0.1 Mục tiêu
Trước khi một prompt được gửi đi, nếu cache của session **đã nguội** và session **lớn**, chặn prompt (không tốn usage) và nói rõ
giá phải trả + lựa chọn rẻ hơn. Muốn vẫn gửi: gửi lại đúng prompt đó trong 3 phút. Thanh trạng thái luôn cho biết cache ấm / nguội.
Áp dụng cho **mọi project** (cài ở cấp user `~/.claude`).

### 0.2 Ngoài phạm vi
| Không làm | Vì sao |
|---|---|
| Đoán trạng thái cache từ transcript | Tầng B (không tài liệu) không được dùng để chặn (tiêu chí 1). Không có dữ liệu chính thức → cho qua |
| Tự giữ cache ấm (gửi prompt "ping" định kỳ) | Tốn usage, thêm rác vào context; không phải cơ chế của Claude Code |
| Chặn trong VS Code / desktop / `-p` khi không có status line | Status line chỉ chạy trong terminal; không có dữ liệu → cho qua |
| Biết cache nguội do switch account | Phase 2 (dashboard ghi mốc switch) |

### 0.3 Quyết định đã chốt (chủ dự án, 25/10/2026)
- Cache nguội + session lớn → **chặn**; xác nhận bằng **gửi lại đúng prompt trong 3 phút**.
- Mã nguồn trong repo (`scripts/cache-guard/`, có lint + test), **một lệnh cài** copy vào `~/.claude/hooks/cache-guard/` và thêm entry vào `settings.json`.

## 1. Claude Code (luật 11)

### 1.1 Phân tầng
| Phụ thuộc | Tầng | Nguồn |
|---|---|---|
| Status line nhận JSON trên stdin, có `session_id`, `model.display_name`, `workspace.current_dir`, `prompt_cache.{warm, ttl, expires_at, recache_tokens_if_cold, caching_observed}` (≥ 2.1.251) | A | code.claude.com/docs/en/statusline § Prompt cache fields |
| Status line chạy lại khi cache ấm chạm `expires_at`, và mỗi `refreshInterval` giây | A | statusline § How status lines work |
| Hook `UserPromptSubmit`: input `session_id`, `prompt`; `{"decision":"block","reason":…}` → prompt không tới Claude; chạy cả với lượt Claude Code tự bắt đầu | A | code.claude.com/docs/en/hooks § UserPromptSubmit, What a blocked prompt leaves behind |
| Setting `statusLine` (`type`, `command`, `refreshInterval`), `hooks.UserPromptSubmit`; vị trí `~/.claude/settings.json` (hoặc `CLAUDE_CONFIG_DIR`) | A | settings, statusline, hooks |
| TTL 1h / 5m, cache tách theo organization | A | code.claude.com/docs/en/prompt-caching |
Không dùng gì của tầng B.

### 1.2 Claude Code làm gì → cache guard làm gì
| Claude Code (tài liệu) | Cache guard |
|---|---|
| Tính `prompt_cache` từ cache token của API, đưa cho status line | Dùng nguyên các trường đó, không tự tính TTL |
| `/usage` → `Prompt cache (main)`: warm / cold | Thanh trạng thái hiện cùng thông tin, luôn thấy |
| Hook chặn được prompt trước khi tới Claude | Chặn khi nguội + lớn, lý do bằng tiếng Việt |
| `/clear`, `/compact` là cách chính thức để bắt đầu lại / tóm tắt | Lời cảnh báo gợi ý đúng hai lệnh đó; lệnh bắt đầu bằng `/` luôn cho qua |
| Ghi cấu hình qua setting có tài liệu, giữ phần còn lại (tiêu chí 1.7) | Installer chỉ thêm / gỡ entry của mình, không ghi đè `statusLine` của người khác, có bản sao lưu |

## 2. Kiến trúc
Không thuộc app (không qua `src/`): là add-on chạy **bên trong** Claude Code. Thư mục `scripts/cache-guard/`, tự chứa (được copy đi):

| File | Trách nhiệm |
|---|---|
| `cache-guard-rules.mjs` | Thuần: đọc snapshot từ `prompt_cache`, quyết định chặn / cho qua, dựng chữ thanh trạng thái và lời cảnh báo |
| `cache-guard-state.mjs` | I/O: thư mục trạng thái (`<claude dir>/hooks/cache-guard/state/<session>.json`, ghi đè bằng `CACHE_GUARD_STATE_DIR`), đọc / ghi / dọn file cũ |
| `cache-guard-statusline.mjs` | Entry status line: stdin → ghi snapshot → in một dòng |
| `cache-guard-prompt-hook.mjs` | Entry hook: stdin → đọc snapshot → chặn (JSON) hoặc im lặng; lỗi bất kỳ → cho qua |
| `install-cache-guard.mjs` | Cài / gỡ / `--dry-run`, `--claude-dir` cho sandbox |
Cấu hình: `CACHE_GUARD_MIN_TOKENS` (mặc định 100000), `CACHE_GUARD_OFF=1`.

## 3. Ma trận hành vi ↔ test
| # | Hành vi | Tầng test | File test |
|---|---|---|---|
| 1 | Cache ấm → cho qua | unit | `test/unit/cache-guard/cache-guard-rules.test.ts` |
| 2 | Nguội + ≥ ngưỡng → chặn; lời cảnh báo có thời gian nghỉ, TTL, số token, `/clear`, `/compact`, cách xác nhận | unit | như trên |
| 3 | Nguội nhưng nhỏ hơn ngưỡng, hoặc `recache_tokens_if_cold` null (vừa compact) → cho qua | unit | như trên |
| 4 | Prompt bắt đầu bằng `/` → luôn cho qua | unit | như trên |
| 5 | Không có snapshot (chưa có dữ liệu chính thức) → cho qua | unit | như trên |
| 6 | Gửi lại đúng prompt trong 3 phút → cho qua (xoá dấu chặn); prompt khác hoặc quá 3 phút → chặn lại | unit + entry | rules test + `cache-guard-entries.test.ts` |
| 7 | Thanh trạng thái: ấm (còn N phút), sắp nguội (< 5 phút), nguội (lượt tới ghi lại N K), chưa có dữ liệu | unit | rules test |
| 8 | Entry status line ghi snapshot vào thư mục sandbox, giữ dấu chặn cũ; không có `prompt_cache` → không ghi | entry | `test/unit/cache-guard/cache-guard-entries.test.ts` |
| 9 | Entry hook: stdin hỏng / lỗi → exit 0, không in gì (fail open); `CACHE_GUARD_OFF=1` → cho qua | entry | như trên |
| 10 | Installer: thêm entry, giữ mọi khoá khác, idempotent, không đè `statusLine` lạ, gỡ chỉ phần của mình, `--dry-run` không ghi | entry (sandbox) | `test/unit/cache-guard/install-cache-guard.test.ts` |
| 11 | Claude thật: hook trả `block` thì prompt không tới model | Claude thật (thủ công, `claude -p --settings`) | ghi kết quả ở §5 |

## 4. Phase
| Phase | Nội dung | Xong khi |
|---|---|---|
| 1 | Năm file trên + test #1–10 + kiểm #11 + cài vào máy chủ dự án | `npm run check:fast` xanh, #11 có bằng chứng, chủ dự án thấy thanh trạng thái |
| 2 (chờ duyệt) | Switch account trong dashboard ghi mốc vào thư mục trạng thái → hook coi mọi session có hoạt động cuối trước mốc là nguội; Harness hiện cache guard đã cài chưa | test use case switch + entry |

## 5. Kết quả kiểm (25/10/2026, Claude Code 2.1.310)
| # | Kết quả |
|---|---|
| 1–10 | 20 test trong `test/unit/cache-guard/` xanh; luật "nguội đúng lúc `expires_at`" đã chứng minh đỏ khi đổi `>=` thành `>`. `npm run check:fast`: 394/394 |
| 11 | `claude -p "continue" --model haiku --session-id <id> --settings <hook>` trong thư mục tạm, trạng thái "nguội 664K" giả lập: kết quả `UserPromptSubmit operation blocked by hook` + lời cảnh báo, `num_turns` 0, `total_cost_usd` 0, usage 0 (prompt không tới model). Đã xoá transcript thư mục tạm mà lần chạy này tạo |
| Cài thật | `install-cache-guard.mjs` trên `~/.claude` của chủ dự án: chỉ thêm `statusLine` + 1 hook, 7 khoá cũ giữ nguyên, sao lưu `settings.json.before-cache-guard`; bản đã cài chạy thử đúng |
| **Chưa kiểm** | Thanh trạng thái trong terminal thật (Claude Code có đưa `prompt_cache` đúng như docs, và vẽ lại lúc `expires_at`): cần chủ dự án mở session mới và nhìn. Hook chặn trong phiên tương tác (đã kiểm ở `-p`) |

**Khác dự kiến**: bỏ phương án dự phòng "đọc transcript khi thiếu dữ liệu" (tầng B không được dùng để chặn, tiêu chí 1).

## 6. Research tài liệu chính thức (25/10/2026, docs + changelog tới 2.1.310) → giải pháp cuối (chờ duyệt)

### 6.1 Claude Code đã có sẵn gì
| Tình huống | Cơ chế chính thức | Nguồn |
|---|---|---|
| Resume (tiến trình mới) một conversation dài sau thời gian nghỉ dài | Hộp thoại **"Resume this conversation?"** ước tính % hạn mức 5 giờ, chọn Resume / Start a new conversation. Chỉ Pro và Max, "can appear" (ngưỡng không công bố) | sessions § "Resume this conversation?" dialog; changelog 2.1.304 |
| Resume: dữ liệu cho hook | `SessionStart` (`source` resume / fork) nhận `seconds_since_last_response`, `context_tokens`, `prompt_cache_likely_expired`, `estimated_cache_write_usd` | hooks § SessionStart input; changelog 2.1.251 |
| Nghỉ trong cùng tiến trình | Idle compaction: ≥ 200K token, nghỉ ~54 phút, TTL 1h, máy thức → compact trước khi cache hết hạn. Không có cảnh báo lúc gửi prompt | settings-reference `idleCompaction`; changelog 2.1.299 |
| Đổi model / effort | Hỏi xác nhận khi cache còn ấm; hook `PreModelSwitch` | prompt-caching § Switching models; changelog 2.1.251 |
| Xem trạng thái cache | `/usage` dòng `Prompt cache (main)`; status line `prompt_cache`; extension VS Code có sẵn "prompt cache clock" | costs, statusline, changelog (VSCode) |
| Gần chạm hạn mức | `/usage` có gợi ý (vd "Compact before you step away · run /compact"), chỉ khi tự mở `/usage`. Status line có `rate_limits.five_hour.used_percentage` | costs § Plan usage breakdown; statusline |
| Switch account | **Không có gì**. Cache tách theo organization; không có cách giữ hay chuyển cache | prompt-caching § Cache scope |
| Mods (`prompt.submit` drop, dải nút bấm, chạy cả VS Code) | Không có dữ liệu `expires_at` / TTL (`$.session.usage()` chỉ có context, rate limit, cost) → phải tự tính TTL = cơ chế song song | plugins/mods/reference |

### 6.2 Giải pháp cuối: chỉ lấp chỗ Claude Code chưa có (tiêu chí 2: không làm song song)
| Lớp | Việc | Trạng thái |
|---|---|---|
| 0 — chính thức | Giữ bật idle compaction, hộp thoại resume, cảnh báo đổi model | Có sẵn |
| 1a | Status line: trạng thái cache (đã có) **+ nhắc khi hạn mức phiên ≥ 85% và conversation lớn**: "/compact hoặc viết handoff trước khi hết hạn mức" | Mới |
| 1b | Hook `SessionStart` (resume / fork): ghi dữ liệu resume chính thức vào file trạng thái → thanh trạng thái đúng ngay khi resume (vá lỗ hổng conversation cũ chưa có số liệu) | Mới |
| 1c | Hook `UserPromptSubmit`: **chỉ chặn ở chỗ trống**: (1) nghỉ quá TTL trong cùng tiến trình mà không được idle compact; (2) sau switch account. **Prompt đầu tiên sau resume thì để hộp thoại chính thức lo** (không cảnh báo hai lần) | Sửa hành vi phase 1 |
| 2c — dashboard | Switch ghi mốc `switchedAt` vào thư mục trạng thái → hook / thanh trạng thái coi conversation có response cuối trước mốc là nguội (kể cả sau resume) | Mới |
| 2b — dashboard | Hộp thoại switch hiện số token mỗi session sẽ phải ghi lại trên account mới | Sau, cần mockup |
| Không làm | Giữ cache qua switch (không thể); ping giữ ấm (tốn usage, không chính thống); mod (thiếu dữ liệu TTL chính thức) | |

---

> **25/12/2026**: phần "sau switch account" (1c-b, 2c) đã làm theo cách khác ở `plans/16-parallel-accounts.md` §3.2: so account thay vì mốc switch.

# PHASE 2 — PLAN CHI TIẾT (để implement sáng 26/10 sau khi chủ dự án duyệt)

## 7. Phạm vi phase 2

### 7.1 Mục tiêu (mỗi dòng = một hành vi, đánh số theo §6.2)
| # | Hành vi | Ai thấy |
|---|---|---|
| 1a | Thanh trạng thái thêm cảnh báo **sắp hết hạn mức phiên** (≥ 85%) khi conversation lớn: `⚠ phiên 87%: /compact hoặc handoff trước khi hết` | Terminal |
| 1b | Ngay khi **resume**, thanh trạng thái hiện đúng trạng thái từ dữ liệu chính thức của `SessionStart` (nghỉ bao lâu, phải ghi lại bao nhiêu), kể cả conversation chưa từng có file trạng thái | Terminal |
| 1c | Hook chặn **chỉ ở chỗ trống**: (a) nghỉ quá TTL trong cùng tiến trình; (b) conversation có response cuối **trước** lần switch account gần nhất. Prompt đầu tiên sau resume **không** chặn khi không có switch (hộp thoại "Resume this conversation?" của Claude Code lo) | Terminal |
| 2c | Mỗi lần switch (dashboard hoặc `claude-switch`), ghi mốc switch cho cache guard | Ẩn (1c, 1b dùng) |
| 2b | Hộp thoại "Dùng account này" hiện, cho từng session sẽ bị đóng, số token phải ghi lại trên account mới; một dòng gợi ý theo hạn mức còn lại của account hiện tại | Dashboard |

### 7.2 Ngoài phạm vi
| Không làm | Vì sao |
|---|---|
| Dashboard tự gõ `/compact` vào các session trước khi switch | Chưa có cách chính thức gửi lệnh vào session đang mở từ bên ngoài; cần kiểm Claude thật riêng (để sau) |
| Cảnh báo trong panel VS Code / Desktop | Không có status line ở đó; VS Code đã có sẵn đồng hồ cache chính thức |
| Đổi ngưỡng / thời gian của hộp thoại resume chính thức | Không có setting công bố |
| Mod | §6.1: thiếu dữ liệu TTL chính thức |

### 7.3 Quyết định cần chủ dự án chốt khi review (đề xuất sẵn)
| Q | Câu hỏi | Đề xuất |
|---|---|---|
| Q1 | Ngưỡng "sắp hết hạn mức" | **85%** phiên 5 giờ (đọc `rate_limits.five_hour.used_percentage`); tuần không cảnh báo |
| Q2 | Prompt đầu sau resume khi KHÔNG switch | **Cho qua** (hộp thoại chính thức đã hỏi); nếu chủ dự án thấy hộp thoại không hiện ở mức 439K thì đổi sang "chặn khi `prompt_cache_likely_expired` + lớn" |
| Q3 | Ngưỡng "lớn" dùng chung status line, hook, hộp thoại switch | **100K** token (giữ như phase 1) |
| Q4 | Hộp thoại switch: chỉ hiện thông tin hay thêm nút | **Chỉ thông tin + một dòng gợi ý**, nút giữ nguyên (Hủy / Đóng hết & chuyển). Không thêm bước, vì switch là việc thường ngày (quyết định 06/10) |
| Q5 | Đánh số quyết định | #60 (hành vi 1c đổi so với #59), ghi vào `docs/decisions.md` khi duyệt |

## 8. Claude Code (luật 11) — phân tầng và đối chiếu, bổ sung cho §1

### 8.1 Phụ thuộc mới
| Phụ thuộc | Tầng | Nguồn | Kiểm Claude thật |
|---|---|---|---|
| `SessionStart` input khi `source` = `resume`/`fork`: `seconds_since_last_response`, `context_tokens`, `prompt_cache_likely_expired`, `estimated_cache_write_usd` (≥ 2.1.251) | A | hooks § SessionStart input | **K1 ✔ 25/10** (2.1.310, `-p --resume`): nhận đủ 4 trường; chi phí lần kiểm $0.0034 |
| `SessionStart` stdout thường bị đưa vào context của Claude | A | hooks § Stdout | Entry không in gì ra stdout |
| Status line `rate_limits.five_hour.used_percentage` / `resets_at` | A | statusline § Available data | K4: bước 2A.1 ghi một input status line thật vào file tạm để xác nhận có trường này với gói Pro |
| Hộp thoại "Resume this conversation?" (Pro/Max, ≥ 2.1.304) | A | sessions § dialog | K2: chủ dự án quan sát khi test sáng 26/10 (hiện / không hiện ở 439K) |
| Cache tách theo organization (lý do 1c-b, 2c) | A | prompt-caching § Cache scope | Đã thấy trong dữ liệu thật 23/10 (miss 379K sau switch 11 phút) |

### 8.2 Claude Code làm gì → cache guard / dashboard làm gì (bổ sung)
| Claude Code (tài liệu) | Cache guard / dashboard |
|---|---|
| Resume sau thời gian nghỉ dài → hộp thoại ước tính % hạn mức | **Không** hỏi lại ở prompt đầu (Q2); chỉ hiện trạng thái trên thanh |
| `SessionStart` resume đưa staleness + `context_tokens` | Ghi vào file trạng thái làm "snapshot resume" (1b) |
| Không biết account đã đổi (cache theo organization) | Dashboard ghi mốc switch (2c); hook / thanh coi response trước mốc là nguội |
| `/usage` gợi ý "Compact before you step away" khi mở | Thanh trạng thái nhắc **chủ động** khi phiên ≥ 85% (1a), dùng cùng lời khuyên `/compact` |
| Idle compaction ~54 phút | Sau compaction `recache_tokens_if_cold` = null → không chặn; thanh ghi "đã compact" |

## 9. Kiến trúc

### 9.1 Add-on (`scripts/cache-guard/`, vẫn tự chứa, được copy vào `~/.claude/hooks/cache-guard/`)
| File | Thay đổi |
|---|---|
| `cache-guard-rules.mjs` | + `snapshotFromResume(input, nowSec)`; + `lastActivityAt(snapshot)`; `decidePrompt` nhận thêm `resume`, `switchedAt` (luật §10.1); + `limitHint(status, snapshot)` (1a); `cacheSegment` thêm trạng thái "đã switch", "đã compact", "nghỉ N giờ (resume)". Nếu vượt 200 dòng: tách `cache-guard-texts.mjs` (chữ hiển thị) |
| `cache-guard-state.mjs` | File trạng thái thêm `version: 2`, `resume: {at, idleSec, contextTokens, likelyExpired}`; + `readSwitchMark()` đọc `<state dir>/account-switch.json` (`{version:1, at}`) |
| `cache-guard-session-start.mjs` (mới) | Entry `SessionStart`: chỉ xử lý `source` resume/fork; ghi `resume`; không in gì; lỗi → im lặng |
| `cache-guard-statusline.mjs` | Ưu tiên: `prompt_cache` sống > snapshot đã lưu mới hơn lần resume > snapshot resume; áp mốc switch; thêm `limitHint` |
| `cache-guard-prompt-hook.mjs` | Truyền `resume`, `switchedAt` vào `decidePrompt` |
| `install-cache-guard.mjs` | + entry `hooks.SessionStart` (không matcher, script tự lọc `source`); gỡ / cài lại idempotent; cài đè bản phase 1 không nhân đôi entry |

### 9.2 Dashboard (2c, 2b) — đúng mẫu `docs/feature-workflow.md` §2
| Tầng | File | Nội dung |
|---|---|---|
| application/ports | `cache-guard.ts` (mới) | `interface CacheGuardBridge { recordAccountSwitch(at: Date): void; sessionCosts(sessionIds: readonly string[]): Map<string, SessionCacheCost> }`; `SessionCacheCost = { recacheTokens: number \| null; warm: boolean }` — từ của dashboard, không từ của Claude Code |
| infrastructure | `src/infrastructure/cache-guard/file-cache-guard.ts` (mới) | Đọc / ghi file trạng thái của add-on (định dạng của **chính dự án**, có `version`); thư mục = `<live config dir>/hooks/cache-guard/state` lấy từ `ClaudeConfigLocation.dir` (ACL sở hữu vị trí `~/.claude`); ghi bằng tmp + rename; thiếu thư mục / file hỏng → trả rỗng (xuống cấp êm) |
| composition | `app-services.ts` | `events.subscribe('AccountSwitched', () => cacheGuard.recordAccountSwitch(now()))` — Observer giống `limits.invalidate`, **use case switch không đổi** |
| application | `switch/switch-cache-cost.ts` (mới, thuần) | Từ `SessionCacheCost` + ngưỡng 100K + hạn mức phiên mới nhất của account hiện tại → `{ perSession: {sessionId → {tokens, level: 'big' \| 'small' \| 'unknown'}}, advice: 'compact-first' \| 'new-conversation-after' \| null }` |
| application | `switch-account.ts` | `preview()` gắn `cache` vào từng session + `cacheAdvice` (dep mới tuỳ chọn `cacheCosts`; thiếu dep = không có thông tin, như hôm nay) |
| interfaces/http | `account-routes.ts` | Không đổi route; JSON preview có thêm trường |
| web | `shared/api-types.ts`, `dashboard/switch-cache-view.ts` (mới, thuần: chữ "~439K sẽ ghi lại", lớp màu), `components/switch-account-dialog.ts` (render theo `level` / `advice`, không tự suy luận), `dashboard/accounts-dialogs.css` (chip + dòng gợi ý, dùng token sẵn) |
| test/support | `switch-fakes.ts` | Fake `CacheGuardBridge` |

Ranh giới: `claude-code-boundary.test.ts` không cần từ mới (file trạng thái dùng khoá của dự án: `snapshot`, `recacheTokens`, `resume`…). Hợp đồng định dạng giữa add-on (.mjs) và adapter (.ts) có test riêng (§11 dòng 24).

## 10. Luật

### 10.1 `decidePrompt` (thứ tự kiểm, dừng ở dòng đầu khớp)
| # | Điều kiện | Kết quả |
|---|---|---|
| 1 | Prompt bắt đầu bằng `/` | Cho qua |
| 2 | Không có snapshot nào (sống / lưu / resume) | Cho qua |
| 3 | `switchedAt` > lần hoạt động cuối của conversation, và phải ghi lại ≥ 100K | **Chặn** (lời "đã switch account lúc HH:MM") |
| 4 | Chưa có response nào kể từ lần resume (resume.at > snapshot.updatedAt) | Cho qua (Q2: hộp thoại chính thức) |
| 5 | Cache còn ấm | Cho qua |
| 6 | Nguội nhưng < 100K, hoặc không biết số token (vừa compact) | Cho qua |
| 7 | Gửi lại đúng prompt trong 3 phút sau khi bị chặn | Cho qua (xoá dấu) |
| 8 | Còn lại (nguội + lớn) | **Chặn** (lời như phase 1) |

### 10.2 Thanh trạng thái (một dòng, ưu tiên từ trên xuống)
**Thứ tự đổi so với phase 1**: trạng thái cache (+ cảnh báo hạn mức) **đứng đầu**, rồi thư mục, rồi model. Terminal hẹp cắt cuối
dòng; mockup 390 px cho thấy kiểu cũ ("Opus · sample-app · …") làm mất đúng phần quan trọng.

| Trạng thái | Chữ |
|---|---|
| Chưa có dữ liệu | `· cache: chưa có dữ liệu` |
| Đã switch sau hoạt động cuối | `○ cache nguội · đã switch account 16:13 · lượt tới ghi lại 379K` (đỏ nếu ≥ 100K) |
| Vừa resume, chưa có response | `○ cache nguội · nghỉ 13 giờ · lượt tới ghi lại 439K` hoặc `● cache ấm · nghỉ 12 phút · 439K` (theo `prompt_cache_likely_expired`) |
| Ấm / sắp nguội / nguội / đã compact | như phase 1; `○ cache nguội · đã compact` khi số token null |
| + đuôi khi phiên ≥ 85% và conversation lớn | ` · ⚠ phiên 87%: /compact hoặc handoff trước khi hết` (vàng; đỏ khi ≥ 95%) |

## 11. Ma trận hành vi ↔ test (phase 2; dòng 1–11 của phase 1 giữ nguyên, dòng 6 đổi theo dòng 15)
| # | Hành vi | Tầng | File test |
|---|---|---|---|
| 12 | `snapshotFromResume`: đủ 4 trường → snapshot; thiếu / sai kiểu → null; `source` khác resume/fork → null | unit | `test/unit/cache-guard/cache-guard-rules.test.ts` |
| 13 | Entry `SessionStart` ghi `resume` vào sandbox, giữ snapshot + dấu chặn cũ, không in stdout, input hỏng → exit 0 | entry | `test/unit/cache-guard/cache-guard-entries.test.ts` |
| 14 | Status line ngay sau resume (chưa có `prompt_cache`): hiện từ snapshot resume (nguội nghỉ N giờ / ấm) | unit + entry | rules + entries |
| 15 | **Prompt đầu sau resume, không switch → cho qua** (đổi hành vi dòng 6 của phase 1) | unit + entry | rules + entries |
| 16 | Switch sau hoạt động cuối + lớn → chặn, lời có giờ switch; nhỏ → qua; switch trước hoạt động cuối → bỏ qua mốc | unit | rules |
| 17 | Switch rồi resume (prompt đầu) → **chặn** (dòng 3 thắng dòng 4) | unit + entry | rules + entries |
| 18 | `limitHint`: < 85% không có; 85–94% vàng; ≥ 95% đỏ; conversation nhỏ hoặc thiếu `rate_limits` → không có | unit | rules |
| 19 | Thanh "đã compact" khi số token null | unit | rules |
| 20 | Installer thêm `SessionStart`, idempotent, cài đè phase 1 không nhân đôi, gỡ sạch cả 3 entry | entry (sandbox) | `test/unit/cache-guard/install-cache-guard.test.ts` |
| 21 | `switch-cache-cost`: level big / small / unknown; advice `compact-first` khi account hiện tại < 100% phiên và có session big; `new-conversation-after` khi = 100%; null khi không có big | unit | `test/unit/application/switch-cache-cost.test.ts` |
| 22 | `SwitchAccount.preview` gắn `cache` + `cacheAdvice`; không có dep → không đổi so với hôm nay | unit | `test/unit/application/switch-account.test.ts` |
| 23 | Sự kiện `AccountSwitched` → adapter ghi mốc (sandbox `CAD_HOME`); CLI `claude-switch` cũng ghi | characterization | `test/characterization/accounts-actions.test.js`, `claude-switch-cli.test.js` |
| 24 | **Hợp đồng định dạng**: file do `cache-guard-state.mjs` ghi → adapter đọc đúng; mốc do adapter ghi → `readSwitchMark` đọc đúng | unit | `test/unit/cache-guard/cache-guard-contract.test.ts` |
| 25 | Adapter xuống cấp êm: không thư mục / JSON hỏng / `version` lạ → rỗng, không ném lỗi | unit | `test/unit/infrastructure/file-cache-guard.test.ts` |
| 26 | `GET /api/accounts/:id/switch-preview` trả `cache` từng session + `cacheAdvice` | characterization | `test/characterization/accounts-actions.test.js` |
| 27 | `switch-cache-view`: chữ "~439K sẽ ghi lại", lớp màu theo level, dòng gợi ý theo advice | unit | `test/unit/web/switch-cache-view.test.ts` |
| 28 | Hộp thoại switch 4 khổ × sáng/tối: có session lớn, account hết hạn mức, không có session lớn, chưa cài cache guard, đang tải; không tràn, chip không rớt dòng | UI | `test/ui/dashboard-actions.ui.js`, `test/ui/dashboard-layout.ui.js` |
| 29 | Claude thật: `SessionStart` resume (K1 ✔), `rate_limits` trong status line Pro (K4), hộp thoại resume (K2, chủ dự án) | Claude thật / thủ công | ghi ở §13 |

## 12. Các bước (mỗi bước "xong khi" = test xanh; chủ dự án review cuối mỗi phase)
| Bước | Việc | Xong khi |
|---|---|---|
| 2A.1 | K4: ghi một input status line thật (bản tạm, tự xoá) → xác nhận `rate_limits` | Có bằng chứng ở §13 |
| 2A.2 | Rules: `snapshotFromResume`, luật §10.1, §10.2, `limitHint` (test đỏ trước cho dòng 15, 17) | Dòng 12, 14–19 xanh |
| 2A.3 | Entry `SessionStart` + state v2 + statusline/hook dùng resume và mốc switch | Dòng 13, 14, 15, 17 xanh |
| 2A.4 | Installer + cài lại trên máy chủ dự án (dry-run trước, sao lưu) | Dòng 20 xanh; `/hooks` thấy 3 entry |
| 2B.1 | Port + adapter + subscription trong composition (mốc switch) | Dòng 23–25 xanh |
| 2B.2 | `switch-cache-cost` + preview + API | Dòng 21, 22, 26 xanh |
| 2B.3 | Web: view + dialog + CSS theo `mockups/switch-cache-cost-v1.html` (đã duyệt) | Dòng 27–28 xanh, **đã xem ảnh** `test-output/ui/` |
| 2B.4 | Docs: decisions #60, roadmap, README (cache guard + hộp thoại switch), codebase-summary, `docs/claude-code-integration.md` (bảng add-on), learning (journal + playbook) | `npm run check` xanh (gồm test docs trỏ file thật) |
| Cuối | Self-review `docs/feature-workflow.md` §3, báo cáo cái đã kiểm / chưa chắc | Báo cáo cho chủ dự án |

## 13. Kết quả kiểm phase 2
| # | Kết quả |
|---|---|
| K1 | ✔ 25/10, 2.1.310: `claude -p --resume <id>` với hook ghi input → `{"source":"resume","seconds_since_last_response":2,"context_tokens":30576,"prompt_cache_likely_expired":false,"estimated_cache_write_usd":0.0061}`; prompt sau đó bị hook chặn, `num_turns` 0. Transcript tạm đã xoá |
| K2 | Chờ chủ dự án (test sáng 26/10) |
| K4 | Chờ bước 2A.1 |

### 13.1 Bảng nguồn dữ liệu cho mockup (checklist §7.6 của design guidelines)
| Ô trên mockup | Nguồn | Có từ |
|---|---|---|
| Tên / thư mục session trong hộp thoại switch | `claude agents --json` + tiến trình (đã có) | hôm nay |
| "~439K sẽ ghi lại" mỗi session | File trạng thái cache guard ← status line `prompt_cache.recache_tokens_if_cold` (A) | 2B.2 |
| "Account hiện tại còn 13% phiên" | `/usage` mới nhất của account đang dùng (`usage_limit_readings`, đã có) | 2B.2 |
| Thanh trạng thái: còn N phút, số token, nghỉ N giờ | `prompt_cache` (A) / `SessionStart` resume (A) | phase 1 / 2A |
| "đã switch account 16:13" | Mốc switch do dashboard ghi (2c) | 2B.1 |
| "phiên 87%" | Status line `rate_limits.five_hour.used_percentage` (A, K4) | 2A |

