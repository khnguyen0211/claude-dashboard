# Handoff — Conversations, Phase 1 xong · 2026-10-20 23:51

> Dành cho agent tiếp theo. Đọc hết file này, rồi `AGENTS.md`, `README.md`, `plans/05-conversations-implementation.md`
> (§0.3, §2, §2.4, §12), `docs/decisions.md` #47–51. Handoff trước: `handoffs/2026-10-20_1143-project-management.md`.
> Commit cuối: `9e09839` trên `master` (chưa push). Working tree sạch. `npm run check` xanh: 346 test unit/API + 38 test UI.

## 0. Cập nhật 21/10/2026: luật mới cho MỌI feature (đọc trước khi làm Phase 2 hay Harness)
Chủ dự án yêu cầu và không muốn nhắc lại (quyết định 52):
- **`AGENTS.md` luật 11**, chi tiết ở `docs/claude-code-integration.md`:
  - (a) Dựa trên thứ Claude Code có tài liệu trước. Thứ nội bộ chỉ để hiển thị, nằm sau ACL, xuống cấp êm, đọc qua bộ đọc có phiên bản.
  - (b) **Làm giống Claude Code**, không cơ chế song song. Plan có bảng "Claude Code làm gì → dashboard làm gì".
  - Máy kiểm: `test/unit/project/claude-code-boundary.test.ts`. Từ vựng của Claude Code mà nằm ngoài `src/infrastructure/claude-code/` thì test đỏ.
- **`AGENTS.md` luật 12**, chi tiết ở `docs/feature-workflow.md`:
  - Mỗi việc một cách làm (bảng mẫu §2).
  - Plan có **ma trận hành vi ↔ test**. Plan 05 §11.1 đã có ma trận: dòng Phase 1 "có", dòng Phase 2 "chưa", điền khi làm.
  - Tự review theo checklist §3 trước khi báo xong.
- `.claude/rules/feature-workflow.md` tự nạp khi đụng plan / code / test.

## 1. Đang ở đâu
- Feature: **Conversations của một project**, theo `plans/05-conversations-implementation.md` (bản 2), chia **2 phase**, chủ dự án
  review cuối mỗi phase.
  - **Phase 1 — Xem (bước 0–5): XONG**, chờ chủ dự án review.
  - **Phase 2 — Đọc và mở (bước 6–8): CHƯA LÀM**. Gồm: đọc lượt, Tiếp tục / Bản sao / popup đang chạy, picker dùng index, số conversation trên thẻ, đo hiệu năng.
- Nguyên tắc gốc của feature (chủ dự án nhấn mạnh): **làm giống Claude Code, bám cơ chế của Claude Code, không tự sáng tạo**.
  Dashboard chỉ thêm thứ Claude Code không có: ★, ẩn, tìm không dấu, xem nhanh, mở bằng một cú bấm.
- Chủ dự án muốn: **mỗi feature xong phải đạt đủ** (đúng plan / vision, test thật, bám Claude Code, code đúng convention /
  architecture), **không chỉ "UI chạy được"**. Trước khi báo xong: tự review theo các tiêu chí này. Lần này review đã tìm ra 3
  lỗi (xem §5, commit `9e09839`).

## 2. Luật bắt buộc (đầy đủ: `AGENTS.md`, `.claude/rules/`)
- Trả lời tiếng Việt, ngắn, dùng bảng, câu hỏi mở để cuối. Chỉ nhánh `master`, không push; commit mỗi đợt việc khi `npm run check`
  xanh (Conventional Commits tiếng Anh; thay đổi trong `.claude/` không dùng `chore` / `docs`).
- Khi sửa: chạy test liên quan; `npm run check` đầy đủ **một lần trước commit**. Bug: **test đỏ trước**. Không nới test / luật layout.
- UI: kịch bản ở 4 khổ, **xem ảnh** `test-output/ui/` (cả sáng / tối), checklist `docs/design-guidelines.md` §7.
- **Không đụng dữ liệu thật**: server thật ở port 4317; chạy tay thì dùng sandbox (`CAD_HOME`, `CAD_DATA_DIR`, `CAD_ACCOUNTS_FILE`)
  và port khác.
- **Luật 5 / ACL**: mọi hiểu biết về file / định dạng / cờ của Claude Code chỉ nằm trong `src/infrastructure/claude-code/`.
  Domain và DB **không** chứa chuỗi nào của Claude Code (đã sửa ở review: `entrypoint` → `SessionOrigin`).
- Mỗi file < 200 dòng (test đếm `split('\n').length`). **`src/composition/app-services.ts` đang ở 199**: wiring mới đặt ở
  `src/composition/conversation-services.ts`.
