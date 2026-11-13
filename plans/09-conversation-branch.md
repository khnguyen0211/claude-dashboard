# Plan 09 — Rẽ nhánh conversation từ một lượt ("⑂ Rẽ nhánh từ đây")

> Trạng thái: **đã triển khai, chờ chủ dự án review** (11/11/2026). Phase 0–3 xong; K1–K7 đạt với Claude Code thật 2.1.322;
> `npm run check` xanh. Kết quả + chỗ khác dự kiến: §10; báo cáo: `plans/reports/turn-branch-implementation-report-2026-11-11.md`. Chủ dự án đã chọn phương án A
> (Agent SDK `forkSession` + `upToMessageId`) sau buổi review fork ngày 10/11/2026. Plan này đủ để một developer / AI agent
> chưa đọc cuộc trao đổi hiểu **tại sao**, **làm gì**, **bắt đầu từ đâu**.
>
> **Tên trong code**: khái niệm mới gọi là **turn branch** (`turnBranch`, `TurnBrancher`, `turn_branches`). Không dùng chữ
> `branch` trơn vì `ConversationView.branch` / cột `git_branch` đã là **nhánh git** (review §9, R-4).

## 0. Tại sao có plan này

Conversation cũ: `1 → 2 → 3 → 4 → 5`. Chủ dự án muốn rẽ nhánh từ lượt 3 rồi hỏi tiếp `6 → 7`, để nhánh mới là
`1 → 2 → 3 → 6 → 7`. Bản gốc phải giữ nguyên.

Hôm nay **⑂ Bản sao** (plan 05) chạy `claude --resume <id> --fork-session --session-id <copy>`. Lệnh này **chép toàn bộ**
lịch sử, nên bản sao thành `1 → … → 5 → 6 → 7`. Fixture `test/fixtures/claude-code/2.1.304/root-fork-*.jsonl` cho thấy
đúng như vậy. Không có cờ CLI nào cắt tại một message.

### 0.1 Yêu cầu (chủ dự án, 10/11/2026)
| # | Yêu cầu |
|---|---|
| R1 | Chọn **một lượt bất kỳ** trong khung đọc lại → tạo conversation mới chỉ gồm các lượt **từ đầu tới hết lượt đó** (cả câu trả lời của Claude) → mở terminal để hỏi tiếp |
| R2 | Bản gốc **không đổi một byte** |
| R3 | Bám tài liệu Anthropic / Claude Code **mới nhất** (đã kiểm 10/11/2026, §2) |
| R4 | **Mở rộng / thích nghi nhanh**: Anthropic đổi API thì chỉ sửa **một chỗ**, và tính năng tự tắt êm thay vì làm hỏng dữ liệu |
| R5 | **Log để tracking**: mỗi lần rẽ nhánh (thành công / thất bại) đều được ghi lại: từ đâu, lượt nào, ra id nào, version nào, mất bao lâu, lỗi gì |
| R6 | Test: happy case cơ bản + vài case lỗi chính |

### 0.2 Ngoài phạm vi
- Rẽ nhánh **code trên đĩa**. Tài liệu: "forking branches the conversation history, not the filesystem". Nhánh mới chạy trên
  code hiện tại; muốn quay code về thì dùng `/rewind` → "Restore code" hoặc git. Popup xác nhận nói rõ điều này (§4.6).
- Chép undo history: SDK "Forked sessions start without undo history (file-history snapshots are not copied)". Trong nhánh
  không "Restore code" được về các mốc cũ.
- Cây nhánh trực quan (đồ thị nhiều nhánh). Phase sau nếu cần; dữ liệu §4.4 đã đủ để vẽ.
- Rẽ nhánh giữa một lượt (giữa các bước tool). Chỉ rẽ tại **cuối** một lượt.
- Memory / CLAUDE.md: gắn với project, không gắn với conversation. Điều gì Claude ghi vào auto-memory ở lượt 4–5 thì nhánh vẫn
  thấy. Popup nói rõ.

## 1. Hiện trạng (đọc trước khi sửa)
| Chỗ | Hiện tại |
|---|---|
| Mở terminal | `LaunchProject` (`src/application/projects/launch-project.ts`): lock → conversation → `openAs` (policy) → `launcher.open` → `launches.record` → `ProjectLaunched` |
| Lệnh | `claude-session-opener.ts`: `new` / `resume` / `fork` (chỉ cờ cố định + UUID đã kiểm) |
| Đọc lượt | `TranscriptTurnReader` + `ActiveChain` (lá = dòng có uuid ghi cuối, quyết định 54) → `foldTurns` → `Turn { index, prompt, reply, tools… }`. **Chưa** trả id message nào |
| Luật | `conversation-policy.ts`: bảng state → `allowedActions` (`resume`, `fork`, `star`, `hide`) |
| Log | `launches` (bảng, mỗi lần mở), `audit_events` (mọi `DomainEvent` qua `subscribeAll`, best effort) |
| Probe | `CompatibilityProbe` (`compatibility-probe.ts`): check chặn / không chặn, hiện qua `claude-switch doctor` |
| Dependency | Runtime: `lit`, `@simplewebauthn/*` (+ 5 thư viện terminal của plan 06). **Chưa** có `@anthropic-ai/*` |

## 2. Claude Code / Anthropic: đã kiểm gì (10/11/2026)

### 2.1 Nguồn và version
- Docs: code.claude.com/docs/en/agent-sdk/sessions, …/agent-sdk/typescript, …/checkpointing, …/cli-reference, …/commands.
- `claude --version` = **2.1.321** trên máy chủ dự án; `@anthropic-ai/claude-agent-sdk` mới nhất = **0.3.321**. Số phụ khớp nhau
  (quan sát, không có tài liệu → chỉ dùng để cảnh báo, §5.3).
- Đọc trực tiếp `sdk.d.ts` của 0.3.321:
  ```ts
  /** Fork a session into a new branch with fresh UUIDs. Copies transcript messages from the source session into a new
   *  session file, remapping every message UUID and preserving the parentUuid chain. Supports `upToMessageId` for
   *  branching from a specific point in the conversation. Forked sessions start without undo history. */
  export declare function forkSession(sessionId: string, options?: { dir?; upToMessageId?; title?; sessionStore? }): Promise<{ sessionId }>;
  // upToMessageId: "Slice transcript up to the message whose `uuid` field equals this value (inclusive). If omitted, full copy.
  //                 Obtain the value from SessionMessage.uuid via getSessionMessages()"
  // title: "If omitted, derives from original title + ' (fork)'"
  export declare function getSessionMessages(sessionId, options?: { dir?, limit?, offset?, includeSystemMessages? }): Promise<SessionMessage[]>;
  ```

