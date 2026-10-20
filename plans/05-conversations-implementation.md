# Plan 05 — Conversations: kế hoạch triển khai chi tiết

> Viết 20/10/2026 · Claude Code đã kiểm chứng gần nhất 2.1.302 · Node 24 · SQLite qua `node:sqlite`.
> Thay phần Phase 2 của `plans/04-backend-architecture-and-tasks.md`. Dữ kiện transcript: `plans/03-project-management.md` §5.1
> (đo trên 63 transcript thật, chỉ đọc cấu trúc). Giao diện đã duyệt: `mockups/project-detail-v4.html`.
> Quyết định áp dụng: `docs/decisions.md` #35, #38, #39, #46 + 6 đề xuất chủ dự án chấp nhận 20/10/2026 (§0.3).

---

## 0. Phạm vi

### 0.1 Mục tiêu
Trong trang của một project, chủ máy thấy **mọi conversation Claude Code đã có ở thư mục đó** (kể cả thư mục con), tìm được
(gõ không dấu), đánh dấu ★, ẩn, đọc lại các lượt gần nhất, rồi **Tiếp tục**, mở **Bản sao** (fork) hoặc mở **conversation mới**
bằng một cú bấm, trong terminal đã chọn, bằng account đang dùng cho cả máy.

### 0.2 Ngoài phạm vi
| Không làm | Vì sao |
|---|---|
| Sửa / xoá / copy transcript | Claude Code là chủ transcript (quyết định 38) |
| Gửi prompt từ web, chat trong dashboard | Dashboard mở Claude Code, không thay nó |
| Hiện kết quả tool, thinking, nội dung file Claude đọc | Có thể chứa bí mật (output lệnh, env); quá dài |
| Markdown đầy đủ | Chữ thuần + khối code + `inline code` (quyết định 39) |
| Đồng bộ nhiều máy, conversation trên claude.ai | Không có nguồn trên máy này |
| Hooks / MCP / sửa file ở tab Harness | Quyết định 34; Harness chỉ đọc dữ liệu đã có |
| Nhãn (label) cho conversation | Cột có sẵn trong DB, UI chưa dùng (không vẽ khi chưa có chỗ dùng) |

### 0.3 Đã chốt (20/10/2026)
| # | Quyết định | Ảnh hưởng |
|---|---|---|
| Q1 | Lưu **prompt đầu + prompt cuối, cắt ≤ 300 ký tự** trong DB để tìm kiếm | Quyết định mới **#47** (trước đây: "không lưu nội dung conversation"); sửa chú thích `migrations.ts` + plan 03 §3.3 |
| Q2 | Khung làm việc trang project rộng tối đa **1200px**, topbar giữ nguyên | Đổi luật `layout-audit` "mọi khối trong cột" cho riêng khung `[data-wide]` (chứng minh đỏ trước) |
| Q3 | Tab mặc định khi mở project: **Conversations** | Thẻ ở trang danh sách mở `?tab=conversations` |
| Q4 | Harness **chỉ đọc**, dữ liệu đã có | Không thêm route |
| Q5 | Xem conversation đã ẩn: gõ **`ẩn:`** trong ô tìm | Không thêm nút; `hidden=1` ở API |
| Q6 | Bắt đầu ngay, E1 tốn vài cent Haiku | |

### 0.4 Định nghĩa xong (cả tính năng)
1. `npm run check` xanh (typecheck, lint, format, depcruise, unit, characterization, UI 4 khổ).
2. Fixture transcript thật của Claude Code (version ghi rõ) có test cho mọi loại dòng parser dùng.
3. Đo hiệu năng đạt ngân sách §10 trên máy chủ dự án, số liệu đo ghi trong báo cáo.
4. Kiểm chứng thật trên sandbox: resume, fork, mới, "đang chạy nơi khác" (bằng chứng: lệnh đã chạy + transcript sinh ra).
5. Checklist UI/UX §7 trên code, ảnh 4 khổ × sáng/tối đã xem; topbar test xanh.
6. Docs cập nhật (§14). Báo cáo tiếng Việt.

---

## 1. Hiện trạng code (có sẵn, dùng lại)
| Có sẵn | File | Dùng cho |
|---|---|---|
| DB + migration theo `user_version` (v1, v2) | `src/infrastructure/persistence/sqlite/sqlite-database.ts`, `migrations.ts` | thêm v3 |
| `LaunchProject` (new / continue), `ClaudeSessionSpec` có `resume` + `fork` | `src/application/projects/launch-project.ts`, `ports/terminal-launcher.ts` | thêm resume / fork theo `sessionId` |
| `LaunchLog` (`mode: new/continue/resume/fork`) | `ports/launch-log.ts`, `sqlite-launch-log.ts` | thêm `lastBySession` |
| Port `ConversationPicker` (Phase 1 đọc thẳng file) | `ports/conversation-picker.ts`, `claude-project-dirs.ts#pickLatestConversation` | chuyển sang index |
| Slug thư mục, tìm thư mục slug (cả slug > 200 ký tự) | `claude-project-dirs.ts#projectSlug/projectDirsFor` | liệt kê transcript |
| Parse dòng usage (dedupe theo `message.id:requestId`, bỏ `<synthetic>`) | `transcript-usage-reader.ts#parseUsageLine` | token của conversation |
| Project sâu nhất sở hữu một thư mục | `domain/project/project-ownership.ts#owningProjectKey` | conversation thuộc project nào |
| Tiến trình Claude Code đang chạy (`sessionId`, `cwd`) | `ports/claude-session-manager.ts` | "Đang chạy" |
| Bỏ dấu / chữ thường | `domain/shared/text.ts` | `search_text` |
| `ClaudeSetup` (CLAUDE.md, AGENTS.md, đếm `.claude/*`) trong `GET /tree` | `application/projects/browse-project.ts` | tab Harness |
| Trang project v3 (cây + file), topbar test | `web/project-detail/`, `test/ui/topbar-layout.ui.js` | tab Source |

