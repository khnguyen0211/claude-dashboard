# Plan 05 — Conversations: kế hoạch triển khai (bản 2)

> Viết lại 20/10/2026 sau review sâu + nghiên cứu cách Claude Code quản lý session (tài liệu chính thức + quét cấu trúc
> 266 transcript thật trên máy chủ dự án, chỉ đếm, không đọc nội dung). Claude Code trên máy: **2.1.304**.
> Thay Phase 2 của `plans/04-backend-architecture-and-tasks.md`. Giao diện đã duyệt: `mockups/project-detail-v4.html`.
> Quyết định áp dụng: `docs/decisions.md` #35, #38 (một phần thay bởi #49), #39, #46, **#47–#51** (mới, §0.3), **#53** (21/10/2026, Q7).

---

## 0. Phạm vi

### 0.1 Mục tiêu
Trong trang của một project, chủ máy thấy **đúng những conversation Claude Code đang giữ** cho thư mục đó (kể cả thư mục con),
tìm được (gõ không dấu), đánh dấu ★, ẩn, đọc lại các lượt gần nhất, rồi **Tiếp tục**, mở **Bản sao** (fork) hoặc mở
**conversation mới** bằng một cú bấm, trong terminal đã chọn, bằng account đang dùng cho cả máy.

**Nguyên tắc gốc: làm giống Claude Code.** Cái gì Claude Code đã có cách làm (thế nào là một conversation, tiêu đề, `--continue`,
fork, xoá sau 30 ngày) thì dashboard làm y như vậy; dashboard chỉ thêm thứ Claude Code không có (★, ẩn, tìm không dấu, xem nhanh).

### 0.2 Ngoài phạm vi
| Không làm | Vì sao |
|---|---|
| Sửa / xoá / copy transcript | Claude Code là chủ transcript (quyết định 38) |
| ~~Gửi prompt từ web, chat trong dashboard~~ | ~~Dashboard mở Claude Code, không thay nó~~ → từ 24/10/2026 gõ ngay trong trang bằng chính terminal của Claude Code (quyết định 57, `plans/06-web-terminal.md`); chat UI tự vẽ vẫn không làm |
| Hiện kết quả tool, thinking, nội dung file Claude đọc | Có thể chứa bí mật; quá dài |
| ~~Markdown đầy đủ~~ | ~~Chữ thuần + khối code + `inline code` (quyết định 39)~~ → từ 23/10/2026 chữ trả lời của Claude hiện Markdown (quyết định 55); HTML thô vẫn không bao giờ render |
| Lưu trữ conversation lâu hơn Claude Code | Quyết định 49: Claude Code xoá thì dashboard xoá theo. Cơ chế dọn / lưu nâng cao: để sau |
| Session `claude -p` / Agent SDK / `/loop` | Claude Code ẩn chúng khỏi `/resume` và `--continue` (quyết định 48) |
| Conversation trên claude.ai / cloud / máy khác | Không có nguồn trên máy này |
| Hooks của Claude Code (`SessionStart`…) để biết session mới | Phải ghi vào `~/.claude/settings.json` của chủ máy; quét `stat` đủ nhanh. Xem lại nếu cần |
| Hooks / MCP / sửa file ở tab Harness | Quyết định 34; Harness chỉ đọc dữ liệu đã có |
| Nhãn (label) | Cột có sẵn, UI chưa dùng |

### 0.3 Đã chốt (20/10/2026)
| # | Quyết định | Ghi ở |
|---|---|---|
| Q1 | Lưu **prompt đầu + prompt cuối, cắt ≤ 300 ký tự** trong DB để tìm kiếm | #47 |
| Q2 | **Làm giống Claude Code**: ẩn session `-p`/SDK/`/loop`; tiêu đề tên đặt > tiêu đề AI > tóm tắt > **prompt đầu**; ~~"Tiếp tục" trên thẻ = conversation mới nhất **có trả lời** của **thư mục gốc**~~ (thay bởi Q7); resume trong thư mục session bắt đầu | #48 |
| Q3 | Transcript bị Claude Code xoá (sau `cleanupPeriodDays`, mặc định 30 ngày, hoặc `claude purge`) → dashboard **xoá dòng + ★/ẩn** theo; session bị `/cd` chuyển chỗ → đi theo | #49 (thay phần "giữ dòng mờ" của #38) |
| Q4 | Phụ thuộc **2 tầng**: tầng A (có tài liệu) quyết định mở được hay không; tầng B (nội dung dòng, không tài liệu) chỉ để hiển thị, hỏng thì xuống cấp, **không bao giờ chặn Tiếp tục / Bản sao** | #50 |
| Q5 | Khung trang project rộng tối đa **1200px** (`[data-wide]`); tab mặc định **Conversations**; xem đã ẩn bằng `ẩn:` trong ô tìm; Harness chỉ đọc | #51 |
| Q6 | Bắt đầu ngay; bước 0 tốn vài cent Haiku | |
| Q7 | (21/10/2026) **Bỏ "Tiếp tục conversation mới nhất"** ở mọi nơi: chủ máy tự chọn conversation trong danh sách rồi resume đúng sid đó; không còn picker nào đoán (port `ConversationPicker`, `pickLatestConversation`, mode `continue` bị gỡ). Thẻ project bỏ ↻ Tiếp tục (giữ + Mới); Ctrl K Enter = mở trang project (tab Conversations), Shift Enter = mới; trang Accounts "Tiếp tục session" và CLI `claude-switch <account>` chạy `claude --resume` **không id** = picker `/resume` của chính Claude Code (`-New`, `-Session <id>` giữ nguyên). Dòng **không có tiêu đề** (không tên, không tiêu đề AI, không tóm tắt, không prompt) bị **ẩn**, trừ `unreadable`. Lá của chuỗi lượt = dòng có uuid ghi **cuối** file (§5.6). Harness: feature riêng, plan này không đụng | #53 |

### 0.4 Định nghĩa xong (cả tính năng)
1. `npm run check` xanh (typecheck, lint, format, depcruise, unit, characterization, UI 4 khổ).
2. Fixture transcript thật do Claude Code sinh (version ghi rõ) có test cho mọi loại dòng parser dùng; bảng K (§2.3) điền đủ.
3. Đo hiệu năng đạt ngân sách §10 trên máy chủ dự án (số liệu trong báo cáo).
4. Kiểm chứng thật trên sandbox: resume, fork, mới, "đang chạy" (cả session nền) — bằng chứng: lệnh đã chạy + transcript sinh ra.
5. Checklist UI/UX §7 trên code, ảnh 4 khổ × sáng/tối đã xem; topbar test xanh.
6. Docs cập nhật (§14). Báo cáo tiếng Việt.

---

## 1. Hiện trạng code (dùng lại)
| Có sẵn | File | Dùng cho |
|---|---|---|
| DB + migration theo `user_version` (v1, v2) | `src/infrastructure/persistence/sqlite/sqlite-database.ts`, `migrations.ts` | thêm v3 (**`launches_by_session` đã có ở v2**, không tạo lại) |
| `LaunchProject` (new / continue), `ClaudeSessionSpec` có `resume` + `fork` | `src/application/projects/launch-project.ts`, `ports/terminal-launcher.ts` | thêm resume / fork theo `sessionId` |
| `LaunchLog` (`mode: new/continue/resume/fork`) | `ports/launch-log.ts`, `sqlite-launch-log.ts` | thêm `lastBySession` |
| Port `ConversationPicker` (đọc thẳng file, chỉ slug thư mục gốc) | `ports/conversation-picker.ts`, `claude-project-dirs.ts#pickLatestConversation` | **gỡ** (Q7, quyết định 53): không còn ai chọn "mới nhất" |
| Slug thư mục, tìm thư mục slug (cả slug > 200 ký tự) | `claude-project-dirs.ts#projectSlug/projectDirsFor` | liệt kê transcript |
| Parse dòng usage (key `message.id:requestId`, bỏ `<synthetic>`, trùng key → **giữ dòng cuối**) | `transcript-usage-reader.ts#parseUsageLine` | token của conversation (cùng luật) |
| Project sâu nhất sở hữu một thư mục | `domain/project/project-ownership.ts#owningProjectKey` | conversation thuộc project nào |
| Session đang chạy (`claude agents --json`: `sessionId`, `cwd`, `kind`) | `ports/claude-session-manager.ts`, `claude-session-inventory.ts` | "Đang chạy" |
| Bỏ dấu / chữ thường | `domain/shared/text.ts` | `search_text` |
| `ClaudeSetup` trong `GET /tree` | `application/projects/browse-project.ts` | tab Harness |
| Trang project v3 (cây + file), topbar test | `web/project-detail/`, `test/ui/topbar-layout.ui.js` | tab Source |

`src/composition/app-services.ts` **196 dòng** → wiring ở file mới `src/composition/conversation-services.ts`. Mọi file < 200 dòng.

---

## 2. Claude Code quản lý conversation thế nào (sự thật đã kiểm)