- Nội dung có dấu `\` thì dùng tool Edit / Write, **không heredoc / `node -e` / sed** (đã hỏng 2 lần trong phiên này).

## 3. Claude Code: điều đã kiểm (chi tiết `plans/05` §2, §2.4)
| Tầng | Nội dung | Dùng cho |
|---|---|---|
| A — có tài liệu | `~/.claude/projects/<slug>/<sid>.jsonl`; slug = đường dẫn, ký tự không phải chữ / số thành `-`, > 200 ký tự thì cắt + hash; xoá sau `cleanupPeriodDays`; `--resume <id>`, `--fork-session`, `--session-id`; `claude agents --json` | Quyết định **mở được** hay không |
| B — nội bộ, đổi theo version | Mọi thứ trong dòng: `type`, `ai-title`, `entrypoint`, `origin`, `relocated`… | **Chỉ để hiển thị**; hỏng thì `unreadable`, vẫn Tiếp tục được |

Đã kiểm bằng Claude thật 2.1.304 (`test/real-claude/transcript-contract.real.js`, xanh):

| Hành vi | Kết quả |
|---|---|
| `--resume` | ghi tiếp cùng file, cùng id |
| `-p` | `entrypoint: "sdk-cli"` (bị ẩn) |
| fork với `--session-id` | file mới mang đúng id truyền vào |
| `/clear`, `/branch` | tạo file mới; `/branch` ghi thêm `forkedFrom` |
| `/cd` | **chuyển** file sang thư mục slug mới, có dòng `relocated` |
| compact | có `logicalParentUuid` |
| session nền | `kind: "background"`; resume kèm cờ của ta khi nó đang chạy thì bị từ chối |
| session chỉ chạy lệnh local | **không có transcript** |

## 4. Đã làm (commit)
| Commit | Nội dung |
|---|---|
| `891d418`, `609e562` | Plan 05 bản 2 (nghiên cứu cơ chế Claude Code, quyết định 47–51) và chia 2 phase |
| `e9e8e45` | Bước 0 (fixture + bảng K, test hợp đồng với Claude thật) · domain · ACL đọc transcript · migration v3 · indexer · queries · ★ / ẩn · API · fix `claudeEnvFor` |
| `32bf53a` | Trang project v4 (tab Conversations / Source / Harness trong URL, khung 1200px `[data-wide]`, luật layout chứng minh đỏ) · probe định dạng trong `doctor` · fix "Ẩn làm mất ★" · docs |
| `9e09839` | Sửa sau review: không còn giá trị Claude Code nào lọt qua ACL · `reader_version` (migration v4) · probe chỉ đọc 512 KB cuối · test ERD đọc schema thật · sửa race trong test UI |

## 5. Thiết kế đã chốt / đổi so với plan ban đầu (đều đã ghi vào plan 05)
| Điểm | Vì sao |
|---|---|
| `firstCwd` → **`homeCwd`**: nơi Claude Code cất session; dòng `relocated` đặt lại | `/cd` chuyển transcript (K13) |
| `entrypoint` → **`SessionOrigin`** (`terminal` / `script` / `vscode` / `desktop` / `other`), ánh xạ ở `session-origin.ts` | Luật 5: domain / DB không biết giá trị của Claude Code |
| **`READER_VERSION`** (`transcript-line-parser.ts`) + cột `reader_version` | Sửa parser mà không tăng số này thì cache giữ mãi kết quả cũ. **Mỗi lần sửa parser phải tăng.** |
| Token: cùng key liên tiếp thì dòng sau **thay** dòng trước (giống `TranscriptUsageReader`); vắt qua 2 lần đọc thì trừ cũ / cộng mới (`lastUsage`) | Đọc tăng dần = đọc một lần (có test thuộc tính) |
| Ẩn `-p` / SDK / mở đầu bằng `/loop`; tiêu đề: tên đặt > tiêu đề AI > tóm tắt > prompt đầu | Quyết định 48, đúng tài liệu `/resume` |
| Transcript bị Claude Code xoá thì xoá luôn dòng index **và** ★ / ẩn | Quyết định 49 |
| Một store cho cả trang (`DetailStore` chứa tab, cây / file, conversations) | Luật frontend |
| Harness mở thư mục tại chỗ, dùng chung `file-view` với Source (mockup để danh sách file ở khung phải) | Ít code; **chờ chủ dự án duyệt** |
| Lỗi `CONVERSATION_ACTION_NOT_ALLOWED` riêng (không dùng chung `ACTION_NOT_ALLOWED`) | Câu tiếng Việt của mã chung nói về "account" |

## 6. Bản đồ code (mới)
- `src/domain/conversation/`
  - `transcript-fact.ts`: `TranscriptFact`, `SessionOrigin`.
  - `conversation-summary.ts`, `fold-facts.ts`: gộp dữ kiện thuần, tăng dần; `searchText`, `normalizeSearch`.
  - `conversation-rules.ts`: tiêu đề, `isListed`.
  - `conversation-policy.ts`: state, `allowedActions`.
  - `excerpt.ts`.
- `src/application/`
  - `ports/`: `transcript-store.ts`, `conversation-index.ts`, `conversation-marks.ts`, `running-sessions.ts`, `launch-log.ts` (+ `lastBySession`).
  - `conversations/`: `conversation-indexer.ts` (single-flight, tiến độ, đọc lại khi đổi file / chuyển chỗ / đổi bộ đọc, xoá theo Claude Code), `conversation-queries.ts` (`list` tự khởi động refresh nền; `get`), `mark-conversation.ts`, `conversation-view.ts`.
- `src/infrastructure/claude-code/conversations/`
  - `transcript-file-list.ts`, `transcript-incremental-reader.ts`.
  - `transcript-line-parser.ts` + `transcript-line-types.json` (loại dòng là **dữ liệu**).
  - `session-origin.ts`, `fs-transcript-store.ts`, `transcript-structure-probe.ts`.
  - Ở thư mục cha `claude-code/`: `cached-running-sessions.ts`; `compatibility-probe.ts` nhận thêm `projectsDir`.
- `src/infrastructure/persistence/sqlite/`
  - `migrations.ts`: v3 bảng `conversations` + `conversation_marks`; v4 `started_from` + `reader_version`.
  - `sqlite-conversation-index.ts`, `sqlite-conversation-marks.ts`.
- `src/interfaces/http/controllers/conversation-routes.ts`, `src/composition/conversation-services.ts`.
- `web/project-detail/`
  - `main.ts`, `page-tabs.ts` (thuần), `detail-store.ts`, `detail-data.ts` (+ `reveal`, lưu `claude`).
  - `components/project-side-head.ts` (thay `project-header.ts` đã xoá).
  - `conversations/`: `conversations-data.ts`, `conversation-row-view.ts` (thuần), `components/conversation-list.ts`, `components/conversation-pane.ts`.
  - `harness/`: `harness-rows.ts` (thuần), `components/harness-list.ts`.
- CSS: `dashboard/project-detail.css` (khung + Source), `dashboard/project-conversations.css`.
- DB review: `database/erd.html` / `erd.sql` (v4). Test ERD giờ đọc **schema thật** từ DB tạm.

## 7. API
| Method · Route | Vào | Ra |
|---|---|---|
| `GET /api/projects/:id/conversations` | `q` (`ẩn:` / `an:` ở đầu = đã ẩn), `starred=1`, `running=1` | `{ items: ConversationView[], indexing: {done,total} \| null }` |
| `POST /api/projects/:id/conversations/:sid/mark` | `{ starred?, hidden? }` (trường không gửi thì giữ nguyên) | `ConversationView` |

Lỗi: `PROJECT_NOT_FOUND` 404, `WORK_DIR_NOT_FOUND`, `CONVERSATION_NOT_FOUND` 404 (gồm sid của project khác, session `-p`, sid lạ), `CONVERSATION_ACTION_NOT_ALLOWED` 409, `INVALID_REQUEST` 400.

## 8. Test
| Loại | Ở đâu | Ghi chú |
|---|---|---|
| Unit | `test/unit/domain/conversation-summary.test.ts`, `persistence/conversation-stores.test.ts` (+ migration v4 trên file v3), `application/conversations.test.ts`, `claude-code/transcript-*.test.ts`, `web/conversation-row-view.test.ts`, `web/harness-rows.test.ts` | Fake ở `test/support/conversation-fakes.ts` |
| Characterization | `test/characterization/conversations.test.js` | Chạy qua composition root thật, trên fixture thật |
| UI | `test/ui/project-conversations.ui.js` (danh sách, tìm, đang đọc, trống, Harness, bấm thật, tab trong URL, **luật `[data-wide]` đỏ trước**), `project-detail.ui.js` (Source ở `?tab=source`) | Ảnh `conv-*`, `conv-light-*`, `harness-*`, `detail-*` |
| Claude thật (tốn vài cent) | `node --test test/real-claude/transcript-contract.real.js` | Thêm `CAD_WRITE_FIXTURES=1` để sinh lại fixture vào `test/fixtures/claude-code/<version>/`; **luôn qua `fixture-sanitizer.js`**, grep tên user và `@` trước khi commit |

## 9. Bẫy đã gặp (đừng lặp lại)
| Bẫy | Cách tránh |
|---|---|
| Claude tương tác trong thư mục chưa trust: kẹt ở hộp thoại trust | Thư mục tạm của test thật đặt ở `claude-custom/.tmp-cad-transcript-fixtures` (đã trust, nằm ngoài repo) |
| Thư mục tạm nằm **trong** repo: `CLAUDE.md` import `AGENTS.md` bị coi là "external", Claude hỏi | Như trên: ra ngoài repo |
| Mở `claude` từ trong một session Claude Code: biến `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_CODE_SESSION_ID`… làm session mới **không ghi transcript** | Đã sửa trong `claudeEnvFor`. Claude Code thêm biến mới thì bổ sung danh sách đó |
| `claude --bg` in **mã ngắn 8 ký tự**, không phải UUID | Lấy sid đầy đủ từ `claude agents --json`; luôn `claude stop` trong `finally` |
| Transcript thô chứa system prompt, memory, email của chủ máy | Bắt buộc qua `fixture-sanitizer.js` |
| Chụp màn hình để gỡ lỗi từng vô tình chụp cả trình duyệt của chủ máy | Chỉ chụp riêng cửa sổ terminal (`GetWindowRect`), xoá ảnh ngay |
| Windows `EPERM` khi xoá thư mục còn file đang mở (indexer nền, DB chưa đóng) | `rmSync` có `maxRetries`; đóng DB trước khi xoá thư mục |
| Test UI bấm dòng ngay sau khi đổi bộ lọc: cú bấm rơi vào dòng khác lúc danh sách vẽ lại | Chờ danh sách mới xong rồi mới bấm |
| `.page` là flex column: khối `[data-wide]` rộng hơn cột làm luật 5 (tràn) báo đỏ | Luật 5 chỉ chấp nhận phần tràn mà chính khối `data-wide` gây ra |
| Sửa parser mà quên tăng `READER_VERSION` | Transcript cũ không được đọc lại. **Bắt buộc tăng** |

## 10. Còn dở / nợ / điểm nên soi
1. **Phase 2 chưa làm**. Khung phải Conversations đang có dòng chữ tạm "Đọc lại các lượt và Tiếp tục / Bản sao: plan 05, Phase 2." (`conversation-pane.ts`), **bỏ khi làm Phase 2**. Nút "▶ Tiếp tục" của v3 tạm không còn trên trang project (thẻ ở trang Projects vẫn có).
2. Picker "Tiếp tục" (thẻ project, Ctrl K) vẫn **đọc file** (`pickLatestConversation`); Phase 2 bước 7.2 mới chuyển sang index + refresh.
3. Số conversation trên **thẻ** project (plan bước 4.2) dời sang Phase 2.
4. `/cd` sang thư mục của **project khác**: lần quét đầu xoá dòng cũ cùng ★ / ẩn, project kia đọc lại từ đầu, nên ★ / ẩn bị mất (hiếm, chưa xử lý).
5. Dòng "(không có prompt)" từ transcript cũ chỉ chạy lệnh local: đang hiện mờ, **chờ chủ dự án chọn** giữ hay ẩn.
6. `/loop` chưa có fixture thật (luật ẩn dựa trên tài liệu + parser nhận `/loop` là lệnh). Rewind không tự động hoá được (cần bàn phím): hình dạng đo trên transcript thật; Phase 2 đọc theo `parentUuid` / `last-prompt.leafUuid`.
7. `ConversationQueries.list` có tác dụng phụ (khởi động refresh nền), đã ghi rõ trong comment; Phase 2 có thể tách nếu cần.
8. `cwdRel` cắt `homeCwd` theo độ dài key của project (giả định cùng chuẩn hoá đường dẫn).
9. `CachedRunningSessions` gọi `claude agents --json` tối đa mỗi 5 s khi tab mở (≈ 0,3–1 s mỗi lần).
10. Chưa có reviewer độc lập: chủ dự án có thể chạy `/code-review` trên các commit `e9e8e45..9e09839`.

## 11. Việc tiếp theo (Phase 2, `plans/05` §12 bước 6–8)
1. Chờ chủ dự án review Phase 1 (`restart.bat` + Ctrl Shift R; migration v3 / v4 tự chạy, index chạy nền khoảng 1 s); sửa theo feedback.
2. Bước 6: `transcript-active-chain.ts` (chuỗi `parentUuid` từ lá cuối, qua compact bằng `logicalParentUuid`), `transcript-turn-reader.ts`, `foldTurns`, route `GET …/conversations/:sid`, khung lượt.
3. Bước 7: `LaunchProject` resume / fork (`--fork-session --session-id`), `ifRunning`, `cwd` = `homeCwd` (mất thì gốc project), `CONVERSATION_RUNNING` / `CONVERSATION_RUNNING_BACKGROUND`; picker dùng index; popup đang chạy (2 biến thể); kiểm với Claude thật.
4. Bước 8: đo hiệu năng §10, checklist §7, docs, số trên thẻ.

## 12. Câu hỏi đang mở cho chủ dự án
1. Dòng "(không có prompt)": giữ hiện mờ hay ẩn?
2. Harness: mở thư mục tại chỗ như hiện tại có được không, hay làm đúng mockup?
3. Review xong Phase 1 thì bắt đầu Phase 2?