Giới hạn cần nhớ: `src/composition/app-services.ts` **196 dòng** → wiring conversation đặt ở file mới
`src/composition/conversation-services.ts`. Mọi file < 200 dòng (test đếm).

---

## 2. Transcript: điều đã biết, điều phải kiểm ở E1

### 2.1 Đã đo (plan 03 §5.1, Claude Code 2.1.295–2.1.302)
- Vị trí: `<config>/projects/<slug>/<sessionId>.jsonl`, `<config>` = `~/.claude` (một account cho cả máy). Bỏ qua `agent-*.jsonl`
  (log subagent kiểu cũ) và thư mục `<sessionId>/` (tool-results, subagents).
- File chỉ **ghi nối thêm**, mỗi dòng một JSON; dòng cuối có thể chưa xong khi đang chạy.
- Kích thước: trung vị 4,8 MB, lớn nhất 54 MB. Prompt đầu có khi nằm sâu 24 MB.
- Mỗi dòng có `cwd`, `gitBranch`, `version`, `timestamp`, `sessionId`, `uuid`.
- Tiêu đề: `custom-title.customTitle` (`/rename`, `--name`), `ai-title.aiTitle` (ghi lại nhiều lần, bản mới nhất ở cuối),
  `last-prompt.lastPrompt`.
- Không có dòng `assistant` = "chưa có trả lời" (phiên chỉ chạy `/usage`, `/status`…): không bao giờ chọn để Tiếp tục.

### 2.2 Phải kiểm bằng fixture thật ở E1 (luật 5: chỉ dựa vào điều Claude Code in ra)
| # | Câu hỏi | Nếu khác dự kiến |
|---|---|---|
| K1 | Prompt người dùng: `type:"user"`, `message.content` là chuỗi, hoặc mảng có khối `text` (dán ảnh); mảng chỉ có `tool_result` = không phải prompt | parser theo đúng hình dạng thấy được |
| K2 | Dòng lệnh slash (`<command-name>/usage</command-name>`), `isMeta:true`, "[Request interrupted by user]" | xếp vào `command` / bỏ qua, không tính là prompt |
| K3 | `isSidechain:true` trong file chính (subagent) | bỏ khỏi lượt, vẫn cộng token |
| K4 | Compact: `system` + `subtype:"compact_boundary"`, dòng `user` có `isCompactSummary` | lượt "— đã tóm tắt hội thoại —"; prompt tóm tắt không phải prompt người dùng |
| K5 | `summary` (kiểu cũ) | tiêu đề ưu tiên sau `ai-title` |
| K6 | `claude --resume <id> --fork-session --session-id <uuid>`: có chấp nhận, file mới mang đúng `<uuid>` không | có → biết trước id bản sao; không → bản sao xuất hiện ở lần quét sau (§5.7) |
| K7 | Bản sao (fork): file mới chép lại lịch sử, có trường trỏ về conversation gốc không | có → hiện "bản sao của …" (để sau); không → không suy đoán |
| K8 | `--resume` ở thư mục khác `cwd` gốc thì Claude Code xử lý ra sao | luôn mở ở `cwd` của conversation (đã chốt, quyết định 38) |

Fixture sinh ra lưu ở `test/fixtures/claude-code/<version>/` kèm `README.md` ghi lệnh đã chạy và version. Không chứa dữ liệu của chủ máy.

---

## 3. Kiến trúc

### 3.1 Bản đồ module (mỗi file một trách nhiệm, < 200 dòng)
```
domain/conversation/
  conversation-summary.ts        ConversationSummary (bất biến) + emptySummary()
  fold-facts.ts                  foldFacts(summary, facts) → summary      (thuần, tăng dần = một lần)
  conversation-title.ts          title(summary): custom > ai > legacy summary > last prompt > first prompt > null
  conversation-policy.ts         state(summary, running) → 'ready'|'no-reply'|'gone'|'running'|'unreadable' ; allowedActions
  turn.ts                        Turn, ToolUse, foldTurns(facts) → Turn[]
  excerpt.ts                     excerpt(text, 300): gọn khoảng trắng, bỏ ký tự điều khiển, cắt theo ký tự (không cắt giữa cặp surrogate)

application/ports/
  transcript-facts.ts            TranscriptFact (kiểu dữ liệu thuần, do ACL sinh)
  transcript-store.ts            list(projectFolder) · readFacts(file, fromByte) · readTurns(file, page)
  conversation-index.ts          upsert · get · byOwner · known · markGone · count
  conversation-marks.ts          get(sids) · set(sid, patch)
  running-sessions.ts            bySessionId(): Promise<Map<sid, ClaudeSession>>
  ~ launch-log.ts                + lastBySession(sids)
  ~ conversation-picker.ts       (giữ interface; adapter mới đọc index)

application/conversations/
  conversation-indexer.ts        refresh(projectId?) — một lượt chạy / lúc, tiến độ, nền
  conversation-queries.ts        list(projectId, filter) · read(projectId, sid, before?)
  mark-conversation.ts           execute(projectId, sid, {starred?, hidden?})
  conversation-view.ts           ConversationView, TurnPageView (kiểu trả về API)
~ application/projects/launch-project.ts     + resume / fork / ifRunning
~ application/projects/project-queries.ts    + conversationCount (số trên tab)

infrastructure/claude-code/conversations/     (ACL: mọi hiểu biết về định dạng transcript nằm ở đây)
  transcript-line-parser.ts      dòng JSON → TranscriptFact[] (0..n), loại lạ → 'unknown'
  transcript-incremental-reader.ts   đọc từ byte, dừng ở '\n' cuối, stream, nhường event loop
  transcript-file-list.ts        file .jsonl của project + thư mục con (slug), loại agent-*
  transcript-turn-reader.ts      mốc byte của từng prompt (LRU 8 file) + đọc một trang lượt
  fs-transcript-store.ts         ghép 3 file trên thành port TranscriptStore
infrastructure/persistence/sqlite/
  ~ migrations.ts                + v3
  sqlite-conversation-index.ts
  sqlite-conversation-marks.ts
  ~ sqlite-launch-log.ts         + lastBySession
infrastructure/claude-code/
  cached-running-sessions.ts     RunningSessions: cache 5 s trên ClaudeSessionManager.list
  index-conversation-picker.ts   ConversationPicker đọc index (thay pickLatestConversation)
  ~ compatibility-probe.ts       + cảnh báo transcript-format-unknown

interfaces/http/controllers/conversation-routes.ts
composition/conversation-services.ts           wiring Phase 2 (app-services.ts gọi một hàm)

web/project-detail/            (trang v4)
  ~ main.ts, page-tabs.ts (URL ?tab=, history), sidebar-head (component)
  conversations/  conversations-store.ts · conversations-data.ts · conversation-row-view.ts (thuần, có test)
                  components/ conversation-list.ts · conversation-view.ts · turn-view.ts · running-dialog.ts
  harness/        components/ harness-list.ts (+ dùng lại file-view)
  source/         (cây + file hiện có, chuyển vào khung mới)
```
Luật tầng giữ nguyên (`npm run depcruise`): domain thuần; application chỉ biết port; chỉ infrastructure đụng `fs`/`node:sqlite`/tiến trình;
`web/` import kiểu server bằng `import type`.