### 2.1 Tầng A — có tài liệu (code.claude.com/docs: sessions, cli-reference, checkpointing, hooks, claude-directory)
| Sự thật | Dùng cho |
|---|---|
| Transcript ở `~/.claude/projects/<slug>/<session-id>.jsonl`; slug = đường dẫn thư mục làm việc, ký tự không phải chữ/số → `-`; > 200 ký tự thì cắt 200 + hash | liệt kê, sid = tên file |
| Mỗi dòng một JSON; "the entry format is internal to Claude Code and changes between versions" | lý do có tầng B + xuống cấp |
| Xoá tự động sau `cleanupPeriodDays` (mặc định 30 ngày); `claude purge` xoá cả project | quyết định 49 |
| `--resume <id>`: tìm ở project hiện tại + worktree, rồi mọi project khác (từ 2.1.223); trùng ở 2 project → "not found". Cũng nhận đường dẫn `.jsonl` | resume |
| `--continue`: conversation gần nhất **của thư mục hiện tại**; bỏ qua session `-p`/SDK và session có prompt đầu `/loop` | luật ẩn giống nó; dashboard **không** tự chọn "gần nhất" (Q7) |
| `--resume` không kèm id: mở picker `/resume` để người dùng tự chọn | "Tiếp tục session" ở trang Accounts + CLI `claude-switch` (Q7) |
| `/resume` picker: mặc định chỉ worktree hiện tại; bỏ qua `-p`/SDK/`/loop`; mỗi dòng hiện **tên đặt, nếu không thì tiêu đề AI, tóm tắt, hoặc prompt đầu** + giờ + nhánh git + cỡ file | danh sách, tiêu đề |
| `--fork-session` (với `--resume`/`--continue`) và `/branch`: **id mới, chép lịch sử** sang file mới; bản gốc giữ nguyên | fork; không cộng token giữa các bản |
| Resume cùng một session ở 2 terminal không fork → tin nhắn **xen kẽ** trong một file | popup "đang chạy" |
| Resume một **session nền (`--bg`) đang chạy** kèm cờ cấu hình (vd `--dangerously-skip-permissions`) → Claude Code **thoát mã 1** | chỉ cho Bản sao khi đang chạy nền |
| `/clear`, `/resume`, `/branch` trong một tiến trình → tiến trình **chuyển sang session khác** | sid đang chạy chỉ lấy từ `claude agents --json`, không từ command line |
| `/cd` **chuyển** session sang thư mục slug khác | index đi theo sid, không coi là đã xoá |
| Rewind (`/rewind`, Esc Esc) và compact: lịch sử cũ **vẫn nằm trong file** | đọc lượt theo nhánh đang dùng |
| Session `bypassPermissions` resume trong terminal **không** được khôi phục quyền → phải truyền lại cờ | đã có (`SKIP_PERMISSIONS_FLAG`) |
| `--session-id <uuid>`, `-n <tên>`, `claude agents --json` | new, fork (nếu K6), đang chạy |

### 2.2 Tầng B — đo trên 266 transcript thật của máy chủ dự án (2.1.29x–2.1.304, không tài liệu)
| Đo được | Hệ quả |
|---|---|
| 0 file có tên không phải UUID; 0 sid lệch tên file; 0 sid nằm ở 2 thư mục | sid = tên file là đủ |
| **154/266 file (58%) `entrypoint: "sdk-cli"`** (session `-p`/SDK); 23 `claude-vscode`, 1 `claude-desktop`, còn lại `cli` | lọc như Claude Code (quyết định 48) |
| **78/266 file có nhiều `cwd`**; `cwd` **đầu tiên** khớp slug ở 266/266 | resume ở `cwd` đầu tiên |
| **20 file có 31 điểm rẽ prompt\|prompt** trong cây `parentUuid` (rewind); 1080 điểm rẽ assistant\|tool_result (tool song song, bình thường) | đọc lượt theo chuỗi `parentUuid` từ lá cuối |
| 249 dòng user có `parentUuid: null` (đầu file / sau compact) | chuỗi dừng ở compact → K12 |
| ~30 loại dòng: `assistant`, `attachment`, `user`, `last-prompt`, `atis-latch`, `ai-title`, `mode`, `api-request-blob`, `permission-mode`, `api-request`, `file-history-*`, `queue-operation`, `system:*` (turn_duration, away_summary, local_command, compact_boundary…), `bridge-session`, `frame-link`, `cost-state`, `agent-name`, `custom-title`, `continued-in`… | danh sách "biết, bỏ qua" lấy từ fixture; chỉ loại **thật sự lạ** mới đếm |
| Prompt do hệ thống sinh: `origin.kind = "task-notification"`, `promptSource: "system"` | không phải prompt người dùng |
| Phát hành gần như hằng ngày (2.1.302 → 2.1.304 trong vài ngày) | probe cấu trúc lúc khởi động (§5.8) |

### 2.3 Bảng K — phải trả lời bằng fixture thật ở bước 0 (luật 5)
| # | Câu hỏi | Nếu khác dự kiến |
|---|---|---|
| K1 | Prompt người dùng: `type:"user"`, `message.content` chuỗi hoặc mảng có khối `text`; mảng chỉ `tool_result` / có `toolUseResult` = không phải prompt; `origin.kind` ≠ `human` (khi có) = không phải prompt | parser theo đúng hình dạng thấy được |
| K2 | Lệnh slash (`<command-name>`), `isMeta`, `isVisibleInTranscriptOnly`, "[Request interrupted by user]" | `command` / bỏ qua |
| K3 | `isSidechain:true` trong file chính | bỏ khỏi lượt, vẫn cộng token |
| K4 | Compact: `system:compact_boundary`, `isCompactSummary`, `parentUuid` null + có trường nối về trước không (`logicalParentUuid`?) | "Xem cũ hơn" qua mốc compact hay dừng |
| K5 | `summary` (kiểu cũ) còn không | thứ tự tiêu đề |
| K6 | `--resume <id> --fork-session --session-id <uuid>`: chấp nhận? file mới mang đúng `<uuid>`? | có → biết trước id bản sao; không → bản sao hiện ở lần quét sau |
| K7 | Bản sao có trường trỏ về gốc không (`continued-in`? khác?) | có → để sau; không → không suy đoán |
| K8 | `--resume` từ thư mục khác `cwd` đầu tiên | đã chốt: mở ở `cwd` đầu tiên; mất thì ở gốc project (Claude tự tìm theo id) |
| K9 | `claude -p` sinh transcript `entrypoint: "sdk-cli"` ở mọi dòng? `/loop` đầu tiên trông thế nào | luật ẩn (quyết định 48) |
| K10 | `--resume` (không fork) ghi tiếp **cùng file, cùng sid** | nếu không: đổi mô hình "đang chạy" + ★ |
| K11 | Rewind: lá cuối file = nhánh đang dùng; nhánh bỏ vẫn trong file | thuật toán §5.6 |
| K12 | `/clear` trong một tiến trình → file mới; `claude agents --json` báo sid mới | "đang chạy" |
| K13 | `/cd` → file chuyển thư mục slug (file cũ biến mất) | §5.4 "chuyển chỗ" |
| K14 | Session nền `--bg`: transcript ở đâu, `claude agents --json` báo `kind` gì; resume kèm cờ → mã 1 | chính sách §6.1 |

Fixture lưu ở `test/fixtures/claude-code/<version>/` kèm `README.md` (lệnh đã chạy, version). Không chứa dữ liệu của chủ máy.

### 2.4 Kết quả bước 0 (Claude Code 2.1.304, 20/10/2026)
Bằng chứng: `test/real-claude/transcript-contract.real.js` (xanh, khẳng định từng câu), fixture đã làm sạch
`test/fixtures/claude-code/2.1.304/` (`test/real-claude/fixture-sanitizer.js`), parser test trên fixture.

| # | Kết quả | Ảnh hưởng thiết kế |
|---|---|---|
| K1 | Prompt gõ: `origin.kind:"human"`, `promptSource:"typed"`; `-p`: `promptSource:"sdk"`, không `origin`; kết quả tool có `toolUseResult` | như dự kiến |
| K2 | Lệnh: `<command-name>/x</command-name>` hoặc chuỗi thô `/x`; output: `<local-command-stdout>`; `/rename` ghi là dòng `system:local_command` (không phải user) | parser nhận cả hai dạng lệnh |
| K4 | `compact_boundary` có `logicalParentUuid`; dòng tóm tắt `isCompactSummary` + `isVisibleInTranscriptOnly` | "Xem cũ hơn" đi qua mốc compact được (Phase 2) |
| K6 | `--resume <id> --fork-session --session-id <uuid>`: chấp nhận, file mới mang đúng `<uuid>` | biết trước id bản sao |
| K7 | `/branch` ghi `forkedFrom` trên các dòng; fork bằng cờ CLI không ghi gì trỏ về gốc | không hiện "bản sao của…" (không suy đoán) |
| K9 | `-p` → `entrypoint:"sdk-cli"` | ẩn như quyết định 48 |
| K10 | `--resume` ghi tiếp cùng file, cùng id | như dự kiến |
| K12 | `/clear` → file mới (mở đầu bằng lệnh `/clear`, mang theo tên đã đặt) | dòng "chưa có trả lời" |
| K13 | `/cd` → file **chuyển** sang thư mục slug mới, có dòng `relocated`, các dòng sau mang `cwd` mới | **đổi**: `firstCwd` → `homeCwd` (nơi Claude Code cất session; `relocated` đặt lại), cột `home_cwd` |
| K14 | `claude agents --json` báo `kind:"background"` + `sessionId` đầy đủ (`--bg` in mã ngắn 8 ký tự); resume kèm cờ khi đang chạy → mã ≠ 0 | chính sách `running-background` |
| mới | Session chỉ chạy lệnh local (`/cost`) **không có transcript** ở 2.1.304 | "chưa có trả lời" chỉ còn từ file cũ / `/clear` |
| mới | Mở `claude` từ trong một session Claude Code: biến `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_CODE_SESSION_ID`… làm session mới **không ghi transcript** | **bug app đã sửa**: `claudeEnvFor` bỏ các biến này (test đỏ trước) |
| K11 | Rewind cần bàn phím, không tự động hoá được; hình dạng đã đo trên transcript thật (§2.2); `last-prompt.leafUuid` trỏ lá đang dùng | Phase 2: **lá = dòng có uuid ghi cuối** (một cách, chỉ dựa cấu trúc cây); bước 6.0 đếm trên các file có rewind của máy chủ dự án xem `leafUuid` có lệch không |
| K3, K5, K8 | Không gặp trong kịch bản (sidechain, `summary` kiểu cũ có ở transcript cũ); K8 không cần nữa: `--resume <id>` tìm mọi project từ 2.1.223 | giữ luật dự kiến |