### 2.2 Spike đã chạy (scratchpad, sandbox `CLAUDE_CONFIG_DIR`, **không token, không đụng `~/.claude` thật**)
Input: fixture `root-fork-90d4d834…` (2 prompt). Gọi `forkSession(sid, { upToMessageId: <uuid câu trả lời "ok" của lượt 1> })`.
| Kết quả đo | Ý nghĩa |
|---|---|
| Trả `{ sessionId: '71bb565f…' }` sau **6 ms**; file mới nằm **cùng thư mục slug** với bản gốc | nhanh, đúng project, `homeCwd` giữ nguyên |
| File mới chỉ có prompt 1; prompt 2 ("Reply … forked") **không có** | đúng `1 → … → N` (R1) |
| Bản gốc không đổi | R2 |
| Mọi uuid được **đánh lại**; chuỗi `parentUuid` giữ nguyên | không trùng id với bản gốc |
| Dòng đầu có `forkedFrom: { sessionId, messageUuid }`; thêm dòng `custom-title: "fixture-renamed (fork)"` | Claude Code tự ghi nguồn gốc (tầng B, chỉ để hiển thị) |
| `entrypoint` của các dòng chép vẫn là `cli` | nhánh **không** bị ẩn như session SDK (quyết định 48) |
| `upToMessageId` không có trong session → ném lỗi `Message <id> not found in session <sid>` (tên class bị minify) | adapter phải tự kiểm trước, không dựa vào kiểu lỗi |
| Id mới do SDK tạo, **không** truyền id của mình vào được | khác `fork` (biết trước id): id đến từ kết quả, trước khi mở terminal |

Spike lần 2 (review 11/11/2026, cùng sandbox, chặn mọi kết nối mạng bằng preload):
| Kết quả đo | Ý nghĩa |
|---|---|
| **Không có lần thử kết nối mạng nào** khi gọi `getSessionMessages` / `forkSession` | không lộ dữ liệu, chạy offline, test được trong `npm test` |
| Dòng `custom-title` SDK ghi ở cuối file **có `uuid`, không có `parentUuid`** (dòng `custom-title` do CLI ghi thì **không** có uuid, 7/7 fixture) | **dashboard hiện 0 lượt cho nhánh** (đo bằng `TranscriptTurnReader` thật: nhánh 0 lượt, bản gốc 2) → sửa ACL, §4.1b |
| `forkSession` cắt **theo thứ tự dòng trong file**: bản gốc đã rewind → nhánh mang theo cả các dòng của nhánh bị bỏ nằm trước điểm rẽ. Message cuối = điểm rẽ nên nhánh đang dùng vẫn đúng | điểm rẽ phải là **message cuối** của lượt (§4.1a); dòng thừa chỉ nằm im trong file |
| `getSessionMessages` đi **đúng nhánh đang dùng** (lá cuối), giống `ActiveChain` | worker dùng nó để kiểm điểm rẽ |
| `upToMessageId` = uuid của dòng `attachment` vẫn được nhận | SDK không chặn điểm sai loại: adapter tự chọn đúng message |
| File gốc có dòng cuối ghi dở (không xuống dòng) → fork vẫn chạy | rẽ nhánh khi bản gốc đang chạy an toàn về đọc (K6 còn phần chạy thật) |
| Chạy với `HOME` / `USERPROFILE` = sandbox, **không** `CLAUDE_CONFIG_DIR` → đọc / ghi đúng `<sandbox>/.claude` | **K4 đã trả lời**: `claudeEnvFor` đủ |
| `title` truyền vào được ghi đúng | Q2 giữ mặc định của SDK, nhưng có đường đổi |
| `message.id` + `requestId` được giữ nguyên khi chép | trang Accounts khử trùng theo đúng khoá này (`transcript-usage-reader.ts`) → **không đếm token 2 lần** (luật 2) |
| Timestamp của dòng chép giữ nguyên; dòng `custom-title` mang giờ lúc fork | `last_activity_at` = lúc rẽ → nhánh đứng đầu danh sách |
| Peer dependency của SDK: `@anthropic-ai/sdk >=0.93`, `@modelcontextprotocol/sdk ^1.29`, `zod ^4` (npm tự cài); `tsconfig` có `skipLibCheck: true` | typecheck không vướng `.d.ts` của SDK; dự án chưa có `zod` → không xung đột |

### 2.3 Phân tầng (`docs/claude-code-integration.md`)
| Phụ thuộc | Tầng | Dùng để |
|---|---|---|
| `forkSession(sid, { dir, upToMessageId })`, `getSessionMessages` (Agent SDK, có tài liệu + `.d.ts`) | **A** | **làm** việc rẽ nhánh và kiểm điểm rẽ có thật trong session |
| `claude --resume <id>` | **A** | mở nhánh trong terminal (đã có) |
| uuid của dòng cuối mỗi lượt, lấy từ `ActiveChain` (cùng parser đã đánh số lượt) | **B** | **gợi ý** điểm rẽ cho UI; tầng A kiểm lại trước khi làm. Tầng B hỏng → không có lượt → không có nút; ⑂ Bản sao vẫn chạy |
| `forkedFrom` trên dòng, tiêu đề "(fork)" | **B** | không dùng; nguồn gốc lấy từ bảng của dashboard (§4.4) |
| Cặp version SDK ↔ CLI | quan sát | chỉ cảnh báo trong probe |

### 2.4 Bảng đối chiếu "Claude Code làm gì → dashboard làm gì"
| Claude Code / Anthropic (tài liệu) | Dashboard |
|---|---|
| `forkSession(…, { upToMessageId })`: "branching from a specific point" | Gọi **đúng hàm này**, không tự chép JSONL (tiêu chí 1.7: không sửa transcript) |
| `/rewind` → chọn prompt → "Restore conversation": quay lại một điểm **trong cùng file** | Không làm thay. Dashboard tạo **file mới**, bản gốc giữ nguyên (giống `/branch`, nhưng chọn được điểm) |
| `/branch`, `--fork-session`: id mới, bản gốc giữ nguyên | Giữ ⑂ Bản sao như cũ (chép hết). Thêm ⑂ Rẽ nhánh (chép tới lượt N) |
| Tiêu đề fork mặc định = tiêu đề gốc + " (fork)" | Mặc định để SDK tự đặt (Q2) |
| "branches the conversation history, not the filesystem" | Popup nói rõ, không giả vờ quay code |
| Session tìm theo id ở mọi project (`--resume`, từ 2.1.223) | Mở `--resume <id mới>` ở `homeCwd` như resume (đã có) |