### 3.2 Luồng phụ thuộc (ai gọi ai)
```
HTTP conversation-routes ─▶ ConversationQueries ─▶ ConversationIndex (SQLite)
                         │                      ├▶ ConversationMarks (SQLite)
                         │                      ├▶ RunningSessions (cache 5 s)
                         │                      ├▶ LaunchLog.lastBySession
                         │                      └▶ TranscriptStore.readTurns (chỉ khi đọc lượt)
                         ├▶ MarkConversation ─▶ ConversationMarks
                         └▶ ConversationIndexer.refresh (nền) ─▶ TranscriptStore.list/readFacts ─▶ foldFacts ─▶ ConversationIndex
project-routes /launch ─▶ LaunchProject ─▶ ConversationIndex (sid thuộc project) · RunningSessions · TerminalLauncher · LaunchLog
```

---

## 4. Mô hình dữ liệu

### 4.1 Kiểu (TypeScript, rút gọn)
```ts
// ports/transcript-facts.ts — ACL sinh, domain chỉ nhận dữ liệu thuần
type TranscriptFact =
  | { kind: 'meta'; at: string; cwd: string | null; branch: string | null; version: string | null }
  | { kind: 'customTitle'; text: string } | { kind: 'aiTitle'; text: string } | { kind: 'legacySummary'; text: string }
  | { kind: 'lastPrompt'; text: string }
  | { kind: 'prompt'; at: string; text: string }                       // người dùng gõ (K1–K2)
  | { kind: 'command'; at: string; name: string }                      // /usage, /model… (không phải prompt)
  | { kind: 'reply'; at: string; messageId: string; text: string }     // chữ của Claude (một khối)
  | { kind: 'tool'; at: string; messageId: string; name: string; brief: string | null }
  | { kind: 'usage'; key: string; model: string; input: number; output: number; cacheWrite: number; cacheRead: number }
  | { kind: 'compact'; at: string };

// domain/conversation/conversation-summary.ts
interface ConversationSummary {
  sessionId; filePath; cwd: string | null; cwdKey: string | null; ccVersion: string | null; branch: string | null;
  customTitle; aiTitle; legacySummary; firstPrompt; lastPrompt: string | null;   // excerpt ≤ 300
  startedAt; lastActivityAt: string | null; userTurns; assistantTurns: number;  // assistantTurns = số message.id khác nhau
  tokens: { input; output; cacheWrite; cacheRead }; models: string[];
  usageKeys: never;  // KHÔNG lưu: dedupe token trong một lần đọc + theo messageId cuối (§5.3)
  format: 'known' | 'unknown'; gone: string | null;
}
// file bookkeeping (không thuộc domain): { fileSize, fileMtime, indexedBytes, lastMessageId }

// domain/conversation/turn.ts
interface Turn { index: number; at: string; prompt: string; reply: string[]; tools: { name: string; count: number; briefs: string[] }[];
  compacted: boolean }
```

### 4.2 Schema v3 (thêm vào `migrations.ts`, không sửa v1–v2)
```sql
CREATE TABLE conversations (
  session_id        TEXT PRIMARY KEY,
  file_path         TEXT NOT NULL,
  cwd               TEXT,
  cwd_key           TEXT,                       -- pathKey(cwd): so khớp project (tiền tố, project sâu nhất)
  file_size         INTEGER NOT NULL,
  file_mtime        REAL NOT NULL,
  indexed_bytes     INTEGER NOT NULL,           -- đã đọc tới byte này (luôn ngay sau một '\n')
  last_message_id   TEXT,                       -- message.id assistant cuối: tránh đếm trùng lượt khi đọc tăng dần
  format            TEXT NOT NULL,              -- 'known' | 'unknown'
  cc_version        TEXT,
  git_branch        TEXT,
  custom_title      TEXT, ai_title TEXT, legacy_summary TEXT,
  first_prompt      TEXT, last_prompt TEXT,     -- excerpt ≤ 300 ký tự (quyết định 47)
  search_text       TEXT NOT NULL DEFAULT '',   -- tiêu đề + 2 prompt, chữ thường, bỏ dấu
  started_at        TEXT, last_activity_at TEXT,
  user_turns        INTEGER NOT NULL DEFAULT 0,
  assistant_turns   INTEGER NOT NULL DEFAULT 0,
  input_tokens      INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0,
  cache_write_tokens INTEGER NOT NULL DEFAULT 0, cache_read_tokens INTEGER NOT NULL DEFAULT 0,
  models            TEXT NOT NULL DEFAULT '[]',
  gone_at           TEXT                        -- transcript đã bị Claude Code xoá
);
CREATE INDEX conversations_by_cwd ON conversations(cwd_key, last_activity_at DESC);
CREATE TABLE conversation_marks (
  session_id TEXT PRIMARY KEY,                  -- không khoá ngoại: index xoá / dựng lại được, ★ còn nguyên
  starred    INTEGER NOT NULL DEFAULT 0,
  hidden     INTEGER NOT NULL DEFAULT 0,
  label      TEXT,                              -- chưa dùng ở UI
  updated_at TEXT NOT NULL
);
CREATE INDEX launches_by_session ON launches(session_id, launched_at);   -- nếu v2 chưa có
```
Truy vấn chính: `WHERE cwd_key = ? OR cwd_key LIKE ? || '/%'` rồi lọc project sâu nhất bằng `owningProjectKey` (ở application,
vì project lồng nhau), `ORDER BY last_activity_at DESC`. Tìm kiếm: `search_text LIKE '%' || ? || '%'` với chuỗi đã bỏ dấu
(500 dòng → < 5 ms, không cần FTS).