---

## 3. Kiến trúc

### 3.1 Bản đồ module (mỗi file một trách nhiệm, < 200 dòng)
```
domain/conversation/
  conversation-summary.ts        ConversationSummary (bất biến) + emptySummary()
  fold-facts.ts                  foldFacts(summary, facts) → summary  (thuần; đọc tăng dần = đọc một lần)
  conversation-rules.ts          conversationTitle (custom > ai > legacy summary > first prompt), isListed (bỏ sdk-cli, /loop),
                                 conversationSource (giống /resume, quyết định 48)
  transcript-fact.ts             TranscriptFact (kiểu thuần; ACL sinh, domain gộp)
  conversation-policy.ts         state(summary, running) → ready|no-reply|running|running-background|unreadable ; allowedActions
  turn.ts                        Turn, foldTurns(facts) → Turn[]
  excerpt.ts                     excerpt(text, 300): gọn khoảng trắng, bỏ ký tự điều khiển, không cắt giữa cặp surrogate

application/ports/
  transcript-store.ts            list(folder) · read(file, fromByte) · exists(file)   (+ readTurns ở Phase 2)
  conversation-index.ts          get · under(folderKey, search) · save · remove
  conversation-marks.ts          of(sids) · set(sid, change, at) · remove(sids)
  running-sessions.ts            bySessionId(): Promise<Map<sid, RunningSession>>
  ~ launch-log.ts                + lastBySession(sids)
  - conversation-picker.ts       gỡ (Q7)

application/conversations/
  conversation-indexer.ts        refresh(projectId?) — single-flight, tiến độ, nền
  conversation-queries.ts        list(projectId, filter) · read(projectId, sid, before?)
  mark-conversation.ts           execute(projectId, sid, {starred?, hidden?})
  conversation-view.ts           ConversationView, TurnPageView
~ application/projects/launch-project.ts     + resume / fork / ifRunning
~ application/projects/project-queries.ts    + conversationCount

infrastructure/claude-code/conversations/     (ACL: mọi hiểu biết về transcript nằm ở đây)
  transcript-line-types.json     loại dòng "biết, bỏ qua" (kèm version kiểm), như account-scoped-state-keys.json
  transcript-line-parser.ts      dòng JSON → TranscriptFact[] (0..n)
  transcript-incremental-reader.ts   đọc từ byte, dừng ở '\n' cuối, nhường event loop
  transcript-file-list.ts        file .jsonl (tên UUID) của project + thư mục con (slug)
  transcript-active-chain.ts     uuid → parent + offset; chuỗi từ lá cuối → mốc byte các prompt đang dùng
  transcript-turn-reader.ts      LRU 8 file (file, size, mtime) + đọc một trang lượt
  fs-transcript-store.ts         ghép thành port TranscriptStore
  transcript-structure-probe.ts  đếm loại dòng lạ trên N file mới nhất (chỉ đếm) → cảnh báo
infrastructure/persistence/sqlite/
  ~ migrations.ts                + v3 ; sửa chú thích "never stored: conversation text" (quyết định 47)
  sqlite-conversation-index.ts · sqlite-conversation-marks.ts · ~ sqlite-launch-log.ts (+ lastBySession)
infrastructure/claude-code/
  cached-running-sessions.ts     RunningSessions: cache 5 s trên ClaudeSessionManager.list
  - claude-project-dirs.ts#pickLatestConversation   gỡ (Q7); "continue" của launcher = `claude --resume` không id

interfaces/http/controllers/conversation-routes.ts
composition/conversation-services.ts

web/project-detail/            (trang v4)
  ~ main.ts, page-tabs.ts (URL ?tab=, history), components/sidebar-head.ts
  conversations/  conversations-store.ts · conversations-data.ts · conversation-row-view.ts (thuần, có test)
                  components/ conversation-list.ts · conversation-view.ts · turn-view.ts · running-dialog.ts
  harness/        components/harness-list.ts (+ file-view)
  source/         (cây + file v3, chuyển vào khung mới)
```
Luật tầng giữ nguyên (`npm run depcruise`). `web/` import kiểu server bằng `import type`.

### 3.2 Luồng phụ thuộc
```
HTTP conversation-routes ─▶ ConversationQueries ─▶ ConversationIndex (SQLite) ─┬▶ ConversationMarks
                         │                                                     ├▶ RunningSessions (cache 5 s)
                         │                                                     ├▶ LaunchLog.lastBySession
                         │                                                     └▶ TranscriptStore.readTurns (khi đọc lượt)
                         ├▶ MarkConversation ─▶ ConversationMarks
                         └▶ ConversationIndexer.refresh (nền) ─▶ TranscriptStore ─▶ foldFacts ─▶ ConversationIndex
project-routes /launch ─▶ LaunchProject ─▶ ConversationIndex · RunningSessions
                                           · TerminalLauncher · LaunchLog
```

---

## 4. Mô hình dữ liệu

### 4.1 Kiểu (rút gọn)
```ts
// domain/conversation/transcript-fact.ts — ACL sinh, domain chỉ nhận dữ liệu thuần (+ { kind: "relocated" }, §2.4 K13)
type TranscriptFact =
  | { kind: 'meta'; at: string; cwd: string | null; branch: string | null; version: string | null; startedFrom: SessionOrigin | null }   // ACL đổi entrypoint (session-origin.ts)
  | { kind: 'customTitle'; text: string } | { kind: 'aiTitle'; text: string } | { kind: 'legacySummary'; text: string }
  | { kind: 'prompt'; at: string; text: string }                       // người gõ (K1, K2)
  | { kind: 'command'; at: string; name: string }                      // /usage, /loop… (không phải prompt)
  | { kind: 'reply'; at: string; messageId: string; text: string }     // chữ của Claude, một khối
  | { kind: 'tool'; at: string; messageId: string; name: string; brief: string | null }
  | { kind: 'usage'; key: string; model: string; input: number; output: number; cacheWrite: number; cacheRead: number }
  | { kind: 'compact'; at: string };

// domain/conversation/conversation-summary.ts
interface ConversationSummary {
  sessionId: string;
  homeCwd: string | null; homeCwdKey: string | null;            // thư mục session bắt đầu = slug (đo 266/266)
  startedFrom: 'terminal'|'script'|'vscode'|'desktop'|'other'|null; firstCommand: string | null;   // ẩn giống Claude Code
  ccVersion: string | null; branch: string | null;                 // mới nhất
  customTitle; aiTitle; legacySummary; firstPrompt; lastPrompt: string | null;   // excerpt ≤ 300
  startedAt; lastActivityAt: string | null;
  prompts: number;                                                 // số prompt người gõ trong file ("N lượt")
  hasReply: boolean;
  tokens: { input; output; cacheWrite; cacheRead }; models: string[];
  format: 'known' | 'unknown';
}
// sổ sách file (không thuộc domain): { filePath, fileSize, fileMtime, indexedBytes, lastUsage: {key, input, output, cacheWrite, cacheRead} | null }

interface Turn { index: number; at: string; prompt: string; reply: string[]; tools: { name: string; count: number }[]; compacted: boolean }
```
"N lượt" = số prompt chủ máy đã gửi trong file (gồm cả nhánh đã rewind: số thật, không suy luận).