### 2.5 Bảng K — trả lời bằng Claude thật ở Phase 0 trước khi code (`test/real-claude/`)
| # | Câu hỏi | Nếu khác dự kiến |
|---|---|---|
| K1 | `claude --resume <nhánh>` (2.1.321) mở được nhánh do SDK 0.3.321 ghi; Claude **biết** lượt 1..N và **không biết** N+1.. (lượt 1 "nhớ từ TÁO", lượt 2 "nhớ từ CHUỐI", rẽ ở 1, hỏi lại → có TÁO, không có CHUỐI). **Gate go / no-go của cả plan** | dừng plan, báo chủ dự án |
| K1b | Prompt đầu tiên gõ trong nhánh có `parentUuid` = **điểm rẽ** (không phải dòng `custom-title` có uuid ở cuối file) | ACL phải theo đúng lá Claude Code chọn; báo lỗi SDK cho Anthropic |
| K2 | Lượt kết thúc bằng `tool_use` bị ngắt (Esc giữa tool, không `tool_result`): điểm rẽ (§4.1a) resume còn chạy không | không chạy → `branchPoint: null` cho lượt đó |
| K3 | Có mốc compact **giữa** lượt N và N+1 → điểm rẽ = dòng tóm tắt của compact (§4.1a); resume chạy, Claude biết nội dung tóm tắt | không chạy → không cho rẽ ở lượt ngay trước mốc compact |
| ~~K4~~ | ~~SDK dùng `HOME` / `USERPROFILE` của sandbox~~ | **đã trả lời** ở spike lần 2 (§2.2): đúng |
| K5 | Nhánh hiện trong picker `/resume` của Claude Code (không bị ẩn) | ghi "khác dự kiến", xem lại quyết định 48 |
| K6 | Rẽ nhánh khi bản gốc **đang chạy** ở terminal khác: nhánh đúng điểm, bản gốc vẫn ghi tiếp bình thường (phần đọc file ghi dở đã đạt ở spike) | chỉ cho rẽ khi không chạy |
| K7 | Bản gốc đã rewind (nhánh bỏ nằm trước điểm rẽ trong file): resume nhánh không thấy nội dung nhánh bỏ | chỉ cho rẽ ở conversation không có rewind trước điểm rẽ |

## 3. Kiến trúc

### 3.1 Luồng
```
UI (lượt N, nút ⑂) ──► popup xác nhận ──► POST /api/projects/:id/launch { mode:'turn-branch', sessionId, branchPoint }
LaunchProject.execute
  ├─ project tồn tại · có account · không có switch đang chạy (như cũ)
  ├─ conversation = queries.get(sid) ; openAs(state,'turnBranch') (policy) ; brancher.available() (probe)
  ├─ transcripts.turnOfBranchPoint(file, branchPoint) ← phải đúng là điểm rẽ của một lượt trên nhánh đang dùng → { turn, turns }
  ├─ brancher.branch({ sessionId, point })            [ACL → tiến trình con → SDK forkSession; KHÔNG truyền `dir`, §4.1c]
  │      └─ { sessionId: <nhánh>, ms, engineVersion }
  ├─ turnBranches.record(created)  ─── luôn ghi, kể cả khi bước sau lỗi
  ├─ launcher.open({ kind:'resume', sessionId:<nhánh> }, cwd = homeCwd)
  ├─ turnBranches.finish(opened | open-failed, code)
  ├─ launches.record(mode 'turn-branch') · indexer.refresh(project) · event ConversationTurnBranched
  └─ trả LaunchResult { mode:'turn-branch', sessionId:<nhánh>, branchedFrom:{ sessionId, turn } }
Lỗi ở brancher → turnBranches.record(failed, code) · event ConversationTurnBranchFailed · DomainError
```

### 3.2 Theo tầng (đúng mẫu `docs/feature-workflow.md` §2)
| Tầng | File | Việc |
|---|---|---|
| domain | `conversation/conversation-policy.ts` (~) | thêm action `turnBranch`: `ready`, `running`, `running-background` có; `unreadable`, `no-reply` không. `openAs` nhận `'turnBranch'` |
| domain | `conversation/conversation-turns.ts` | **không đổi**: `foldTurns` gấp từ fact, fact không mang id (review R-3) |
| application port | `ports/turn-brancher.ts` (+) | `TurnBrancher { available(): TurnBranchSupport; branch({ sessionId, point }): Promise<{ sessionId, ms, engine, engineVersion }> }`. Từ vựng của dashboard: "branch", "point"; không có "fork", "uuid", "SDK" |
| application port | `ports/turn-branch-log.ts` (+) | `TurnBranchLog { record(b): number; finish(id, status, code?); originOf(sid): TurnBranchOrigin \| null }` |
| application port | `ports/transcript-store.ts` (~) | `TranscriptPage.branchPoints: readonly (string \| null)[]` (một ô cho mỗi lượt của trang, cùng thứ tự); `turnOfBranchPoint(file, point): Promise<{ turn, turns } \| null>` |
| application | `projects/launch-project.ts` (~) | nhánh `turn-branch` trong `#what`; phần tạo nhánh + ghi log tách ra `projects/launch-turn-branch.ts` (+) để file < 200 dòng |
| application | `conversations/conversation-view.ts` (~), `conversation-queries.ts` (~) | `TurnView = Turn & { branchPoint }`: `read` ghép `foldTurns(...)` với `page.branchPoints` theo vị trí; null khi probe `unavailable`. `get` kèm `branchedFrom` từ `TurnBranchLog` |
| application | `ports/launch-log.ts` (~) | `LaunchMode` thêm `'turn-branch'` |
| infra ACL | `claude-code/conversations/transcript-line-parser.ts` (~) | `LineLink` thêm `inTree: boolean` = loại dòng nằm trong cây hội thoại (`user`, `assistant`, `system`, `attachment`…; **danh sách là dữ liệu** trong `transcript-line-types.json`, khoá `tree`). Dòng `custom-title` / `ai-title` / `last-prompt`… có uuid cũng **không** làm lá (review R-1) |
| infra ACL | `claude-code/conversations/transcript-active-chain.ts` (~) | lá = dòng `inTree` ghi cuối; giữ thêm `id` + `message` (user / assistant) cho mỗi node; `branchPointOf(turn)` theo §4.1a |
| infra ACL | `claude-code/conversations/transcript-turn-reader.ts` (~) | điền `branchPoints` cho trang; `turnOfBranchPoint` |
| infra ACL | `claude-code/turn-branching/sdk-turn-brancher.ts` (+) | adapter: kiểm UUID, spawn worker (`process.execPath`, env `claudeEnvFor(target)`, timeout 15 s, stdout tối đa 64 KB), đổi lỗi → `DomainError` |
| infra ACL | `claude-code/turn-branching/sdk-turn-branch-worker.ts` (+) | **file duy nhất import `@anthropic-ai/claude-agent-sdk`**: đọc JSON stdin `{ v:1, sessionId, point }` → `getSessionMessages` (không `dir`) kiểm điểm nằm trên nhánh đang dùng **và** là message user / assistant → `forkSession(sessionId, { upToMessageId })` → JSON stdout `{ v:1, ok:true, sessionId, engineVersion }` / `{ v:1, ok:false, code }` |
| infra ACL | `claude-code/turn-branching/turn-branch-support-probe.ts` (+) | lúc khởi động (nạp động, không chặn server): SDK nạp được? `forkSession` / `getSessionMessages` là hàm? version SDK có trong `verified-turn-branch-versions.json`? → `TurnBranchSupport` |
| infra ACL | `claude-code/turn-branching/verified-turn-branch-versions.json` (+) | DỮ LIỆU: `[{ sdk: "0.3.321", claudeCode: "2.1.321", checkedAt: "…" }]` |
| infra | `persistence/sqlite/sqlite-turn-branch-log.ts` (+), `migrations.ts` (~ V5) | bảng `turn_branches` (§4.4) |
| infra | `compatibility-probe.ts` (~) | thêm check không chặn `turn-branch-unavailable` / `turn-branch-version-not-verified` (hiện ở `claude-switch doctor`) |
| interfaces | `controllers/project-routes.ts` (~) | `launchRequest` nhận `mode:'turn-branch'` + `branchPoint` (UUID) |
| composition | `composition/conversation-services.ts` (~) | nối `SdkTurnBrancher`, `SqliteTurnBranchLog`, `ConversationIndexer.refresh` cho `LaunchProject` |
| i18n | `i18n/error-messages-vi.ts` (~) | mã lỗi mới (§4.5) |
| web | `conversations/components/conversation-turns.ts` (~), `components/turn-branch-dialog.ts` (+), `conversations-data.ts` (~), `project-detail/turn-branch-launch.ts` (+) | nút trên lượt, popup, gọi API, toast, dòng "Rẽ nhánh từ …". `main.ts` đang 172 dòng: luồng mới để ở file riêng, `main.ts` chỉ nối |
| web | `web/shared/api-types.ts` (~) | `TurnView`, `LaunchResult.branchedFrom` |
| test | `test/unit/project/claude-code-boundary.test.ts` (~) | thêm `forkSession`, `upToMessageId`, `getSessionMessages`, `@anthropic-ai/claude-agent-sdk`, `forkedFrom` vào `CLAUDE_CODE_VOCABULARY` |
| depcruise | `.dependency-cruiser.cjs` (~) | luật `agent-sdk-only-in-worker`: chỉ `sdk-turn-branch-worker.ts` được import gói SDK |