### 4.3 Không bao giờ lưu
Token, câu trả lời của Claude, kết quả tool, thinking, nội dung file. Prompt chỉ lưu đoạn đầu ≤ 300 ký tự (đầu và cuối).

---

## 5. Thuật toán

### 5.1 Parser dòng (ACL) — `transcript-line-parser.ts`
| Dòng | Điều kiện | Fact |
|---|---|---|
| bất kỳ có `cwd`/`gitBranch`/`version`/`timestamp` | | `meta` |
| `type:"custom-title"` | | `customTitle` |
| `type:"ai-title"` | | `aiTitle` (bản sau đè bản trước) |
| `type:"summary"` (K5) | | `legacySummary` |
| `type:"last-prompt"` | | `lastPrompt` |
| `type:"user"` | không `isMeta`, không `isSidechain`, không `isCompactSummary`, content chuỗi hoặc có khối `text`, không phải `<command-name>` | `prompt` |
| `type:"user"` | content là `<command-name>…` | `command` |
| `type:"user"` | `isCompactSummary` / `system compact_boundary` (K4) | `compact` |
| `type:"assistant"` | không `isSidechain`, `model ≠ <synthetic>`, khối `text` | `reply` |
| `type:"assistant"` | khối `tool_use` | `tool` (brief: Bash → 80 ký tự đầu của `command`; Read/Edit/Write → đường dẫn tương đối; khác → null) |
| `type:"assistant"` có `usage` | dùng lại `parseUsageLine` | `usage` (cả sidechain: token là thật) |
| JSON hỏng / loại lạ | | không fact; đếm `unknown` |
`format = 'unknown'` khi > 20% dòng không nhận ra **và** không có dòng `user`/`assistant` nào nhận ra (định dạng đổi thật), khác thì `known`.
Tiền lọc nhanh bằng chuỗi (`"type":"user"`…) trước `JSON.parse`, như `parseUsageLine` đang làm.

### 5.2 Đọc tăng dần — `transcript-incremental-reader.ts`
- `readFacts(file, fromByte)`: `fs.createReadStream(file, { start: fromByte })` theo khối 256 KB; tách dòng ở byte `0x0A`
  (UTF-8 không bao giờ có `0x0A` trong ký tự nhiều byte → an toàn); phần sau `\n` cuối là dòng dở → **không** đọc,
  `endByte` = ngay sau `\n` cuối.
- Sau mỗi ~2 MB: `await setImmediate()` để server vẫn trả lời request khác.
- `size < indexed_bytes` (file bị ghi lại / cắt) → đọc lại từ 0, summary làm lại từ đầu.
- Lỗi đọc (file đang bị khoá / vừa bị xoá) → bỏ qua file lần này, giữ dòng cũ, lần sau thử lại.

### 5.3 Gộp dữ kiện — `fold-facts.ts`
- Bất biến: `fold(fold(s, a), b) === fold(s, a ++ b)` (test thuộc tính trên fixture cắt ở mọi vị trí dòng).
- `userTurns += 1` mỗi `prompt`; `assistantTurns += 1` mỗi `messageId` mới (so với `last_message_id` lưu ở dòng index → đọc tăng
  dần không đếm trùng khi một message có nhiều dòng nằm vắt qua lần đọc).
- `firstPrompt` chỉ đặt một lần; `lastPrompt` = prompt mới nhất (hoặc `lastPrompt` fact nếu mới hơn).
- Token: cộng `usage` đã dedupe trong lần đọc theo `key`; key vắt qua 2 lần đọc là cùng `messageId` cuối → bỏ qua lần 2.
- `startedAt` = `at` đầu tiên; `lastActivityAt` = `at` mới nhất; `branch`, `cwd`, `version` = giá trị mới nhất.
- `searchText` = bỏ dấu(chữ thường(tiêu đề hiện tại + firstPrompt + lastPrompt)).

### 5.4 Indexer — `conversation-indexer.ts`
```
refresh(projectId?):                       -- single-flight: gọi chồng thì dùng chung một lần chạy
  projects = projectId ? [p] : all
  for p in projects:
    files = store.list(p.path)             -- slug của p + slug bắt đầu bằng "<slug p>-" (thư mục con), chỉ stat
    for f in files:
      row = known.get(f.sessionId)
      if row && row.size == f.size && row.mtime == f.mtime: continue
      from = row && f.size >= row.indexedBytes ? row.indexedBytes : 0
      { facts, endByte, unknownRatio } = store.readFacts(f.file, from)
      summary = fold(from == 0 ? empty(f) : row.summary, facts)
      index.upsert(summary, { size, mtime, indexedBytes: endByte, lastMessageId })
      progress.done++
    index.markGone(rows của p không còn file, now)   -- chỉ đặt gone_at, không xoá
```
- Slug thư mục con có thể khớp nhầm (`C:\a\b-c` vs thư mục con `C:\a\b\c` đều thành `C--a-b-c`) → sau khi đọc, **xác nhận bằng
  `cwd` trong transcript**: `owningProjectKey(cwdKey)` phải là project này, sai thì vẫn lưu dòng (thuộc project khác) nhưng không
  tính vào project này.