### 4.2 Schema v3 (thêm vào `migrations.ts`, không sửa v1–v2)
```sql
CREATE TABLE conversations (
  session_id        TEXT PRIMARY KEY,           -- = tên file (đo: không trùng giữa các thư mục; Claude Code cũng từ chối id trùng)
  file_path         TEXT NOT NULL,              -- đổi khi /cd chuyển session (relocate)
  home_cwd         TEXT,
  home_cwd_key     TEXT,                       -- pathKey(home_cwd): so khớp project (tiền tố, project sâu nhất)
  entrypoint        TEXT, first_command TEXT,   -- ẩn session -p/SDK, /loop (quyết định 48); v4: đổi tên started_from (giá trị của dashboard)
  file_size         INTEGER NOT NULL,
  file_mtime        REAL NOT NULL,
  indexed_bytes     INTEGER NOT NULL,           -- luôn ngay sau một '\n'
  last_usage        TEXT,                       -- JSON {key,input,output,cacheWrite,cacheRead}: usage vắt qua 2 lần đọc → thay, không cộng
  format            TEXT NOT NULL,              -- 'known' | 'unknown'
  cc_version        TEXT, git_branch TEXT,
  custom_title      TEXT, ai_title TEXT, legacy_summary TEXT,
  first_prompt      TEXT, last_prompt TEXT,     -- excerpt ≤ 300 ký tự (quyết định 47)
  search_text       TEXT NOT NULL DEFAULT '',   -- tiêu đề + 2 prompt, chữ thường, bỏ dấu
  started_at        TEXT, last_activity_at TEXT,
  prompts           INTEGER NOT NULL DEFAULT 0,
  has_reply         INTEGER NOT NULL DEFAULT 0,
  input_tokens      INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0,
  cache_write_tokens INTEGER NOT NULL DEFAULT 0, cache_read_tokens INTEGER NOT NULL DEFAULT 0,
  models            TEXT NOT NULL DEFAULT '[]'
);
CREATE INDEX conversations_by_cwd ON conversations(home_cwd_key, last_activity_at DESC);
CREATE TABLE conversation_marks (
  session_id TEXT PRIMARY KEY,                  -- không khoá ngoại: index dựng lại được; xoá cùng dòng index (quyết định 49)
  starred    INTEGER NOT NULL DEFAULT 0,
  hidden     INTEGER NOT NULL DEFAULT 0,
  label      TEXT,                              -- chưa dùng ở UI
  updated_at TEXT NOT NULL
);
```
**v4 (review 20/10/2026):** `entrypoint` → `started_from` (giá trị của dashboard, ACL `session-origin.ts` đổi từ giá trị
Claude Code: domain và DB không biết chuỗi nào của Claude Code) + `reader_version` (sửa parser = tăng `READER_VERSION` trong
`transcript-line-parser.ts` → mọi transcript được đọc lại; nếu không, cache giữ mãi kết quả của parser cũ).

Không có `gone_at`: transcript mất = xoá dòng (quyết định 49). Token theo conversation **không** cộng thành tổng project (fork chép lịch sử → đếm đôi); tổng nếu cần thì khử trùng toàn cục theo key như trang Accounts.

### 4.3 Không bao giờ lưu
Token OAuth, câu trả lời của Claude, kết quả tool, thinking, nội dung file. Prompt chỉ lưu đoạn ≤ 300 ký tự (đầu và cuối).

---

## 5. Thuật toán

### 5.1 Parser dòng (ACL) — `transcript-line-parser.ts`
| Dòng | Điều kiện | Fact |
|---|---|---|
| có `cwd`/`gitBranch`/`version`/`timestamp`/`entrypoint` | | `meta` |
| `custom-title` / `ai-title` (bản sau đè) / `summary` (K5) | | `customTitle` / `aiTitle` / `legacySummary` |
| `user` | không `isSidechain`, `isMeta`, `isCompactSummary`, `toolUseResult`, `isVisibleInTranscriptOnly`; `origin.kind` vắng hoặc `human`; content chuỗi hoặc có khối `text`; không phải `<command-name>` | `prompt` |
| `user` | `<command-name>…` | `command` |
| `system:compact_boundary` / `isCompactSummary` | | `compact` |
| `assistant` | không `isSidechain`, `model ≠ <synthetic>`, khối `text` | `reply` |
| `assistant` | khối `tool_use` | `tool` (chỉ **tên tool**; brief = đường dẫn tương đối cho Read/Edit/Write, **không** lấy lệnh Bash: có thể chứa bí mật) |
| `assistant` có `usage` | `parseUsageLine` | `usage` (cả sidechain: token là thật) |
| loại có trong `transcript-line-types.json` | | không fact (biết, bỏ qua) |
| JSON hỏng / loại không có trong danh sách | | không fact; đếm `unknown` |
- `format = 'unknown'` khi file có dòng mà **không nhận ra được dòng `user`/`assistant` nào**. Loại lạ khác chỉ đếm cho probe.
- Tiền lọc bằng chuỗi trước `JSON.parse`: dòng `user` có `"toolUseResult"` (kết quả tool, có khi vài MB) → bỏ qua không parse.

### 5.2 Đọc tăng dần — `transcript-incremental-reader.ts`
- `createReadStream(file, { start })` khối 256 KB; tách ở byte `0x0A` (UTF-8 an toàn); phần sau `\n` cuối là dòng dở → không đọc.
- Mỗi ~2 MB: `await setImmediate()`.
- `size < indexed_bytes` → đọc lại từ 0. Lỗi đọc (khoá / vừa xoá) → bỏ qua lần này, giữ dòng cũ.

### 5.3 Gộp dữ kiện — `fold-facts.ts`
- Bất biến: `fold(fold(s, a), b) === fold(s, a ++ b)` (test thuộc tính: cắt fixture ở ~50 vị trí mẫu, gồm cả giữa dòng).
- `prompts += 1` mỗi `prompt`; `hasReply ||= reply|tool`.
- Token: trong một lần đọc, trùng `key` → giữ dòng **cuối** (giống `TranscriptUsageReader`). Key đầu của lần đọc mới trùng
  `last_usage.key` → **trừ** số cũ, **cộng** số mới. Lưu usage cuối vào `last_usage`.
- `homeCwd`, `startedFrom`, `startedAt`, `firstPrompt`, `firstCommand` đặt một lần; `branch`, `version`, `lastActivityAt`, `lastPrompt` = mới nhất.
- `searchText` = bỏ dấu(chữ thường(tiêu đề + firstPrompt + lastPrompt)).

### 5.4 Indexer — `conversation-indexer.ts`
```
refresh(projectId?):   -- single-flight theo khoá (all | projectId); refresh(A) khi đang chạy all → chờ lần all;
                       -- refresh all khi đang chạy refresh(A) → chạy sau lần A (không hai lần đọc cùng file)
  for p in (projectId ? [p] : all projects):
    files = store.list(p.path)               -- slug của p + slug bắt đầu "<slug p>-", tên UUID; chỉ stat
    for f in files:
      row = index.get(f.sessionId)
      if row && row.filePath != f.file: index.relocate(sid, f.file) ; row = null   -- /cd chuyển chỗ (K13): đọc lại từ 0
      if row && row.size == f.size && row.mtime == f.mtime: continue
      from = row && f.size >= row.indexedBytes ? row.indexedBytes : 0
      summary = fold(from == 0 ? empty(sid) : row.summary, store.readFacts(f.file, from))
      index.upsert(summary, bookkeeping)
    for row in index.byOwnerPrefix(p) not in files:
      if !store.exists(row.filePath): index.remove(sid) ; marks.remove([sid])      -- quyết định 49
```
- Slug thư mục con khớp nhầm (`C:\a\b-c` vs `C:\a\b\c`, anh em `C:\a\b-x`) → lưu dòng nhưng tính thuộc project nào bằng
  `owningProjectKey(home_cwd_key)` lúc truy vấn (project lồng nhau cũng đúng).
- Chạy nền lúc khởi động (sau `warmUpTokenUsage`), khi mở tab Conversations, khi quay lại tab trình duyệt, mỗi 30 s lúc tab mở.
  Tiến độ `{ done, total }`.