### 3.3 Vì sao chạy SDK trong **tiến trình con**
| Lý do | Chi tiết |
|---|---|
| Đúng account / sandbox | SDK đọc thư mục config từ env / home **lúc gọi**. Tiến trình con nhận env từ `claudeEnvFor(target)` (như mọi `claude`), không phải sửa `process.env` của server (dễ đua khi có 2 request) |
| Cô lập lỗi | SDK treo / crash / đổi API → worker chết, server vẫn sống; timeout 15 s → `TURN_BRANCH_FAILED` |
| Thay được | Worker nói giao thức JSON có version (`v:1`); đổi SDK chỉ đổi worker |
| Chi phí | ~200–400 ms khởi động Node + nạp SDK; rẽ nhánh là việc thỉnh thoảng mới làm, chấp nhận |

### 3.4 Mở rộng khi Anthropic đổi (R4)
| Thay đổi phía Anthropic | Chỗ phải sửa | Trong lúc chưa sửa |
|---|---|---|
| Đổi tên / chữ ký `forkSession` | chỉ `sdk-turn-branch-worker.ts` | probe → `unavailable` → nút ⑂ Rẽ nhánh ẩn (server bỏ `turnBranch` khỏi `allowedActions`), có cảnh báo doctor; ⑂ Bản sao, Tiếp tục vẫn chạy |
| SDK bản mới chưa kiểm | nâng version trong `package.json` + `verified-turn-branch-versions.json` sau khi `npm run test:real-claude` (K1) xanh | vẫn chạy, doctor cảnh báo `turn-branch-version-not-verified` |
| Định dạng transcript đổi (tầng B) | parser như mọi khi | không có lượt → không có nút; rẽ nhánh không bao giờ chạy trên dữ liệu đọc sai |
| Claude Code thêm cờ CLI cắt tại message (vd mở rộng `resumeSessionAt` hiện chỉ cho SDK / `-p`) | thêm `CliTurnBrancher` cùng port, composition chọn theo probe | port không đổi, use case không đổi |
| Thôi dùng file cục bộ (`sessionStore` đang `@alpha`) | adapter mới cùng port | — |

Quy trình nâng SDK (ghi vào `docs/claude-code-integration.md`): đổi version chính xác (không `^`) → `npm run test:real-claude` (test
`turn-branch.real.js`) → cập nhật `verified-turn-branch-versions.json` → commit.

## 4. Thiết kế chi tiết

### 4.1 Điểm rẽ (`branchPoint`)
**a) Chọn điểm (một luật duy nhất).** Điểm rẽ của lượt N = **message (user / assistant) gần nhất đi ngược từ prompt của lượt
N+1** trên nhánh đang dùng (bỏ qua `attachment` / `system` / dòng không phải message). Đây đúng là dòng mà Claude Code đã nối
prompt N+1 vào, nên:
- lượt có tool song song, hay kết thúc bằng `tool_result` sau câu trả lời → không cắt mất dòng nào của lượt N (không để lại
  `tool_use` thiếu kết quả, trừ khi chính lượt N bị ngắt: K2);
- có mốc compact giữa N và N+1 → điểm = dòng tóm tắt của compact (nó là message user): nhánh mang **bản tóm tắt** của 1..N, vừa
  context, không mang lại toàn bộ lịch sử dài (K3);
- vì `forkSession` cắt theo thứ tự file (§2.2), message cuối của file nhánh **chính là** điểm rẽ → nhánh đang dùng trong file
  mới = 1..N, dù file có chép theo dòng của nhánh bị rewind (K7).

`null` khi: lượt cuối (rẽ ở đó = ⑂ Bản sao), conversation không cho `turnBranch`, probe `unavailable`, hoặc K2 / K3 không đạt cho
loại lượt đó.