- Chạy nền lúc server khởi động (sau `warmUpTokenUsage`), khi mở tab Conversations, khi quay lại tab trình duyệt, mỗi 30 s lúc tab mở.
- Tiến độ `{ done, total }` cho UI ("Đang đọc conversation cũ hơn…").

### 5.5 Đọc lượt — `transcript-turn-reader.ts`
- Lần đầu mở file: quét một lần tìm **vị trí byte của mỗi `prompt`** (dùng lại parser, chỉ giữ offset) → LRU 8 file theo
  `(file, size, mtime)`; file lớn lên → quét tiếp từ offset cuối thay vì từ 0.
- Trang: `before` = chỉ số lượt; mặc định 20 lượt cuối. Đọc đoạn byte `[offset(i), offset(i+20))` → parse → `foldTurns`:
  prompt → các khối `reply` (nối theo `messageId`) → tool gom theo tên (`🔧 Bash × 6 · Edit × 2`, brief tối đa 5 mỗi tên) →
  `compact` thành lượt "— đã tóm tắt hội thoại —".
- Khối chữ > 20 000 ký tự cắt kèm "… (xem đầy đủ trong Claude Code)". Không bao giờ trả kết quả tool / thinking.

### 5.6 Đang chạy — `cached-running-sessions.ts`
`ClaudeSessionManager.list()` (đã có, ~0,3–1 s) → `Map<sessionId, ClaudeSession>`, cache 5 s, một lần chạy dùng chung.
Tiến trình không có `sessionId` (kind `process`) không gắn được vào conversation → không hiện "Đang chạy" cho dòng nào
(không suy đoán theo `cwd`); số trên tab vẫn dùng `ProjectQueries.running()` hiện có.

### 5.7 Mở terminal — `LaunchProject.execute(id, request)`
```
request = { mode: 'new' | 'continue' | 'resume' | 'fork', sessionId?, ifRunning?: 'fork' | 'open' }
kiểm chung (có sẵn): project tồn tại + ready · có account đang dùng · không đang switch
new      → spec {new, sessionId: uuid mới}                     cwd = project.path
continue → picker.latestWithReply(project) (index) ; có → như resume ; không → như new
resume   → s = index.get(sid) ; s thuộc project (owningProjectKey) ; không gone ; hasReply  else CONVERSATION_NOT_FOUND
           running.has(sid):
             ifRunning absent → CONVERSATION_RUNNING { session: {pid, status} }   (409, UI hỏi)
             ifRunning 'fork' → đổi thành fork
             ifRunning 'open' → resume thật (chủ máy đã chọn "Vẫn mở")
           cwd = s.cwd (thư mục con) ; không còn → WORK_DIR_NOT_FOUND
fork     → như resume nhưng spec {resume, sessionId: sid, fork: true, newSessionId: uuid mới nếu K6 = có}
launcher.open(...) ; launchLog.record({ mode, sessionId: (fork ? newSessionId ?? sid : sid), parentSessionId? })
trả { mode, sessionId, cwd, terminal, accountEmail, forkedFrom? }
```
Lệnh do adapter dựng (đã có kiểm UUID + `--dangerously-skip-permissions`); thêm `--fork-session` và (nếu K6) `--session-id`.

---

## 6. API
| Method · Route | Vào | Ra | Lỗi |
|---|---|---|---|
| `GET /api/projects` (~) | | `ProjectView` + `conversationCount` (có trả lời, chưa ẩn, chưa xoá) | |
| `GET /api/projects/:id/conversations` | `q` (chuỗi; `ẩn:` ở đầu = xem đã ẩn), `starred=1`, `running=1` | `{ items: ConversationView[], indexing: {done,total} \| null, format: 'known'\|'unknown' }` | `PROJECT_NOT_FOUND` 404 |
| `GET /api/projects/:id/conversations/:sid` | `before` (số lượt) | `{ summary: ConversationView, turns: Turn[], hasMore, total }` | `CONVERSATION_NOT_FOUND` 404 · `TRANSCRIPT_UNREADABLE` 422 |
| `POST /api/projects/:id/conversations/:sid/mark` | `{ starred?: boolean, hidden?: boolean }` | `ConversationView` | 404 · `ACTION_NOT_ALLOWED` 409 |
| `POST /api/projects/:id/launch` (~) | `{ mode, sessionId?, ifRunning? }` | `LaunchResult` (+ `forkedFrom`) | `CONVERSATION_RUNNING` 409 (`details.session`) · `CONVERSATION_NOT_FOUND` 404 · `SWITCH_IN_PROGRESS` · `NO_ACTIVE_ACCOUNT` · `WORK_DIR_NOT_FOUND` |
```ts
interface ConversationView {
  sessionId: string; title: string | null;          // null → UI "(không có prompt)"
  lastActivityAt: string | null; turns: number; branch: string | null;
  cwdRel: string | null;                            // thư mục con so với project ("" = gốc)
  running: boolean; starred: boolean; hidden: boolean;
  state: 'ready' | 'no-reply' | 'gone' | 'running' | 'unreadable';
  allowedActions: ('resume' | 'fork' | 'star' | 'hide')[];   // UI chỉ render theo đây (luật 6)
  lastLaunch: { at: string; accountEmail: string | null } | null;
}
```
- `sid` phải là UUID và **có trong index và thuộc project** — không bao giờ nhận đường dẫn file từ client.
- Kiểu khai báo ở `application/conversations/conversation-view.ts`, `web/shared/api-types.ts` re-export; `ApiClient` thêm
  `projectConversations`, `projectConversation`, `markConversation`; `launchProject` nhận object.