### 5.5 ~~Picker "Tiếp tục"~~ — gỡ (Q7, quyết định 53, 21/10/2026)
Chủ máy không cần "Tiếp tục conversation mới nhất" (hay chọn sai conversation mình muốn); họ chọn trong danh sách rồi resume
đúng sid. Không còn code nào đoán "mới nhất": gỡ port `ConversationPicker`, `pickLatestConversation` (bản này còn lệch quyết định
48: không bỏ session `-p` / SDK), mode `continue` của `LaunchProject`. Nơi cần "mở lại mà chưa biết sid" (Accounts "Tiếp tục
session", CLI `claude-switch <account>`) chạy `claude --resume` không id: Claude Code tự hiện picker `/resume` của nó (luật 11b).
`launches.mode = 'continue'` cũ vẫn đọc được (lịch sử), không ghi mới.

### 5.6 Đọc lượt — `transcript-active-chain.ts` + `transcript-turn-reader.ts`
- Lần đầu mở file: quét một lần, mỗi dòng không sidechain giữ `{uuid, parentUuid, offset, isPrompt}`; **lá** = dòng có uuid cuối
  cùng; đi ngược `parentUuid` → các **prompt** đang dùng (bỏ nhánh đã rewind, K11); ở mốc compact (`parentUuid` null) đi tiếp theo
  `logicalParentUuid` (K4). Dòng chữ / tool hiện khi prompt tổ tiên gần nhất của nó đang dùng (giữ nhánh tool song song; quyết định
  54, đo ở 6.0). Lượt có compact sau nó được đánh dấu "Claude Code đã tóm tắt hội thoại tới đây".
- LRU 8 file theo `(file, size, mtime)`; file lớn lên → quét tiếp từ offset cuối rồi tính lại chuỗi.
- Trang: `before` = chỉ số lượt trên chuỗi; mặc định 20 lượt cuối; parse đúng các dòng trên chuỗi trong khoảng → `foldTurns`
  (reply nối theo `messageId`, tool gom theo tên `🔧 Bash × 6 · Edit × 2`).
- Khối chữ > 20 000 ký tự cắt kèm "… (xem đầy đủ trong Claude Code)". Không bao giờ trả kết quả tool / thinking.

### 5.7 Đang chạy — `cached-running-sessions.ts`
`ClaudeSessionManager.list()` → `Map<sessionId, {pid, kind, status}>`, cache 5 s, dùng chung một lần chạy. Chỉ tin `sessionId`
từ `claude agents --json` (C: `/clear`, `/resume`, `/branch` đổi sid giữa chừng). Tiến trình không có sid → không gắn vào dòng nào.
`kind = background` → `running-background`.

### 5.8 Probe cấu trúc — `transcript-structure-probe.ts`
Lúc khởi động (nền, sau index): 5 file mới nhất, đếm loại dòng không có trong `transcript-line-types.json` và file `unknown`.
Có → cảnh báo `transcript-format-changed` trong `doctor` + log (không hiện banner, giống quyết định 10/10/2026), kèm version.

### 5.9 Mở terminal — `LaunchProject.execute(id, request)`
```
request = { mode: 'new' | 'resume' | 'fork', sessionId?, ifRunning?: 'fork' | 'open' }   -- 'continue' gỡ (Q7) → INVALID_REQUEST
kiểm chung (có sẵn): project tồn tại + ready · có account đang dùng · không đang switch
new      → spec {new, uuid mới}                                    cwd = project.path
resume   → s = ConversationQueries.get(sid) (thuộc project, listed) else CONVERSATION_NOT_FOUND
           openAs(state, mode, ifRunning) (domain policy, cả resume lẫn fork): no-reply → CONVERSATION_ACTION_NOT_ALLOWED
           (format unknown KHÔNG chặn — quyết định 50)
           r = running.get(sid):
             r.kind background → CONVERSATION_RUNNING_BACKGROUND (409; chỉ ⑂ Bản sao)  -- resume kèm cờ sẽ thoát mã 1
             r & ifRunning absent → CONVERSATION_RUNNING { session } (409, UI hỏi)
             ifRunning 'fork' → fork ; 'open' → resume thật (chủ máy chọn "Vẫn mở")
           cwd = s.homeCwd nếu còn, không thì project.path (Claude Code tự tìm theo id, từ 2.1.223)
fork     → như resume, spec {resume, sid, fork: true, newSessionId nếu K6}
launcher.open(...) ; launchLog.record({ mode, sessionId: fork ? (newSessionId ?? sid) : sid })
trả { mode, sessionId, cwd, terminal, accountEmail, forkedFrom? }
```
Lệnh do adapter dựng (kiểm UUID + `--dangerously-skip-permissions`); thêm `--fork-session` và (nếu K6) `--session-id`.

---

## 6. API
| Method · Route | Vào | Ra | Lỗi |
|---|---|---|---|
| `GET /api/projects` (~) | | `ProjectView` + `conversationCount` (listed, có trả lời, chưa ẩn) | |
| `GET /api/projects/:id/conversations` | `q` (`ẩn:` ở đầu = đã ẩn), `starred=1`, `running=1` | `{ items: ConversationView[], indexing: {done,total} \| null }` | `PROJECT_NOT_FOUND` 404 |
| `GET /api/projects/:id/conversations/:sid` | `before` | `{ turns: Turn[], hasMore, total }` (review 23/10: view của conversation đã có trong danh sách; trả lại thì phải hỏi `claude agents --json`) | `CONVERSATION_NOT_FOUND` 404 · `TRANSCRIPT_UNREADABLE` 422 · `INVALID_REQUEST` 400 |
| `POST /api/projects/:id/conversations/:sid/mark` | `{ starred?, hidden? }` | `ConversationView` | 404 · `CONVERSATION_ACTION_NOT_ALLOWED` 409 |
| `POST /api/projects/:id/launch` (~) | `{ mode, sessionId?, ifRunning? }` | `LaunchResult` (+ `forkedFrom`) | `CONVERSATION_RUNNING` 409 · `CONVERSATION_RUNNING_BACKGROUND` 409 · `CONVERSATION_NOT_FOUND` 404 · `SWITCH_IN_PROGRESS` · `NO_ACTIVE_ACCOUNT` · `WORK_DIR_NOT_FOUND` |
```ts
interface ConversationView {
  sessionId: string; title: string | null;          // null chỉ còn ở `unreadable` (dòng không tiêu đề bị ẩn, Q7)
  lastActivityAt: string | null; turns: number; branch: string | null;
  cwdRel: string | null;                            // thư mục con so với project ("" = gốc)
  source: SessionOrigin | null;                     // UI hiện nhãn VS Code / Desktop
  running: boolean; starred: boolean; hidden: boolean;
  state: 'ready' | 'no-reply' | 'running' | 'running-background' | 'unreadable';
  allowedActions: ('resume' | 'fork' | 'star' | 'hide')[];   // UI chỉ render theo đây (luật 6)
  lastLaunch: { at: string; accountEmail: string | null } | null;
}
```
- Chỉ trả conversation `listed` (quyết định 48). `sid` phải là UUID, có trong index và thuộc project; không bao giờ nhận đường dẫn file.
- Kiểu ở `application/conversations/conversation-view.ts`, `web/shared/api-types.ts` re-export; `ApiClient` thêm
  `projectConversations`, `projectConversation`, `markConversation`; `launchProject` nhận object.
- Lỗi mới vào `domain/shared/error-codes.ts` + câu tiếng Việt `src/i18n/error-messages-vi.ts`.

### 6.1 Chính sách (`conversation-policy.ts`)
| state | Khi | allowedActions |
|---|---|---|
| `ready` | có trả lời | resume, fork, star, hide |
| `running` | `claude agents` báo sid này đang chạy (tương tác) | resume (→ hỏi), fork, star, hide |
| `running-background` | đang chạy nền (`--bg`) | fork, star, hide |
| `no-reply` | chưa có trả lời | star, hide |
| `unreadable` | `format = unknown` (tầng B hỏng) | resume, fork, star, hide — chỉ không hiện tiêu đề / lượt |

---

## 7. Giao diện — theo `mockups/project-detail-v4.html`
| Phần | Chi tiết |
|---|---|
| Khung | Topbar giữ nguyên (`topbar-layout`). `.pd-work[data-wide]` rộng `max(100%, min(1200px, 100vw − 96px))`, căn giữa, cao `100dvh − 96px`; ≤ 760px một cột |
| Luật layout | `layout-audit.js`: `[data-wide]` được rộng hơn cột, tối đa 1200px, cách mép ≥ 48px, tâm trùng tâm cột; chứng minh **đỏ** trên bản lỗi trước |
| Sidebar | Tên ★ + "+ Mới" (mọi tab) · tab chữ gạch chân · nội dung tab |
| Tab theo URL | `?id=…&tab=conversations\|source\|harness`; `pushState`; `popstate`; F5 giữ tab; tab chưa mở chưa tải |
| Danh sách | Nhóm Hôm nay / Hôm qua / Tuần này / Cũ hơn (`conversation-row-view.ts`, unit test) · tìm debounce 200 ms · ★ / ● · `ẩn:` · dòng mờ (no-reply) · nhãn nhỏ "VS Code" khi `source` = vscode/desktop · "Đang đọc…" khi `indexing` · trống |
| Khung phải | Tiêu đề + "Đang chạy · giờ · N lượt · nhánh · thư mục con" · nút theo `allowedActions` · lượt (Lit, chữ thuần + khối code) · "Xem cũ hơn" · popup "đang chạy ở terminal khác" (Huỷ / Vẫn mở / ⑂ Mở bản sao); đang chạy nền: popup chỉ Huỷ / ⑂ Mở bản sao |
| `unreadable` | Dòng hiện "(Claude Code đổi định dạng)" + giờ; vẫn Tiếp tục / Bản sao được |
| Làm mới | Quay lại tab + mỗi 30 s khi tab Conversations mở (không khi popup mở); giữ dòng đang chọn; dòng biến mất (Claude Code xoá) → bỏ chọn |
| Harness | Từ `claude` của `GET /tree` + kích thước; xem bằng `file-view`; "Mở trong Source" |
| Source | Cây + file v3, không đổi hành vi |
| Tải | Mờ hình dáng thật lần đầu; không số / tên giả (luật 2) |

---

## 8. Bảo mật & riêng tư
| Mối lo | Cách chặn | Test |
|---|---|---|
| Đọc file bất kỳ qua API | Chỉ `sid` UUID có trong index + thuộc project; đường dẫn lấy từ index | characterization: sid project khác → 404; `../` → 400 |
| Lộ bí mật từ transcript | Không trả kết quả tool / thinking / lệnh Bash; DB chỉ excerpt prompt | unit parser |
| Lệnh terminal bị chèn | Chỉ UUID đã kiểm + cờ cố định; tiêu đề cửa sổ sanitize | unit launcher |
| Hai tiến trình ghi một transcript | `CONVERSATION_RUNNING` → hỏi; nền → chỉ fork | unit + UI |
| Truy cập không đăng nhập | Sau session passkey; server chỉ nghe `127.0.0.1`/`::1` | characterization 401 |

---

## 9. Lỗi & trạng thái đặc biệt
| Tình huống | Hành vi |
|---|---|
| Lần đầu, index chưa có | Trả ngay phần đã có + `indexing`; UI "Đang đọc…" |
| Claude Code xoá transcript / `claude purge` | Lần quét sau xoá dòng + ★/ẩn (quyết định 49) |
| `/cd` chuyển session | `relocate`: đọc lại ở chỗ mới; project sở hữu theo `home_cwd` |
| Thư mục session bắt đầu đã bị xoá (worktree…) | Mở ở gốc project; Claude Code tự tìm theo id |
| Định dạng đổi | `unreadable`: không tiêu đề / lượt; Tiếp tục / Bản sao vẫn được; probe cảnh báo trong `doctor` |
| Đang switch account | `SWITCH_IN_PROGRESS` |
| Bảng `conversations` bị xoá | Dựng lại lần quét sau; ★/ẩn còn (bảng riêng) |

---

## 10. Hiệu năng (đo ở bước 8)
| Việc | Ngân sách | Cách đo |
|---|---|---|
| Index lần đầu một file 54 MB | < 1,5 s, request khác trễ < 50 ms | file nhân bản từ fixture |
| Quét lại 300 file không đổi | < 100 ms | chỉ `stat` |
| `GET …/conversations` 300 dòng | < 200 ms | characterization |
| Trang lượt đầu của file 54 MB | < 1 s lần đầu, < 100 ms lần sau | LRU chuỗi |
| Bộ nhớ thêm | < 30 MB | `process.memoryUsage` |

---

## 11. Kiểm thử
| Tầng | Test | Ở đâu |
|---|---|---|
| Fixture | Transcript thật do Claude Code sinh (bước 0), version ghi rõ | `test/fixtures/claude-code/<version>/` |
| ACL | parser: mọi loại dòng fixture, loại biết-bỏ-qua, loại lạ, `format`, prompt hệ thống, `/loop`, `sdk-cli`; reader: ghi thêm, dòng dở, file cắt, UTF-8 ở ranh giới khối; chuỗi: rewind, compact | `test/unit/claude-code/` |
| Domain | `foldFacts` tăng dần = một lần (gồm usage vắt qua 2 lần đọc); tiêu đề; visibility; excerpt; policy (`unreadable` vẫn resume); `foldTurns` | `test/unit/domain/` |
| Persistence | Hợp đồng index + marks trên DB thật (thư mục tạm); migration v3 một lần; xoá bảng → dựng lại, ★ còn | `test/unit/persistence/` |
| Application | Indexer: mới / lớn lên / nhỏ đi / bị xoá (xoá ★) / chuyển chỗ / project lồng nhau / slug khớp nhầm; queries; launch mọi nhánh §5.9 | `test/unit/application/` |
| HTTP | Mọi route qua composition root thật, sandbox + transcript fixture; 401, 404, 409, 422 | `test/characterization/conversations.test.js` |
| UI | Mỗi trạng thái × 4 khổ (danh sách, tìm, ★, ●, `ẩn:`, trống, đang đọc, `unreadable`, no-reply, nhãn VS Code, khung lượt, xem cũ hơn, popup đang chạy, popup chạy nền, Source, Harness, Back/F5); bấm thật resume / fork / mới; luật `[data-wide]` | `test/ui/project-conversations.ui.js`, `project-tabs.ui.js` |
| Thật | Resume, fork, mới, đang chạy, chạy nền — chỉ tiến trình test tự mở, Haiku | `test/real-claude/conversations.real.js` |
| Hiệu năng | §10 | `test/perf/conversations.perf.js` (chạy tay) |

### 11.1 Ma trận hành vi ↔ test (luật 12, `docs/feature-workflow.md`)
Mỗi hành vi một dòng; "có" = test đang có trong repo và xanh. Phase 2 điền tên test khi viết, không dòng nào được thiếu khi báo xong.

| Hành vi | Test | Trạng thái |
|---|---|---|
| **Phase 1** | | |
| Claude Code thật trả lời K1–K14 (resume cùng file, `-p` = sdk-cli, fork `--session-id`, `/clear`, `/branch`, `/cd` + `relocated`, compact, nền) | `test/real-claude/transcript-contract.real.js` (opt-in) | có |
| Mọi dòng fixture 2.1.304 là loại đã biết; prompt / lệnh / prompt hệ thống / bị ngắt; tool chỉ có tên file | `test/unit/claude-code/transcript-line-parser.test.ts` | có |
| `entrypoint` → `SessionOrigin` chỉ trong ACL; từ vựng Claude Code không lọt ra ngoài ACL | `transcript-line-parser.test.ts`, `test/unit/project/claude-code-boundary.test.ts` | có |
| Đọc tăng dần: chỉ dòng đủ, nối tiếp đúng byte, UTF-8 ở ranh giới khối, nhường event loop | `test/unit/claude-code/transcript-incremental-reader.test.ts` | có |
| Liệt kê file: slug, thư mục con, anh em cùng tiền tố, slug > 200, bỏ `agent-*` / `.from-*` | `test/unit/claude-code/transcript-file-list.test.ts` | có |
| Gộp tăng dần = một lần (mọi điểm cắt); usage lặp / vắt qua 2 lần đọc; tiêu đề / ẩn như `/resume`; policy | `test/unit/domain/conversation-summary.test.ts` | có |
| Index + ★ / ẩn trên DB thật; migration v3, v4 (trên file v3); tìm kiếm literal | `test/unit/persistence/conversation-stores.test.ts` | có |
| Indexer: mới / lớn lên / viết lại / `/cd` chuyển chỗ / đổi bộ đọc / Claude xoá (xoá ★) / single-flight (cả "all" bắt đầu khi một project đang đọc) | `test/unit/application/conversations.test.ts` | có |
| Danh sách: project sâu nhất, ẩn `-p`, tìm không dấu, ★ / ● / `ẩn:`, lần mở gần nhất, `unreadable` vẫn resume; mark giữ trường không gửi | `test/unit/application/conversations.test.ts` | có |
| API qua composition root + fixture thật; 401 / 404 / 400 | `test/characterization/conversations.test.js` | có |
| Probe định dạng: im lặng với 2.1.304, cảnh báo loại lạ, chỉ đọc 512 KB cuối | `test/unit/claude-code/transcript-structure-probe.test.ts` | có |
| UI: danh sách (mọi loại dòng), tìm không khớp, đang tải, đang đọc (không hiện số dở), trống, sáng / tối, 4 khổ | `test/ui/project-conversations.ui.js` | có |
| UI: Harness, bấm thật (★, ẩn, `ẩn:`, + Mới), tab trong URL (Back / F5), luật `[data-wide]` đỏ trước | `test/ui/project-conversations.ui.js` | có |
| Source v3 trong khung v4 (`?tab=source`) | `test/ui/project-detail.ui.js` | có |
| Nhóm ngày, dòng thông tin, nhãn nguồn; tab trong URL; dòng Harness | `test/unit/web/conversation-row-view.test.ts`, `test/unit/web/harness-rows.test.ts` | có |
| **Phase 2** | | |
| Dòng của conversation hiện tại (#54): prompt trên đường từ lá (uuid ghi cuối), bỏ nhánh rewind, **giữ** nhánh tool song song, qua compact bằng `logicalParentUuid` (fixture thật), cây hỏng / vòng không treo, không liên kết cây → thứ tự file | `test/unit/claude-code/transcript-active-chain.test.ts` | có |
| Trang lượt trên file: 20 lượt cuối, `before`, đúng dòng của trang, không kết quả tool; file lớn lên → quét tiếp, nhỏ đi → quét lại, bị xoá → lỗi; fixture thật (tool theo tên, `/rename` không phải lượt, lượt bị compact) | `test/unit/claude-code/transcript-turn-reader.test.ts` | có |
| `foldTurns`: lượt theo prompt, reply nối theo `messageId`, tool gom theo tên, cắt > 20 000 ký tự (không cắt giữa cặp surrogate), dấu compact | `test/unit/domain/conversation-turns.test.ts` | có |
| `ConversationQueries.read`: trang mới nhất, `before`, 422 định dạng lạ, 404 project khác / transcript đã xoá | `test/unit/application/conversations.test.ts` | có |
| `GET …/conversations/:sid` (lượt thật, `before`, 400 `before` sai, 404 sid lạ / `-p` / `../`) | `test/characterization/conversations.test.js` | có |
| `LaunchProject` resume / fork (id bản sao tạo trước) / `homeCwd` (mất → gốc project) / `unreadable` vẫn mở; đang chạy → `CONVERSATION_RUNNING`, `ifRunning` open / fork; nền → chỉ fork; `no-reply` → `CONVERSATION_ACTION_NOT_ALLOWED`; project khác → 404; bị từ chối thì không mở gì | `test/unit/application/conversations.test.ts` | có |
| `openAs` (domain): mọi tổ hợp trạng thái × resume / fork × câu trả lời popup | `test/unit/domain/conversation-summary.test.ts` | có |
| Đọc lượt không hỏi `claude agents --json` | `test/unit/application/conversations.test.ts` | có |
| Lệnh: `--resume <id>`, `--resume <id> --fork-session --session-id <copy>`, cả 2 id phải là UUID | `test/unit/claude-code/project-launch-adapters.test.ts` | có |
| `POST …/launch` qua HTTP: resume / fork trên fixture thật, cwd thư mục con, `lastLaunch`; `continue` / thiếu mode / thiếu sid / `ifRunning` lạ → 400 | `test/characterization/conversations.test.js`, `test/characterization/projects.test.js` | có |
| Dòng không tiêu đề bị ẩn, `unreadable` vẫn hiện (Q7, đỏ trước) | `test/unit/domain/conversation-summary.test.ts`, `test/unit/application/conversations.test.ts` | có |
| Không còn tự chọn "mới nhất" (Q7): thẻ không có ↻; Ctrl K Enter mở trang project, Shift Enter mới; Accounts "Tiếp tục session" = `claude --resume`; `claude-switch` không còn `pick`, `.ps1` chạy `--resume` không id (`-Session` / `-New` giữ) | `test/unit/claude-code/claude-launch-flags.test.js`, `test/characterization/claude-switch-cli.test.js`, `test/ui/projects-actions.ui.js` | có |
| Resume / fork / mới bằng đúng lệnh của dashboard với Claude thật; `claude agents --json` báo đúng id đang chạy (bản sao = id dashboard tạo); bản gốc chỉ được ghi thêm | `test/real-claude/conversations.real.js` (opt-in) | có |
| UI: khung lượt (code, dòng tool), Xem cũ hơn (giữ vị trí cuộn; Claude Code ghi thêm lúc đang đọc trang cũ: trang cũ và chỗ đang đọc giữ nguyên), chưa có lượt, định dạng lạ (vẫn Tiếp tục), đang tải lượt, popup đang chạy + chạy nền, 4 khổ; bấm thật Tiếp tục / Bản sao / Huỷ / Vẫn mở / Mở bản sao | `test/ui/project-conversations.ui.js` | có |
| Dòng tool | `test/unit/web/turn-view.test.ts` | có |
| Markdown của câu trả lời (#55): inline (code, đậm, nghiêng, gạch, link an toàn, URL trần, escape, cú pháp hỏng = chữ, HTML = chữ), khối (tiêu đề, đoạn, kẻ, trích dẫn, code có ngôn ngữ / chưa đóng, bảng có căn lề / thiếu ô / `\|`, danh sách lồng nhau / số / checklist), cache | `test/unit/web/markdown.test.ts` | có |
| UI: câu trả lời Markdown (tiêu đề, bảng, danh sách lồng, khối code + nhãn, `<div>` là chữ; code / bảng rộng cuộn trong khung với thanh cuộn mảnh `.thin-scroll`, không dùng thanh mặc định), 4 khổ × sáng / tối | `test/ui/project-conversations.ui.js` | có |
| Số conversation trên thẻ project | — | **chờ chủ dự án** (chưa có trên mockup đã duyệt) |
| Ngân sách hiệu năng §10 | `test/perf/conversations.perf.js` (chạy tay) | có (số đo ở bước 8) |

---

## 12. Triển khai: 2 phase
Cỡ: **S** ≤ 0,5 ngày công agent · **M** ~1 · **L** ~2.

| Phase | Gồm | Cuối phase chủ dự án có | ~Ngày công |
|---|---|---|---|
| **Phase 1 — Xem** (chỉ đọc) | Bước 0–5 | Trang project v4 chạy thật: tab Conversations (danh sách, tìm, ★, ẩn), Source, Harness; API danh sách; bảng K | ~13 |
| **Phase 2 — Đọc và mở** | Bước 6–8 | Đọc lượt, Tiếp tục / Bản sao / đang chạy, hiệu năng, docs đầy đủ | ~6 |

Cách làm trong một phase: **không dừng giữa chừng**. Mỗi bước xanh → `npm run check` → một commit (không push), làm tiếp.
Chỉ dừng hỏi giữa phase khi một kết quả (vd bảng K) **trái một quyết định đã chốt** (luật 10). Hết phase → báo cáo tiếng Việt
(đã làm, bằng chứng, ảnh 4 khổ, số đo, câu hỏi) → **chủ dự án review**, feedback sửa xong mới sang phase sau.

## Phase 1 — Xem (bước 0–5)

### Bước 0 — Thử nghiệm với Claude Code thật · ~1,5 ngày
| ID | Việc | File | Cỡ | Xong khi |
|---|---|---|---|---|
| 0.1 | Script sinh fixture trên sandbox `CAD_HOME` (Haiku): prompt thường, khối text dài, `/rename`, `/usage` (không trả lời), Bash + Edit + Read, thư mục con, rewind, `/compact`, `/clear`, `/branch`, `--resume`, `--fork-session` (+ `--session-id`), `/cd`, `claude -p`, `/loop` nếu dùng được, `--bg` | `test/real-claude/make-transcript-fixtures.real.js`, `test/fixtures/claude-code/2.1.304/` | M | fixture + `README.md` (lệnh, version) |
| 0.2 | Trả lời K1–K14; lập `transcript-line-types.json` từ fixture + bảng 2.2 | `plans/05` §2.3, `conversations/transcript-line-types.json` | S | bảng K điền đủ; plan sửa theo kết quả |
Kết quả K đổi thiết kế kỹ thuật (K4, K6, K10, K13, K14) → sửa plan rồi làm tiếp; trái quyết định đã chốt → dừng hỏi.

### Bước 1 — Khung trang v4 (không cần backend) · ~2 ngày
| ID | Việc | Cỡ | Xong khi |
|---|---|---|---|
| 1.1 | Sidebar (tên ★ + "+ Mới" + tab), tab theo URL; thẻ danh sách mở `?tab=`. Chưa có dữ liệu thật thì chưa vẽ (checklist §7.6): bước 1 chỉ có tab Source + Harness (mặc định Source); tab Conversations xuất hiện và thành mặc định ở bước 5 | M | Back / F5 đúng tab; topbar test xanh |
| 1.2 | Khung `[data-wide]` 1200px + luật `layout-audit` (đỏ trước) | S | luật đỏ trên bản lỗi, xanh trên bản đúng |
| 1.3 | Tab Source vào khung mới (không đổi hành vi) | S | `project-detail.ui.js` cũ xanh |
| 1.4 | Tab Harness | S | 4 khổ, ảnh đã xem |

### Bước 2 — Tầng A: file + lưu trữ · ~2 ngày
| ID | Việc | Cỡ | Xong khi |
|---|---|---|---|
| 2.1 | `transcript-file-list.ts` (tên UUID, project + thư mục con, slug > 200, slug khớp nhầm) | S | test |
| 2.2 | Migration v3 + `SqliteConversationIndex` (upsert / relocate / remove) + `SqliteConversationMarks` + `LaunchLog.lastBySession`; sửa chú thích `migrations.ts` | M | test hợp đồng; migration một lần |
| 2.3 | `RunningSessions` cache 5 s (gồm `kind`) | S | test |

### Bước 3 — Tầng B: đọc nội dung · ~3 ngày
| ID | Việc | Cỡ | Xong khi |
|---|---|---|---|
| 3.1 | `TranscriptFact` + parser (danh sách loại dòng, prompt hệ thống, tiền lọc `toolUseResult`) | M | mọi dòng fixture → fact đúng |
| 3.2 | Domain: summary, `foldFacts` (usage thay khi vắt), title, visibility, excerpt, policy | M | test thuộc tính tăng dần = một lần |
| 3.3 | Đọc tăng dần | M | ghi thêm / dòng dở / UTF-8 ranh giới / file cắt |
| 3.4 | Probe cấu trúc + cảnh báo `doctor` + câu tiếng Việt | S | test với fixture có loại lạ |

### Bước 4 — Index + API danh sách · ~2,5 ngày
| ID | Việc | Cỡ | Xong khi |
|---|---|---|---|
| 4.1 | `ConversationIndexer` (single-flight, tiến độ, xoá theo, chuyển chỗ, nền lúc khởi động) | M | test mọi nhánh §5.4 |
| 4.2 | `ConversationQueries.list` + `MarkConversation` + `ConversationView`; `ProjectQueries.conversationCount` | M | lọc ★ / ● / `ẩn:`, tìm không dấu, lồng nhau, chỉ `listed` |
| 4.3 | Routes list + mark, wiring `conversation-services.ts`, lỗi mới, characterization | S | qua composition root thật |

### Bước 5 — UI danh sách · ~2 ngày
| ID | Việc | Cỡ | Xong khi |
|---|---|---|---|
| 5.1 | Store + data + `conversation-row-view.ts` (nhóm ngày, unit test) + danh sách + tìm / ★ / ● / `ẩn:` + làm mới 30 s; bật tab Conversations làm mặc định. Khung phải: tiêu đề + meta + ★ (lượt và nút mở ở Phase 2) | M | mỗi trạng thái × 4 khổ, ảnh đã xem |

**Phase 1 xong 20/10/2026** (commit cuối phase ghi trong roadmap). Khác dự kiến, để review:
- Harness: thư mục `.claude/*` mở **ngay tại chỗ** trong danh sách (giống cây Source, cây cũng mở theo) thay vì danh sách file ở
  khung phải như mockup; file hiện ở cùng `file-view` với Source (một nguồn, ít code). Không có nút "Mở trong Source".
- Khung phải của Conversations ở Phase 1: tiêu đề, dòng thông tin, ★ / Ẩn, lần mở gần nhất từ dashboard; phần lượt +
  Tiếp tục / Bản sao là Phase 2. Nút "▶ Tiếp tục" của v3 bỏ khỏi trang project (vào Conversations ở Phase 2); thẻ trang
  Projects vẫn có ↻ Tiếp tục (Phase 2 gỡ, Q7).
- Số conversation trên **thẻ** trang Projects (4.2) dời sang Phase 2 (cần `ProjectQueries` đọc index); số trên **tab** đã có,
  chỉ hiện khi đã đọc xong (không hiện số dở dang).
- Mỗi trang một store: phần Conversations nằm trong `DetailStore` của trang (luật frontend), không tạo store riêng.

**Review cuối Phase 1:** bảng K + fixture; ảnh 4 khổ × sáng / tối của 3 tab; API danh sách chạy trên một **bản copy** transcript thật
(sandbox, chỉ đọc) để chủ dự án so tiêu đề / số lượng với `/resume` của Claude Code; `npm run check`.

## Phase 2 — Đọc và mở (bước 6–8)

### Bước 6 — Đọc lượt · ~2,5 ngày
| ID | Việc | Cỡ | Xong khi |
|---|---|---|---|
| 6.0 | Đếm (chỉ cấu trúc, không đọc nội dung, không ghi) trên các transcript có rewind của máy chủ dự án: lá = uuid ghi cuối có trùng `last-prompt.leafUuid` không; lệch → báo chủ dự án trước khi code 6.1 | S | số đếm trong báo cáo |
| 6.1 | `transcript-active-chain.ts` (rewind, compact theo K4) + `transcript-turn-reader.ts` (LRU, trang) + `foldTurns` | L | fixture rewind chỉ hiện nhánh đang dùng; trang từ cuối; xem cũ hơn |
| 6.2 | `ConversationQueries.read` + route + khung lượt UI | M | 404 / 422; 4 khổ |

### Bước 7 — Mở terminal · ~2,5 ngày
| ID | Việc | Cỡ | Xong khi |
|---|---|---|---|
| 7.1 | `LaunchProject` resume / fork / `ifRunning` / `cwd` đầu tiên / chạy nền; adapter `--fork-session` (+ `--session-id` nếu K6) | M | unit mọi nhánh §5.9 |
| 7.2 | Gỡ "Tiếp tục mới nhất" (Q7): port `ConversationPicker`, `pickLatestConversation`, mode `continue`; thẻ bỏ ↻; Ctrl K Enter → trang project; Accounts + CLI → `claude --resume` không id; ẩn dòng không tiêu đề; README + Ctrl K hint | M | test đỏ trước cho luật ẩn; các dòng Q7 của ma trận xanh; UI thẻ 4 khổ |
| 7.3 | Nút Tiếp tục / Bản sao / ★, popup đang chạy (2 biến thể) | M | bấm thật → lệnh trên launcher giả, 4 khổ |
| 7.4 | Kiểm chứng thật trên sandbox: resume, fork, mới, đang chạy, chạy nền | S | bằng chứng lệnh + transcript |

### Bước 8 — Hoàn thiện · ~1 ngày
| ID | Việc | Cỡ | Xong khi |
|---|---|---|---|
| 8.1 | Đo hiệu năng §10, sửa nếu vượt | S | số đo trong báo cáo |
| 8.2 | Checklist §7 trên code (ảnh sáng / tối), docs §14, báo cáo | S | |

**Review cuối Phase 2:** bằng chứng chạy thật (resume / fork / mới / đang chạy / chạy nền), số đo hiệu năng, ảnh, checklist §7, docs.

**Phase 2 xong 23/10/2026** (chờ chủ dự án review). Khác dự kiến:
- 6.0: 279 transcript, 23 có rewind; `leafUuid` nằm trên đường từ lá cuối ở 278/279 (23/23 rewind). Nhưng **179 dòng chữ / tool của nhánh tool song song nằm ngoài đường đi** → chỉ đi theo `parentUuid` sẽ mất chúng. Luật cuối (quyết định 54): lượt = prompt trên đường; dòng thuộc lượt của prompt tổ tiên gần nhất. Không có liên kết cây → thứ tự file.
- Port: `TranscriptStore.readPage(file, before, size)` trả **dữ kiện** của trang, `foldTurns` (domain) chạy trong `ConversationQueries.read` (không để adapter gọi domain fold). API trả `{ turns, total, hasMore }` (review code 23/10/2026: bỏ view của conversation mà web không dùng, vì dựng nó phải hỏi `claude agents --json`, tới ~1 s mỗi lần đọc lượt).
- `ClaudeSessionSpec` có biến thể `fork { sessionId, copyId }` (thay cờ `fork: boolean`); `LaunchProject` nối dây ở `conversation-services.ts` để dùng chung **một** cache session đang chạy + index với danh sách.
- Resume `no-reply` → `CONVERSATION_ACTION_NOT_ALLOWED` (policy, một cách cho mọi thao tác) thay vì `CONVERSATION_NOT_FOUND` của §5.9 bản đầu.
- Popup: UI luôn gọi server; 409 `CONVERSATION_RUNNING` / `CONVERSATION_RUNNING_BACKGROUND` mở popup (không tự suy từ `state` ở client). Trả lời popup chạy nền = `mode: 'fork'`.
- Q7 còn gỡ cả lệnh con `claude-switch pick` (CLI) mà `.ps1` dùng.
- Trên điện thoại khung phải đặt tiêu đề một hàng, nút một hàng (luật layout bắt tiêu đề bị ép còn 76px).
- `test/ui/support/transcript-writer.js` giờ ghi `parentUuid` như Claude Code thật; `openPage` bỏ qua dòng console "Failed to load resource" chỉ của URL kịch bản khai báo trong `allowHttpErrors`.
- 8.1 (máy chủ dự án, Node 24.13): index lần đầu 54 MB + 299 file 712 ms (request khác chờ tối đa 6 ms); quét lại 17 ms; danh sách 300 dòng 4 ms; trang lượt đầu file 54 MB 97 ms (chờ tối đa 5 ms), lần sau 3–5 ms; bộ nhớ RSS +24–34 MB giữa các lần chạy (dao động quanh ngân sách 30 MB), heap còn giữ sau GC ≈ 0.
- Số conversation trên thẻ project: **chưa làm**, không có trên mockup đã duyệt → hỏi chủ dự án.
- Review code trước khi đóng feature (23/10/2026, không đổi hành vi): một luật `openAs` cho resume / fork (domain); `LaunchProject#what`;
  `ConversationQueries#row` (đọc lượt không dựng view, không hỏi `claude agents`); lượt lỗi chỉ đọc lại khi conversation đổi;
  `MarkdownCache` là instance của pane (không cache toàn cục); mỗi loại khối Markdown một hàm đọc; parser transcript tách
  `transcript-message-content.ts` (199 → 171 dòng); `ActiveChain` tách thành các method có tên.
- Review sâu vòng 2 (24/10/2026), 2 lỗi, test đỏ trước rồi sửa:
  (1) "đọc tất cả" (khởi động) bắt đầu khi một project đang đọc → hai lần đọc cùng file, lần xong trước xoá tiến độ của
  lần kia nên số trên tab có thể hiện khi chưa đọc xong; giờ "tất cả" chạy sau các lần đang chạy.
  (2) Đang xem trang cũ ("Xem cũ hơn") mà Claude Code ghi thêm → lần làm mới bỏ mất trang cũ và nhảy xuống cuối; giờ
  giữ trang cũ, chỉ cuộn xuống lượt mới khi chủ máy đang ở cuối.

Tổng ~19 ngày công agent. Thứ tự trong Phase 1: 0 → (1 song song 2–3) → 4 → 5; Phase 2: 6 → 7 → 8.

---

## 13. Triển khai lên máy chủ dự án
- Migration v3 chạy tự động lần khởi động đầu (chỉ thêm bảng).
- Lần đầu: indexer chạy nền đọc hết transcript hiện có (266 file lúc viết; ước vài giây → ~1 phút, không chặn trang).
- Không cờ tính năng: route mới không ảnh hưởng route cũ; `launch` `{mode:'new'}` chạy y nguyên; `{mode:'continue'}` bị gỡ (Q7), lịch sử `continue` cũ vẫn đọc được.
- Lùi lại: `conversations` là cache, gỡ code thì bảng nằm yên vô hại.

## 14. Docs phải cập nhật (cùng commit với code của bước tương ứng)
| Doc | Nội dung |
|---|---|
| `docs/decisions.md` | #47–#51 (đã ghi 20/10/2026); thêm khi bảng K làm đổi thiết kế |
| `docs/system-architecture.md` | bounded context conversations, ACL transcript 2 tầng, luồng index |
| `README.md` | tab Conversations / Harness; "Độ chính xác dữ liệu" + "Dữ liệu trên máy" thêm 2 bảng |
| `docs/codebase-summary.md` | module mới |
| `docs/design-guidelines.md` §5 | ngoại lệ `[data-wide]` |
| `docs/project-roadmap.md` | tiến độ từng bước |
| `migrations.ts` | chú thích: chỉ excerpt prompt ≤ 300 ký tự |

## 15. Rủi ro
| Rủi ro | Khả năng | Giảm thiểu | Bước |
|---|---|---|---|
| Định dạng transcript đổi (Claude Code nói rõ: nội bộ, đổi theo version) | **Cao** | 2 tầng; `unreadable` vẫn mở được; danh sách loại dòng là dữ liệu; probe; fixture theo version | 0, 3 |
| Ngữ nghĩa lệch Claude Code (ẩn, tiêu đề, continue) | Trung bình | Quyết định 48, test theo fixture `-p` / `/loop` | 3, 4 |
| Hiện nhánh đã rewind | Trung bình (20/266 file) | Chuỗi `parentUuid` | 6 |
| Mở nhầm conversation khi bấm Tiếp tục | ~~Trung bình~~ | Không còn tự chọn "mới nhất": chủ máy chọn sid (Q7) | 7 |
| Resume session nền thất bại (mã 1) | Thấp | `running-background` chỉ cho fork | 7 |
| File lớn làm chậm server | Thấp | Stream, nhường event loop, tăng dần, LRU; đo | 3, 6, 8 |
| Không biết trước id bản sao (K6) | Trung bình | Bản sao hiện ở lần quét sau | 0, 7 |
| `app-services.ts` vượt 200 dòng | Cao nếu thêm vào đó | `conversation-services.ts` | 4 |