**b) Lá của nhánh (sửa ACL, review R-1).** SDK ghi thêm dòng `custom-title` **có uuid, không cha** ở cuối file nhánh. `ActiveChain`
hiện coi "dòng có uuid ghi cuối" là lá → nhánh hiện **0 lượt** (đã đo). Sửa: lá = dòng **thuộc cây hội thoại** ghi cuối (danh sách
loại dòng là dữ liệu, khoá `tree` trong `transcript-line-types.json`). Kiểm lại trên 279 transcript thật như quyết định 54 (đếm số
file đổi kết quả, kỳ vọng 0). Test đỏ trước trên fixture nhánh SDK (T2b).

**c) Không truyền `dir` cho SDK.** Spike chạy không `dir`: SDK tìm session trong mọi project và ghi nhánh **cạnh file gốc** (đúng
slug, đúng `homeCwd`). Truyền `homeCwd` dễ lệch slug (đường dẫn > 200 ký tự có hash, worktree, sau `/cd`). Id session là duy nhất
nên tìm toàn bộ không nhầm.

**d) Server không tin request.** `branchPoint` phải là UUID **và** `turnOfBranchPoint(file, point)` phải thấy nó đúng là điểm rẽ
của một lượt (không phải lượt cuối) trên nhánh đang dùng → nếu không: `TURN_BRANCH_POINT_NOT_FOUND`. Worker kiểm lại bằng
`getSessionMessages` (tầng A). Bản gốc có thêm lượt mới thì điểm của lượt N vẫn đúng, vẫn rẽ được. Bản gốc bị rewind qua lượt N
sau khi chủ máy mở khung lượt: điểm cũ không còn trên nhánh đang dùng →
`TURN_BRANCH_POINT_NOT_FOUND` + UI tải lại lượt. Không rẽ nhầm điểm.

### 4.2 API
```
POST /api/projects/:id/launch
  { mode: 'turn-branch', sessionId: <uuid gốc>, branchPoint: <uuid> }
→ 200 LaunchResult { mode:'turn-branch', sessionId:<nhánh>, cwd, terminal, accountEmail, forkedFrom:null,
                     branchedFrom: { sessionId:<gốc>, turn: N } }
GET /api/projects/:id/conversations/:sid
→ turns[i].branchPoint: string | null      ; conversation.branchedFrom: { sessionId, title, turn } | null
```
`ifRunning` không áp dụng cho `turn-branch` (luôn tạo file mới, không ghi chung file với tiến trình khác). Sau khi mở, server gọi
`ConversationIndexer.refresh(project)` để nhánh có trong index; UI chọn nhánh theo `sessionId` trả về (không đoán "mới nhất").
Nút bị khoá trong lúc chờ (`busy`, như Tiếp tục / Bản sao) để bấm 2 lần không tạo 2 nhánh.

### 4.3 Luật (`conversation-policy.ts`)
| state | `turnBranch` |
|---|---|
| `ready` | có |
| `running` | có (K6) — không hỏi, vì không ghi chung file |
| `running-background` | có (K6) |
| `no-reply` | không |
| `unreadable` | không (không có lượt để chọn) |

### 4.4 Log / tracking (R5) — 3 nơi, mỗi nơi một việc
**a) Bảng `turn_branches` (migration V5): nguồn sự thật để tracking + hiện "Rẽ nhánh từ…"**
```sql
CREATE TABLE turn_branches (
  id                 INTEGER PRIMARY KEY,
  project_id         TEXT REFERENCES projects(id) ON DELETE SET NULL,
  account_id         TEXT REFERENCES accounts(id) ON DELETE SET NULL,
  source_session_id  TEXT NOT NULL,              -- conversation gốc
  source_turn        INTEGER NOT NULL,           -- lượt N (0 = lượt đầu), như chủ máy thấy lúc bấm
  source_turns       INTEGER NOT NULL,           -- số lượt của bản gốc lúc đó (biết đã bỏ bao nhiêu lượt)
  branch_point       TEXT NOT NULL,              -- id message cuối của lượt N trong bản gốc
  branch_session_id  TEXT,                       -- id nhánh (null khi tạo thất bại)
  status             TEXT NOT NULL,              -- created | opened | open-failed | failed
  error_code         TEXT,                       -- DomainError code khi failed / open-failed
  engine             TEXT NOT NULL,              -- 'agent-sdk' (adapter nào làm; sau này có thể 'cli')
  engine_version     TEXT,                       -- version SDK
  tool_version       TEXT,                       -- version Claude Code lúc đó
  duration_ms        INTEGER,                    -- thời gian tạo nhánh
  created_at         TEXT NOT NULL
);
CREATE INDEX turn_branches_by_source ON turn_branches(source_session_id, created_at);
CREATE INDEX turn_branches_by_branch ON turn_branches(branch_session_id);
```
Không lưu nội dung prompt / câu trả lời (quyết định 47). Không xoá theo transcript: đây là lịch sử thao tác của dashboard, giống `launches`.
Cập nhật `npm run db:erd` + `database/erd.html`.

**b) `audit_events`**: 2 event mới `ConversationTurnBranched { projectId, sourceSessionId, turn, branchSessionId, ms }` và
`ConversationTurnBranchFailed { projectId, sourceSessionId, turn, code }` → tự vào audit qua `subscribeAll` (đã có).

**c) Dòng console** của server (khi chạy `npm run dev` / log cửa sổ): `[turn-branch] <src8>@<turn> -> <dst8> 312ms sdk 0.3.321` hoặc
`[turn-branch] failed <code>`. Không in đường dẫn home, không in nội dung.

Tracking hiển thị: pane conversation của nhánh có một dòng "⑂ Rẽ nhánh từ «tiêu đề gốc» · lượt N" (từ bảng a, bấm → chọn
conversation gốc). Gốc bị Claude Code xoá → "từ một conversation đã xoá · lượt N".

### 4.5 Lỗi (`DomainError` + câu tiếng Việt)
| Code | HTTP | Khi | Câu cho chủ máy (nháp) |
|---|---|---|---|
| `TURN_BRANCH_UNAVAILABLE` | 409 | probe báo SDK không dùng được | "Chưa rẽ nhánh được với bản Claude Code / SDK này. Bản sao và Tiếp tục vẫn dùng bình thường." |
| `TURN_BRANCH_POINT_NOT_FOUND` | 409 | điểm không còn trên nhánh đang dùng / không có trong session | "Conversation vừa thay đổi. Đã tải lại các lượt, hãy chọn lại." |
| `TURN_BRANCH_FAILED` | 500 | worker lỗi / timeout / trả sai giao thức | "Không tạo được nhánh. Bản gốc không bị đổi." |
| `TURN_BRANCH_OPEN_FAILED` | 500 | đã tạo nhánh nhưng không mở được terminal | "Đã tạo nhánh nhưng chưa mở được terminal. Nhánh có trong danh sách, bấm Tiếp tục để mở." |
| (cũ) `SWITCH_IN_PROGRESS`, `NO_ACTIVE_ACCOUNT`, `CONVERSATION_NOT_FOUND`, `CONVERSATION_ACTION_NOT_ALLOWED`, `SESSION_ID_INVALID` | | như plan 05 | |