- Lỗi mới vào `domain/shared/error-codes.ts` + câu tiếng Việt `src/i18n/error-messages-vi.ts` (test bắt buộc đủ câu).

### 6.1 Chính sách (`conversation-policy.ts`)
| state | Khi | allowedActions |
|---|---|---|
| `ready` | có trả lời, file còn, định dạng biết | resume, fork, star, hide |
| `running` | đang có tiến trình mang `sessionId` này | resume (→ hỏi), fork, star, hide |
| `no-reply` | chưa có dòng assistant | star, hide |
| `gone` | transcript đã bị xoá | star, hide |
| `unreadable` | `format = unknown` | star, hide |

---

## 7. Giao diện (lô G) — theo `mockups/project-detail-v4.html`
| Phần | Chi tiết triển khai |
|---|---|
| Khung | Topbar giữ nguyên (test `topbar-layout`). `.pd-work[data-wide]` rộng `max(100%, min(1200px, 100vw − 96px))`, căn giữa, cao `100dvh − 96px`; ≤ 760px một cột |
| Luật layout | `layout-audit.js`: khối `[data-wide]` được phép rộng hơn cột, tối đa 1200px, cách mép ≥ 48px, tâm trùng tâm cột; viết luật → chạy trên bản lỗi (khung 1400px / lệch tâm) thấy **đỏ** → bản đúng xanh |
| Sidebar | Tên ★ + "+ Mới" (`launch {mode:'new'}`, mọi tab) · tab chữ gạch chân · nội dung tab |
| Tab theo URL | `?id=…&tab=conversations\|source\|harness`; `history.pushState`; `popstate` đổi tab; F5 giữ tab; tab chưa mở thì chưa tải dữ liệu, mở rồi giữ trạng thái |
| Conversations · danh sách | Nhóm Hôm nay / Hôm qua / Tuần này / Cũ hơn (thuần, `conversation-row-view.ts`, có unit test) · tìm debounce 200 ms · ★ / ● bật-tắt · `ẩn:` · dòng mờ (no-reply, gone) · "Đang đọc…" khi `indexing` · trống · định dạng lạ |
| Conversations · khung phải | Tiêu đề + "Đang chạy · giờ · lượt · nhánh · thư mục con" · ▶ Tiếp tục / ⑂ Bản sao / ★ theo `allowedActions` · lượt (Lit template, chữ thuần + khối code) · "Xem cũ hơn" · popup "đang chạy ở terminal khác" (Huỷ / Vẫn mở / ⑂ Mở bản sao) |
| Làm mới | Quay lại tab trình duyệt + mỗi 30 s khi tab Conversations mở (không khi popup đang mở); giữ dòng đang chọn |
| Harness | Danh sách từ `claude` của `GET /tree` (gốc) + kích thước từ entries; xem bằng `file-view`; "Mở trong Source" = mở tab Source, mở sẵn các thư mục cha, chọn file |
| Source | Cây + file v3, không đổi hành vi |
| Tải | Mờ hình dáng thật khi tải lần đầu; không bao giờ số / tên giả (luật 2) |

---

## 8. Bảo mật & riêng tư
| Mối lo | Cách chặn | Test |
|---|---|---|
| Đọc file bất kỳ qua API | Chỉ `sid` (UUID) có trong index, thuộc project; đường dẫn file lấy từ index, không từ request | characterization: sid project khác → 404; `../` → 400 |
| Lộ bí mật trong transcript | Không trả kết quả tool, thinking; brief Bash cắt 80 ký tự; DB chỉ giữ excerpt prompt | unit parser |
| Lệnh terminal bị chèn | Chỉ UUID đã kiểm + cờ cố định (adapter có sẵn); tiêu đề cửa sổ đã sanitize | unit launcher |
| Hai cửa sổ ghi một transcript | `CONVERSATION_RUNNING` → hỏi | unit + UI |
| Trang không đăng nhập | Route nằm sau session passkey như mọi `/api/projects/*` | characterization 401 |

---

## 9. Lỗi & trạng thái đặc biệt
| Tình huống | Hành vi |
|---|---|
| Lần đầu mở, index chưa có | Trả ngay những gì có + `indexing`; UI hiện dòng đã có + "Đang đọc…" |
| Transcript bị Claude Code xoá | `gone_at`, dòng mờ "đã bị xoá", không mở được, ★ còn |
| Thư mục con của conversation đã bị xoá | `WORK_DIR_NOT_FOUND` khi Tiếp tục |
| Định dạng lạ (Claude Code đổi) | `format: unknown`, không hiện số; probe cảnh báo; tab Source / + Mới vẫn dùng được |
| Đang switch account | `SWITCH_IN_PROGRESS` như mở terminal hiện nay |
| DB bị xoá bảng `conversations` | Dựng lại từ transcript lần quét sau; ★/ẩn còn (bảng riêng) |

---

## 10. Hiệu năng (ngân sách, đo ở F7)
| Việc | Ngân sách | Cách đo |
|---|---|---|
| Index lần đầu một file 54 MB | < 1,5 s, server vẫn trả lời request khác (< 50 ms trễ) | file sinh từ fixture nhân bản |
| Quét lại 500 file không đổi | < 100 ms | chỉ `stat` |
| `GET …/conversations` 500 dòng | < 200 ms | characterization có đo |
| Trang lượt đầu tiên của file 54 MB | < 1 s lần đầu, < 100 ms lần sau | LRU mốc byte |
| Bộ nhớ thêm | < 30 MB | `process.memoryUsage` trước/sau |

---

## 11. Kiểm thử
| Tầng | Test | Ở đâu |
|---|---|---|
| Fixture | Transcript thật do Claude Code sinh (E1), version ghi rõ | `test/fixtures/claude-code/<version>/` |
| ACL | parser: mọi loại dòng của fixture, dòng hỏng, loại lạ, `format`; reader: ghi thêm giữa 2 lần đọc, dòng dở, file bị cắt, UTF-8 nhiều byte ở ranh giới khối | `test/unit/claude-code/` |
| Domain | `foldFacts` tăng dần = một lần (cắt fixture ở mọi dòng); tiêu đề; excerpt (surrogate, khoảng trắng); policy; `foldTurns` | `test/unit/domain/` |
| Persistence | Hợp đồng index + marks trên DB thật trong thư mục tạm; migration v3 chạy một lần; xoá bảng → dựng lại, ★ còn | `test/unit/persistence/` |
| Application | Indexer (mới / lớn lên / nhỏ đi / mất / project lồng nhau / slug khớp nhầm); queries (lọc, `ẩn:`, tìm không dấu); launch (mọi nhánh §5.7) với port giả | `test/unit/application/` |
| HTTP | Mọi route qua composition root thật, sandbox home + transcript fixture; 401, 404, 409, 422 | `test/characterization/conversations.test.js` |
| UI | Mỗi trạng thái × 4 khổ: danh sách đầy, tìm, ★, ●, `ẩn:`, trống, đang đọc, định dạng lạ, dòng mờ, khung lượt, xem cũ hơn, popup đang chạy, tab Source / Harness, Back/F5; bấm thật: resume / fork / mới → lệnh trên launcher giả; luật `[data-wide]` | `test/ui/project-conversations.ui.js`, `project-tabs.ui.js` |
| Thật | Resume, fork, mới, đang chạy — chỉ tiến trình test tự mở, Haiku | `test/real-claude/conversations.real.js` |
| Hiệu năng | §10 | `test/perf/` (chạy tay, không trong `npm test`) |
Bug phát hiện khi làm: viết test đỏ trước rồi sửa (AGENTS.md).

---

## 12. Task

Cỡ: **S** ≤ 0,5 ngày công agent · **M** ~1 · **L** ~2. Mỗi task "xong" khi test của nó xanh; mỗi lô kết thúc bằng `npm run check` + commit.

### Lô E — Đọc transcript (≈ 6 ngày)
| ID | Task | File chính | Phụ thuộc | Cỡ | Xong khi |
|---|---|---|---|---|---|
| E1 | Sinh fixture bằng Claude thật trên sandbox: prompt thường, dán khối text dài, `/rename`, `/usage` (phiên không trả lời), Bash + Edit + Read, thư mục con, resume, fork (+ K6), compact nếu tạo được; trả lời K1–K8 | `test/real-claude/make-transcript-fixtures.real.js`, `test/fixtures/claude-code/<v>/` | — | M | fixture + README (lệnh, version); bảng K1–K8 điền xong |
| E2 | Kiểu `TranscriptFact` + parser dòng | `ports/transcript-facts.ts`, `conversations/transcript-line-parser.ts` | E1 | M | mọi dòng fixture ra fact đúng; dòng hỏng / lạ → không fact |
| E3 | Domain: summary, `foldFacts`, title, excerpt, policy, turn | `domain/conversation/*` | E2 (kiểu) | M | test thuộc tính tăng dần = một lần |
| E4 | Đọc tăng dần (byte, `\n`, nhường event loop, file cắt) | `conversations/transcript-incremental-reader.ts` | E2 | M | test ghi thêm / dòng dở / UTF-8 ở ranh giới |
| E5 | Liệt kê file theo project + thư mục con, loại `agent-*` | `conversations/transcript-file-list.ts` | — | S | slug > 200 ký tự, slug khớp nhầm |
| E6 | Migration v3 + `SqliteConversationIndex` + `SqliteConversationMarks` + `LaunchLog.lastBySession`; sửa chú thích `migrations.ts` (quyết định 47) | `persistence/sqlite/*` | E3 | M | test hợp đồng; migration một lần |
| E7 | `RunningSessions` cache 5 s | `cached-running-sessions.ts` | — | S | |
| E8 | Probe: cảnh báo `transcript-format-unknown` (không chặn) + câu tiếng Việt | `compatibility-probe.ts`, `i18n/compatibility-messages-vi.ts` | E2 | S | |
**Review sau lô E:** chủ dự án xem bảng K1–K8 + test fixture.

### Lô F — Index, truy vấn, mở terminal, API (≈ 7 ngày)
| ID | Task | File chính | Phụ thuộc | Cỡ | Xong khi |
|---|---|---|---|---|---|
| F1 | `ConversationIndexer` (single-flight, tiến độ, gone, xác nhận `cwd`, nền lúc khởi động) | `application/conversations/conversation-indexer.ts` | E3–E6 | M | test mọi nhánh §5.4 |
| F2 | `ConversationQueries.list` + `MarkConversation` + `ConversationView` | `conversation-queries.ts`, `mark-conversation.ts`, `conversation-view.ts` | F1, E7 | M | lọc ★ / ● / `ẩn:`, tìm không dấu, project lồng nhau |
| F3 | `ConversationPicker` đọc index; `ProjectQueries` + `conversationCount` | `index-conversation-picker.ts`, `project-queries.ts` | F2 | S | test Phase 1 vẫn xanh |
| F4 | Đọc lượt (mốc byte, LRU, trang, `foldTurns`) + `ConversationQueries.read` | `transcript-turn-reader.ts`, `fs-transcript-store.ts` | E2, E3 | L | trang từ cuối, xem cũ hơn, sid lạ → 404 |
| F5 | `LaunchProject` resume / fork / `ifRunning` / `cwd` conversation; adapter thêm `--fork-session` (+ `--session-id` nếu K6) | `launch-project.ts`, `claude-terminal-launcher.ts` | F2 | M | unit mọi nhánh §5.7; lệnh chỉ UUID + cờ cố định |
| F6 | Lỗi mới + câu tiếng Việt; `conversation-routes.ts`; `conversation-services.ts` (wiring); characterization | controllers, composition, `error-codes.ts`, i18n | F2–F5 | M | mọi route + lỗi qua composition root thật |
| F7 | Đo hiệu năng §10, sửa nếu vượt | `test/perf/conversations.perf.js` | F1, F4 | S | số đo trong báo cáo |
| F8 | Kiểm chứng thật trên sandbox (resume / fork / mới / đang chạy) | `test/real-claude/conversations.real.js` | F6 | S | bằng chứng lệnh + transcript |
**Review sau lô F:** API chạy thật (gọi bằng `curl` trên sandbox), số đo hiệu năng.