Nhánh đã tạo mà mở terminal lỗi thì **giữ** (là conversation hợp lệ, có trong danh sách); dashboard không xoá transcript.

### 4.6 UI (mockup mới trước khi code: `mockups/turn-branch-v1.html`, quyết định 56)
- Mỗi lượt có `branchPoint` → một nút nhỏ `⑂ Rẽ nhánh từ đây` ở **cuối lượt** (dưới dòng tool). Desktop: hiện khi rê chuột / focus;
  điện thoại: luôn hiện, cỡ chạm ≥ 40 px. Lượt cuối không có nút.
- Bấm → popup (cùng kiểu `running-dialog.ts`):
  > **Rẽ nhánh từ lượt 3?**
  > Nhánh mới giữ lượt 1–3, **bỏ lượt 4–5**. Bản gốc giữ nguyên.
  > ⚠ Code trên máy **không** quay lại lượt 3; memory của project dùng chung.
  > ⚠ Prompt đầu trong nhánh phải ghi lại cache: conversation lớn có thể bị cache guard chặn một lần (gửi lại đúng prompt
  > trong 3 phút để vẫn gửi, plan 07).
  > [⑂ Rẽ nhánh và mở]  [Huỷ]
- Thành công → toast "Đã mở nhánh «…» trong terminal" + danh sách làm mới, chọn nhánh mới. `TURN_BRANCH_POINT_NOT_FOUND` → tải lại lượt.
- Không đổi topbar, `.page` hay trang khác (`docs/design-guidelines.md` §5).

## 5. Rủi ro
| Rủi ro | Mức | Giảm |
|---|---|---|
| Thêm dependency nặng: SDK kéo theo ~105 gói, có **binary Claude Code riêng ~330 MB** (`claude-agent-sdk-win32-x64`, optional) dù chỉ dùng hàm đọc / ghi file | Trung bình | chủ dự án duyệt (Q1); pin version chính xác; chỉ worker import; dashboard **không** chạy binary đó (mọi `claude` vẫn qua `ClaudeCliRunner`) |
| SDK ghi định dạng của version nó mang theo, CLI máy khác version | Trung bình | probe so cặp version, cảnh báo; K1 chạy lại mỗi lần nâng |
| Đánh số lượt của dashboard lệch với cách SDK hiểu message | Thấp | điểm rẽ là **uuid**, không phải số thứ tự; worker kiểm uuid bằng `getSessionMessages` |
| Nhánh = session mới, cache nguội → prompt đầu ghi lại toàn bộ context 1..N | Trung bình | điểm rẽ qua compact lấy bản tóm tắt (§4.1a); popup nói trước; cache guard (plan 07) chặn một lần như mọi session nguội, gửi lại để xác nhận |
| Dashboard đọc sai lá của file nhánh (dòng `custom-title` có uuid) | **Cao → đã có cách sửa** | §4.1b + T2b đỏ trước; nếu Claude Code CLI cũng chọn sai lá thì K1b bắt được ở Phase 0 |
| SDK chép cả dòng của nhánh bị rewind nằm trước điểm rẽ | Thấp | chỉ là dòng thừa trong file nhánh (cùng máy, cùng chủ); không hiện, không vào context (K7) |
| Token hiện trên dòng của nhánh gồm cả lịch sử chép sang (như ⑂ Bản sao hôm nay) | Thấp | tổng trang Accounts không bị đếm đôi (khoá `message.id` + `requestId` giữ nguyên, §2.2); số của từng conversation giữ đúng hành vi plan 05 |
| `forkSession` hay `getSessionMessages` đánh dấu `@alpha` / đổi | Thấp | hai hàm này **không** `@alpha` trong 0.3.321 (chỉ `sessionStore` là alpha, không dùng); §3.4 |
| Giấy phép SDK (Anthropic Commercial Terms) | Thấp | app cá nhân, không phân phối lại; ghi trong README |

## 6. Ma trận hành vi ↔ test (happy case + case lỗi chính, theo yêu cầu R6)
| # | Hành vi | Tầng | File test |
|---|---|---|---|
| T1 | Policy: `turnBranch` có ở `ready` / `running` / `running-background`, không có ở `no-reply` / `unreadable` | unit | `test/unit/domain/conversation-summary.test.ts` (~) |
| T2 | Lượt: `branchPoints[N]` = message gần nhất trước prompt N+1 (fixture `root-fork-*`: lượt 1 → câu "No response requested."); lượt cuối = null | unit | `test/unit/claude-code/transcript-turn-reader.test.ts` (+) |
| T2b | **Đỏ trước**: file nhánh do SDK ghi (fixture `2.1.321/turn-branch-*`, dòng `custom-title` có uuid ở cuối) đọc ra đúng 1..N lượt, không phải 0 | unit | `test/unit/claude-code/transcript-turn-reader.test.ts` (+) |
| T3 | `LaunchProject` turn-branch happy: gọi brancher đúng sid + point (không `dir`), mở `resume <nhánh>` ở `homeCwd`, ghi `launches` (`turn-branch`), ghi bảng `opened`, gọi `indexer.refresh`, phát `ConversationTurnBranched` | unit (fakes) | `test/unit/application/launch-turn-branch.test.ts` (+) |
| T4 | Brancher lỗi → `TURN_BRANCH_FAILED`, bảng ghi `failed`, không mở terminal; mở terminal lỗi → `TURN_BRANCH_OPEN_FAILED`, bảng ghi `open-failed`; điểm không khớp → `TURN_BRANCH_POINT_NOT_FOUND`, không gọi brancher | unit (fakes) | `test/unit/application/launch-turn-branch.test.ts` (+) |
| T5 | Adapter + worker với **SDK thật, offline** trên sandbox (fixture chép vào `<CAD_HOME>/.claude/projects/…`): file mới có đúng prompt 1..N, bản gốc giữ nguyên byte; điểm là `attachment` / không có → `TURN_BRANCH_POINT_NOT_FOUND` | unit (không token) | `test/unit/claude-code/sdk-turn-brancher.test.ts` (+) |
| T6 | `POST …/launch {mode:'turn-branch'}` qua HTTP trên fixture: 200 + fake terminal nhận `--resume <nhánh>`; thiếu / sai `branchPoint` → 400; probe `unavailable` → 409 | characterization | `test/characterization/conversations.test.js` (~) |
| T7 | Bảng `turn_branches` ghi đúng cột (`finish`, lần thất bại); `branchedFrom` hiện trong `GET` của nhánh; nhánh có trong danh sách ngay sau launch | unit + characterization | `test/unit/persistence/turn-branch-log.test.ts` (+), `test/characterization/conversations.test.js` (~) |
| T8 | UI: nút trên lượt không phải lượt cuối; popup; xác nhận → toast + chọn nhánh mới; 4 khổ, ảnh đã xem | UI | `test/ui/project-conversations.ui.js` (~) |
| T9 | Claude thật (K1, K1b, K2, K3, K5, K6, K7): nhánh resume được, nhớ TÁO không nhớ CHUỐI; prompt mới nối vào điểm rẽ | Claude thật (opt-in, Haiku) | `test/real-claude/turn-branch.real.js` (+) |
| T10 | Guard từ vựng xanh; depcruise: chỉ worker import SDK | unit / depcruise | `claude-code-boundary.test.ts`, `npm run depcruise` |