### Lô G — Giao diện v4 (≈ 5 ngày; G1–G3, G6 làm song song với lô E/F)
| ID | Task | File chính | Phụ thuộc | Cỡ | Xong khi |
|---|---|---|---|---|---|
| G1 | Khung trang: sidebar (tên ★ + "+ Mới" + tab), tab theo URL, mặc định Conversations; thẻ trang danh sách mở `?tab=conversations` | `web/project-detail/main.ts`, `page-tabs.ts`, components | — | M | Back / F5 đúng tab; topbar test xanh |
| G2 | Khung `[data-wide]` 1200px + luật `layout-audit` mới (đỏ trước) | `project-detail.css`, `test/ui/support/layout-audit.js` | G1 | S | luật đỏ trên bản lỗi, xanh trên bản đúng |
| G3 | Tab Source vào khung mới (không đổi hành vi) | `web/project-detail/source/*` | G1 | S | test `project-detail.ui.js` cũ xanh |
| G6 | Tab Harness | `web/project-detail/harness/*` | G3 | S | 4 khổ |
| G4 | Conversations · danh sách + store + data + làm mới | `web/project-detail/conversations/*` | F6, G1 | M | mỗi trạng thái 1 kịch bản × 4 khổ |
| G5 | Conversations · khung lượt + nút + popup đang chạy | `conversations/components/*` | F6, G4 | M | bấm thật: resume / fork / mới / popup 3 nút |
| G7 | Checklist §7 trên code (xem ảnh), docs §14, báo cáo | — | G4–G6 | S | |
**Review sau lô G:** UI thật trên sandbox + ảnh.

### 12.1 Thứ tự và song song
```
Tuần 1:  E1 → E2 → E4 ; E3 ; E5 ; E7      |  G1 → G2 → G3 → G6   (không cần API)
Tuần 2:  E6 ; E8 → F1 → F2 → F3 ; F4       |
Tuần 3:  F5 → F6 → F7 → F8                 →  G4 → G5 → G7
```
Đường găng: **E1 → E2 → E4 → F1 → F2 → F5 → F6 → G4 → G5 → G7** (~14–16 ngày công agent tổng). Commit: mỗi lô một commit
(hoặc nhỏ hơn khi một nhóm task xanh), không push.

---

## 13. Triển khai lên máy chủ dự án
- Migration v3 chạy tự động lần khởi động đầu (chỉ thêm bảng). Không đụng dữ liệu cũ.
- Lần đầu: indexer chạy nền, đọc hết transcript hiện có (đo trên máy chủ: ~63 file, tổng vài trăm MB → ước vài giây đến
  ~1 phút, không chặn trang). Trong lúc đó tab Conversations hiện "Đang đọc…".
- Không có cờ tính năng: route mới không ảnh hưởng route cũ; `launch` cũ (`{mode:'new'|'continue'}`) vẫn chạy y nguyên.
- Lùi lại: bảng `conversations` là cache — gỡ code thì bảng nằm yên vô hại; `conversation_marks` giữ ★/ẩn.

## 14. Docs phải cập nhật (cùng commit với code)
| Doc | Nội dung |
|---|---|
| `docs/decisions.md` | #47 lưu excerpt prompt; khung 1200px + luật `[data-wide]`; tab mặc định; `ẩn:` |
| `docs/system-architecture.md` | bounded context conversations, ACL transcript, luồng index |
| `README.md` | tab Conversations / Harness; "Độ chính xác dữ liệu" thêm dòng conversation; "Dữ liệu trên máy" thêm 2 bảng |
| `docs/codebase-summary.md` | module mới |
| `docs/design-guidelines.md` §5 | ngoại lệ `[data-wide]` của luật một cột |
| `docs/project-roadmap.md` | Phase 2 xong |
| `plans/03` §3.3, `migrations.ts` | bỏ câu "không lưu nội dung conversation", thay bằng "chỉ excerpt prompt ≤ 300 ký tự" |

## 15. Rủi ro
| Rủi ro | Khả năng | Giảm thiểu | Task |
|---|---|---|---|
| Định dạng transcript đổi (không có tài liệu) | Trung bình | ACL duy nhất, loại lạ bỏ qua, `format: unknown` không hiện số, probe cảnh báo, fixture theo version | E2, E8 |
| File lớn làm chậm server | Thấp | Stream, nhường event loop, tăng dần, LRU; ngân sách đo F7 | E4, F4, F7 |
| Không biết trước id bản sao (K6) | Trung bình | Bản sao hiện ở lần quét sau; UI báo "đã mở bản sao" | E1, F5 |
| Slug thư mục con khớp nhầm | Thấp | Xác nhận bằng `cwd` trong transcript | F1 |
| Đếm lượt sai khi đọc vắt qua 2 lần | Thấp | `last_message_id` + test thuộc tính tăng dần = một lần | E3, F1 |
| Luật layout mới nới quá tay | Thấp | Luật chỉ cho `[data-wide]`, chứng minh đỏ trước | G2 |
| `app-services.ts` vượt 200 dòng | Cao nếu thêm vào đó | Wiring ở `conversation-services.ts` | F6 |