Ghi chú: T5 chạy được trong `npm test` vì `forkSession` chỉ đọc / ghi file, **không gọi API, không tốn token** (spike §2.2), và chạy
trong sandbox `CAD_HOME`.

## 7. Phase / task
### Phase 0 — Kiểm chứng (bắt buộc trước khi code; chủ dự án duyệt dependency trước)
| # | Task | Cỡ | Xong khi |
|---|---|---|---|
| 0.1 | ~~Chủ dự án duyệt Q1–Q4~~ (đã duyệt 11/11/2026); ghi quyết định #64 vào `docs/decisions.md` | S | đã ghi |
| 0.2 | `npm i -E @anthropic-ai/claude-agent-sdk@0.3.321`; xác nhận `npm run check:fast` vẫn xanh, đo dung lượng `node_modules` | S | xanh + số đo |
| 0.3 | `test/real-claude/turn-branch.real.js`: K1, K1b, K2, K3, K5, K6, K7 trên thư mục tạm đã trust, Haiku (nếu CLI đã lên bản mới hơn 2.1.321 thì ghi đúng cặp version đã chạy); fixture nhánh SDK qua `fixture-sanitizer.js` → `test/fixtures/claude-code/<version>/turn-branch-*` (dùng cho T2b) | M | test xanh, bảng K điền kết quả vào plan (§2.5). **K1 hoặc K1b đỏ = dừng, báo chủ dự án** |
| 0.4 | Đếm lại 279+ transcript thật (chỉ cấu trúc, như quyết định 54) với luật lá mới (§4.1b): số file đổi số lượt | S | kỳ vọng 0; khác 0 thì ghi vào plan + hỏi chủ dự án |

### Phase 1 — Backend
| # | Task | Cỡ | Xong khi |
|---|---|---|---|
| 1.1 | Domain: action `turnBranch` | S | T1 |
| 1.2 | ACL đọc lượt: luật lá `inTree` (đỏ trước), điểm rẽ theo §4.1a trong `ActiveChain`, `branchPoints`, `turnOfBranchPoint` | M | T2, T2b |
| 1.3 | Worker + adapter + probe + `verified-turn-branch-versions.json`; luật depcruise; từ vựng | M | T5, T10 |
| 1.4 | Migration V5 + `SqliteTurnBranchLog` + ERD | S | T7 (phần bảng) |
| 1.5 | `LaunchProject` turn-branch + `launch-turn-branch.ts` + event + console log + i18n | M | T3, T4 |
| 1.6 | Route + composition + `ConversationQueries` (`branchPoint`, `branchedFrom`) + check doctor | S | T6, T7 |

### Phase 2 — UI
| # | Task | Cỡ | Xong khi |
|---|---|---|---|
| 2.1 | Mockup `mockups/turn-branch-v1.html` (nút trên lượt, popup, dòng "Rẽ nhánh từ…", điện thoại) → chủ dự án duyệt | S | duyệt |
| 2.2 | `conversation-turns.ts` nút, `turn-branch-dialog.ts`, `conversations-data.ts` gọi API, toast, tải lại khi `TURN_BRANCH_POINT_NOT_FOUND` | M | T8 |
| 2.3 | Dòng "⑂ Rẽ nhánh từ «…» · lượt N" trong pane | S | T8 |

### Phase 3 — Đóng feature
| # | Task | Cỡ | Xong khi |
|---|---|---|---|
| 3.1 | Chạy thật trên sandbox: rẽ nhánh từ dashboard → terminal mở → hỏi tiếp → danh sách hiện nhánh + nguồn gốc (ảnh + lệnh làm bằng chứng) | S | bằng chứng |
| 3.2 | Docs: `README.md` (tính năng + nguồn dữ liệu), `docs/system-architecture.md`, `docs/claude-code-integration.md` (quy trình nâng SDK), `docs/codebase-summary.md`, `docs/project-roadmap.md` | S | `npm test` xanh (kiểm link docs) |
| 3.3 | `npm run check` xanh + tự review `docs/feature-workflow.md` §3, báo cáo chủ dự án | S | báo cáo |

## 8. Câu hỏi cho chủ dự án (đã chốt 11/11/2026: đồng ý mọi đề xuất)
| # | Câu hỏi | Chốt |
|---|---|---|
| Q1 | Duyệt thêm `@anthropic-ai/claude-agent-sdk` (pin `0.3.321`; ~105 gói, ~360 MB trên đĩa vì có binary riêng, dashboard không chạy binary này)? | Đồng ý. Đây là cách duy nhất có tài liệu để cắt tại một message |
| Q2 | Tiêu đề nhánh: để SDK tự đặt ("<gốc> (fork)", giống Claude Code) hay đặt tiếng Việt "<gốc> · nhánh lượt N"? | Để SDK tự đặt (luật 11b: làm giống Claude Code). Lượt N đã hiện ở dòng "Rẽ nhánh từ…" |
| Q3 | "Rẽ từ lượt 3" = giữ cả câu trả lời của Claude ở lượt 3? | Có (nút nằm dưới câu trả lời) |
| Q4 | Có cho rẽ nhánh khi bản gốc đang chạy ở terminal khác không? | Có, nếu K6 đạt (không ghi chung file) |

## 9. Review lần cuối (11/11/2026) — kiểm bằng code thật + SDK thật, không chỉ đọc lại
| # | Phát hiện | Mức | Đã sửa trong plan |
|---|---|---|---|
| R-1 | SDK ghi dòng `custom-title` **có uuid** ở cuối file nhánh → `ActiveChain` lấy nó làm lá → nhánh hiện **0 lượt** (đo bằng `TranscriptTurnReader` thật) | **Blocker** | §4.1b: lá chỉ từ dòng thuộc cây hội thoại (dữ liệu); T2b đỏ trước; K1b kiểm phía Claude Code; task 0.4 đo lại trên transcript thật |
| R-2 | `forkSession` cắt theo **thứ tự dòng trong file** (chép cả nhánh đã rewind nằm trước điểm) và **nhận cả uuid không phải message** | Cao | §4.1a: một luật chọn điểm (message gần nhất trước prompt N+1), worker kiểm điểm là message trên nhánh đang dùng; K7 |
| R-3 | Plan cũ đặt `branchPoint` vào `Turn` của domain, nhưng `foldTurns` gấp từ fact không mang id → không làm được như viết | Trung bình | §3.2: `TranscriptPage.branchPoints` (ACL) + `TurnView` ghép ở `ConversationQueries.read`; domain không đổi |
| R-4 | Tên `branch` trùng `ConversationView.branch` / cột `git_branch` (nhánh git) | Trung bình | đổi cả họ tên sang `turnBranch` / `turn-branch` / `turn_branches` |
| R-5 | Truyền `dir: homeCwd` cho SDK dễ lệch slug (đường dẫn dài có hash, worktree, `/cd`) | Trung bình | §4.1c: không truyền `dir` (spike chứng minh SDK tìm đúng và ghi cạnh file gốc) |
| — | Mạng: 0 lần thử kết nối khi fork (chạy có preload chặn mạng) | đạt | §2.2 |
| — | K4 (sandbox qua `HOME` / `USERPROFILE`) | đạt | bỏ khỏi bảng K |
| — | Token trang Accounts: khoá khử trùng `message.id` + `requestId` giữ nguyên trong nhánh → không đếm đôi | đạt | §2.2, §5 |
| — | Typecheck (`skipLibCheck`), peer dependency (`zod` 4, `@anthropic-ai/sdk`, MCP SDK) không xung đột | đạt | §2.2 |
| — | Cache guard (plan 07) sẽ chặn prompt đầu của nhánh lớn một lần | ghi nhận | popup §4.6, §5 |
| — | `web/project-detail/main.ts` đã 172 dòng | ghi nhận | luồng mới ở `turn-branch-launch.ts` |

**Kết luận**: sau 5 điểm trên, plan **không còn blocker trên giấy**. Điều duy nhất chưa kiểm được là phía **Claude Code CLI thật**
(K1, K1b, K2, K3, K5, K6, K7). Không chạy tay được vì cần account thật mà luật 8 cấm đụng; chỉ chạy qua `test/real-claude/` ở
Phase 0. Phase 0 là cổng go / no-go: K1 / K1b đỏ thì dừng trước khi viết dòng code sản phẩm nào.

## 10. Kết quả triển khai (11/11/2026) và chỗ khác dự kiến
### 10.1 Bảng K (Claude Code thật 2.1.322 + SDK 0.3.321, `test/real-claude/turn-branch.real.js`, Haiku, 86 s)
| # | Kết quả |
|---|---|
| K1 | Đạt. Rẽ sau lượt 0 ("nhớ APPLE"), hỏi "Which code words…" → Claude trả **"APPLE"**, không có BANANA |
| K1b | Đạt. Prompt gõ trong nhánh có `parentUuid` = message cuối của nhánh (không phải dòng tiêu đề SDK) |
| K2 | Đạt. Rẽ sau lượt có tool Bash bị ngắt (cửa sổ bị đóng giữa tool) → resume trả lời bình thường |
| K3 | Đạt. Rẽ sau lượt ngay trước `/compact` → resume trả lời bình thường |
| K4 | Đạt ở spike (HOME / USERPROFILE sandbox) và trong test T5 |
| K5 | Đạt (gián tiếp). Mọi dòng của nhánh giữ `entrypoint: "cli"` → picker `/resume` của Claude Code không ẩn nó (luật ẩn theo entrypoint, tài liệu sessions); **chưa** mở picker bằng tay để nhìn |
| K6 | Đạt. Rẽ khi bản gốc đang mở ở cửa sổ khác (`claude agents --json` báo đang chạy): nhánh đúng 2 lượt, bản gốc chỉ được ghi thêm |
| K7 | Đạt ở spike SDK (rewind tổng hợp: `getSessionMessages` đi đúng nhánh, nhánh mới đúng) + test T2. **Không** kiểm bằng rewind thật (`/rewind` cần bàn phím) |
| 0.4 | 123 transcript thật của máy chủ dự án (chỉ cấu trúc, chỉ đọc): luật lá mới đổi số lượt ở **0** file; 1 496 điểm rẽ, 0 điểm ở lượt cuối |

### 10.2 Khác dự kiến (và lý do)
| Plan nói | Đã làm | Lý do |
|---|---|---|
| Luật dependency-cruiser `agent-sdk-only-in-worker` | Guard trong `test/unit/project/project-guardrails.test.ts` (có test chứng minh đỏ với mọi dạng import) | dependency-cruiser loại mọi dependency vào `node_modules` (`exclude`): luật không bao giờ đỏ (đã thử, xanh trên file vi phạm) |
| `tool_version` = version Claude Code "lúc đó" (từ probe) | = version Claude Code đã ghi bản gốc (`cc_version` của index) | không phải chạy thêm `claude --version` mỗi lần rẽ; vẫn là số thật |
| Test K Phase 0 gọi SDK trực tiếp, trước khi viết code | Viết ACL (bộ đọc điểm rẽ + `SdkTurnBrancher`) trước, test K chạy **đúng code sản phẩm** | bằng chứng mạnh hơn: cổng K1 kiểm cả luật chọn điểm của dashboard |
| Mockup `mockups/turn-branch-v1.html` trước UI | Không làm mockup; UI dùng nguyên các mẫu có sẵn (`.btn ghost sm`, `.modal` như `running-dialog`), duyệt bằng ảnh thật 4 khổ | thay đổi nhỏ trong trang có sẵn (một nút + một popup), không phải trang mới / redesign. **Chủ dự án xem ảnh trong báo cáo** |
| Cặp version đã kiểm 2.1.321 | 2.1.322 | Claude Code tự nâng trong lúc làm; test K chạy với 2.1.322 |
| — | Thêm `session-owner`, `tools-used` vào danh sách "biết, bỏ qua" | dòng mới của 2.1.322 (không uuid, sổ sách) thấy trong fixture; không thêm thì doctor báo nhầm "đổi định dạng" |
| — | id dòng trong transcript giả của UI test thành dạng UUID (`lineId`) | điểm rẽ được kiểm là UUID trước khi tới worker |
