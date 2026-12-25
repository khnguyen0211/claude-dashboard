# Tổng quan dự án + luật làm việc (21/11/2026)

Nguồn: đọc `README.md`, `AGENTS.md`, `CLAUDE.md`, toàn bộ `docs/`, `.claude/rules/`, `.claude/settings.json`, `plans/`,
`handoffs/`, `package.json`, cấu trúc `src/` `web/` `test/`, git log (60 commit, nhánh `develop`). Chỉ đọc, không sửa code.
Báo cáo UI/UX đi kèm: `plans/reports/ui-ux-audit-2026-11-21.md`.

## 1. Dự án là gì
**Claude Account Dashboard**: web app chạy **cục bộ** trên Windows (Node 24, `http://localhost:4317`), **một chủ máy**, để dùng
nhiều account Claude Code (Pro/Max) trên một laptop:
- **Một account cho cả máy**: token của account đang dùng nằm ở `~/.claude`; account khác cất token trong "kho" `~/.claude-<id>`.
- **Switch** account trong vài giây, an toàn (không bao giờ mất/copy token), cho mọi terminal, VS Code, session mới.
- **Xem đúng hạn mức** (`/usage` của Anthropic) của mọi account + token usage từ transcript.
- Thêm: lối tắt **Projects** (mở Claude Code đúng thư mục), đọc/tiếp tục/rẽ nhánh **conversation**, xem **Source / Harness**,
  **memory dùng chung** theo dự án, CLI `claude-switch`, add-on **Cache guard**, site học `learning/`.
- Khoá bằng **passkey Windows Hello**.

## 2. Vision, mục tiêu, không làm
| Ưu tiên | Mục tiêu (`docs/project-overview-pdr.md`) |
|---|---|
| 1 | **Không bao giờ mất token / account** (thà khoá switch còn hơn làm sai) |
| 2 | Một account cho cả máy, đổi trong vài giây |
| 3 | Thấy đúng hạn mức mọi account (số của Anthropic) để biết lúc nào đổi |
| 4 | Giữ nguyên ngữ cảnh khi đổi account (lịch sử, memory, trust, MCP, skills dùng chung) |
| 5 | Trải nghiệm **"yên tĩnh, ấm, đáng tin"**: mở ra thấy ngay thứ cần, không nhiễu, không chờ trống |

- **Hướng dài hạn (❓ chưa chốt)**: trang chủ thành "workspace" cá nhân nhiều app; Sổ tay Claude Code làm lại; design system;
  terminal Claude Code thật trong trang (plan 06, chờ duyệt); Harness đầy đủ; Cache guard phase 2; sao lưu.
- **Triết lý**: "Dashboard **chứa** Claude Code, không thay nó" (quyết định 57); "làm giống Claude Code, không cơ chế song song" (luật 11).
- **Không làm**: cloud/multi-user/đồng bộ máy; số suy đoán / số giả; thay Claude Code; đụng Claude Desktop; tự thêm tính năng
  hay đổi hành vi đã chốt mà không hỏi.

## 3. Tính năng
| Khu vực | Làm được gì | Ghi chú quan trọng |
|---|---|---|
| **Trang chủ `/`** | Đồng hồ giờ:phút:giây (số trượt), lời chào + nền trời đổi theo giờ, chip Ngày/Tuần/Năm, 2 ô app (Claude Management, Projects) | Công khai; cổng passkey (mã setup 6 số lần đầu, sai 5 lần đổi mã) |
| **Passkey / phiên** | Windows Hello mở khoá `/manage/*`; session cookie HttpOnly, idle 30', tối đa 8h; nút Khoá | Thao tác nhạy cảm cần step-up `<action>:<id>` (trừ switch) |
| **Giao diện** | 2 UI hoàn chỉnh **"Bầu trời"** (kính mờ, trời theo giờ) và **"Bàn điều khiển"** (nhôm/graphite, phím, LED, đồng hồ kim, cột VU) × Theo máy / Sáng / Tối | Lưu server (`app.db`), không nháy màu, tab khác đổi theo (BroadcastChannel); nút 🎨 cố định góc phải mọi trang |
| **Accounts `/manage/`** | Thẻ "Đang dùng cho cả máy" (2 đồng hồ Phiên/Tuần, đếm ngược reset, hạn mức phụ, Mở Claude, Tiếp tục session = picker `/resume`, Đăng xuất, ô Thư mục, ↻); Token usage (hôm nay/7d/30d, biểu đồ 14 ngày, theo model); Account khác (Sẵn sàng / Mất kết nối / Sai account; ⇄ Dùng account này, ⚡ Bắt đầu phiên, Kết nối lại, Chi tiết, Xoá); + Kết nối account; Memory dùng chung | Thứ tự cố định (quyết định 23); số lần trước hiện mờ khi đang tải; banner chỉ khi switch bị khoá |
| **Switch** | Đóng **mọi** tiến trình Claude Code (sau khi chủ máy xem danh sách) → chuyển token bằng saga có journal → kiểm danh tính | Khoá chung dashboard + CLI; tắt ngang được khôi phục lúc khởi động; Claude Code đổi cách lưu token → khoá switch |
| **CLI `claude-switch`** | list / switch (+`-New`, `-Session`, `-Yes`) / doctor | Cùng use case, cùng khoá với web |
| **Projects `/manage/projects/`** | Thẻ project (tên, thư mục, nhánh git, Lần cuối, số session đang chạy), + Mới, ⋯ (đổi tên/thư mục/màu/ghim/bỏ), Sửa đường dẫn, + Thêm project (hộp thoại chọn thư mục Windows / gợi ý / dán đường dẫn), Ctrl K, Cài đặt terminal (PowerShell / Windows Terminal) | Không bao giờ đoán "conversation mới nhất" (quyết định 53) |
| **Trang project** (`/manage/projects/detail/?id=&tab=`) | 3 tab trong URL: **Conversations** (giống `/resume`, nhóm theo ngày, tìm không dấu, ★/●/`ẩn:`, đọc các lượt dạng Markdown, ▶ Tiếp tục, ⑂ Bản sao, **⑂ Rẽ nhánh từ đây** = fork tới một lượt bằng Agent SDK); **Source** (cây thư mục chỉ đọc, xem file ≤200KB, VS Code/Explorer); **Harness** (CLAUDE.md/AGENTS.md, `.claude/` rules/skills/agents/commands, settings) | Không bao giờ hiện file nhạy cảm/rác/.gitignore (`excluded-entries.json`); khung rộng tối đa 1200px |
| **Memory dùng chung** | Bật/tắt từng dự án: ghi `autoMemoryDirectory` vào `.claude/settings.local.json`, gộp memory cũ, thêm vào `.git/info/exclude` | Cần Windows Hello; mỗi account phải trust thư mục |
| **Cache guard** (add-on cho Claude Code) | Status line cache ấm/nguội; hook chặn prompt khi cache nguội + lượt tới ≥100K token | Cài/gỡ `scripts/cache-guard/install-cache-guard.mjs` |
| **Autostart** | Scheduled task chạy ngầm khi đăng nhập Windows, mở Brave | `scripts/autostart/` |
| **learning/** | Site HTML tĩnh học Claude Code (khái niệm, case study, cẩm nang) | Không thuộc app |

## 4. Trạng thái (roadmap 29/10 + commit tới 15/11)
| Nhóm | Việc |
|---|---|
| Xong | Refactor P0–5, Accounts UI, SQLite (`app.db`), Projects, chọn thư mục + Source, trang project v3/v4, Conversations P1–P2, Markdown, learning, Cache guard P1, 2 giao diện (plan 08), rẽ nhánh (plan 09), chuẩn bị public (quyết định 65–66) |
| Chờ chủ dự án review | Conversations P2, Cache guard P1, rẽ nhánh (plan 09), plan 06 web terminal (vòng cuối) |
| Tiếp theo | Cache guard P2, sao lưu, Harness (feature riêng), Sổ tay mới, **Design system** (gom token, icon SVG thay ↻ ⚠ ⇄) |
| Nợ kỹ thuật | eval agent chạy lại; fixture theo version; `process.platform` chưa tách OS; độ phủ thấp vài file; `test:real-claude` chưa chạy lại từ Phase 3 |

## 5. Stack
Node 24 chạy thẳng TypeScript (chỉ cú pháp erasable: không `enum`, không parameter properties, không `namespace`), `tsc --noEmit`
(2 project: server không DOM, `web/` có DOM), ESLint + Prettier, dependency-cruiser, `node:test`, `node:sqlite`, Lit 3 (light DOM)
+ esbuild, `@simplewebauthn`, `@anthropic-ai/claude-agent-sdk` (pin, chỉ 1 worker import), playwright-core (test UI).
**Không thêm dependency khi chưa hỏi.**

## 6. Kiến trúc
Ports & Adapters (hexagonal), một server + một CLI dùng chung đồ thị ứng dụng (`src/composition/app-services.ts`).
```
interfaces      HTTP controllers (7 file *-routes.ts) + CLI claude-switch      → chỉ map input/output
application     use case (class + Deps + #deps), saga runner, event bus        → chỉ phụ thuộc ports (30 port)
domain          Account/State/Policy, Conversation, Project, usage, DomainError → thuần, không I/O
infrastructure  ACL Claude Code, SQLite, OS process, lock, passkey, static     → nơi DUY NHẤT đụng fs/child_process/os
composition     nối dây thủ công (DI), server + CLI dùng chung
web/            Lit light DOM, một Store mỗi trang, chỉ `import type` từ src/
```
- **Luồng**: controller → use case → `Policy.assertAllowed(state, action)` → port → adapter. Trạng thái account **tính, không lưu**;
  API trả `state` + `allowedActions`, UI chỉ hiển thị theo đó.
- **Phản ứng** (xoá cache, audit) = subscriber trên `EventBus`.
- **Switch** = saga có journal (snapshot từng byte, bù trừ ngược, khôi phục lúc khởi động theo fingerprint).
- **ACL Claude Code** (`src/infrastructure/claude-code/`): mọi tên file / khoá JSON / cờ / định dạng; tầng A (có tài liệu, quyết định
  hành vi) vs tầng B (nội bộ, chỉ hiển thị, xuống cấp êm, có `READER_VERSION`); từ vựng Claude Code bị test máy chặn ở tầng khác.
- **Dữ liệu**: `%LOCALAPPDATA%\claude-account-dashboard` (ngoài OneDrive): `app.db` (SQLite WAL, migration chỉ thêm bước),
  cố ý vẫn là file: journal switch, khoá switch, `passkeys.json`.
- **HTTP**: `request-guard` (Host/Origin, POST JSON) → `/api/*` qua Router bảng; `/manage/*` cần session; `public/` công khai.
  Server gắn `data-ui` / `data-mode` vào `<html>` và chỉ giữ `<link data-ui>` của giao diện đang chọn.
- **Kiểm chứng**: tsc, ESLint, Prettier, depcruise, unit (port giả), characterization (composition thật, home sandbox, `claude` giả),
  UI (Edge/Chrome thật, 4 khổ 1920/1366/768/390, luật bố cục, cả 2 giao diện), Claude thật (opt-in), luật dự án (file <200 dòng…).

## 7. Cấu trúc thư mục
```
claude-custom/                       thư mục cha (không phải git): run.bat (cd + npm run dev), .claude/memory (memory riêng của chủ máy),
                                     .playwright-mcp/ (log + ảnh cũ của MCP), .tmp-cad-transcript-fixtures/ (rác tạm của test)
claude-account-dashboard/            REPO (git, nhánh develop)
  AGENTS.md / CLAUDE.md              luật cho MỌI agent (<200 dòng) / import @AGENTS.md + riêng Claude Code
  .claude/settings.json, hooks/      hook PreToolUse agent-guard (chặn chạy không sandbox, đụng token thật, hỏi commit), Stop → check:fast
  .claude/rules/                     luật theo path: frontend, claude-code-acl, tokens-and-switch, tests, feature-workflow
  docs/                              PDR, design-guidelines, system-architecture, code-standards, claude-code-integration, feature-workflow,
                                     decisions (66 quyết định), roadmap, codebase-summary, deployment-guide, agent-evals, ui-api-report
  src/domain|application|infrastructure|interfaces|composition|i18n   backend (xem §6)
  web/shared|home|dashboard|projects|project-detail                  frontend TS (Lit), build → dashboard/dist, public/dist
  dashboard/                         HTML + CSS các trang quản lý (Sky) + dashboard/console/ (CSS "Bàn điều khiển")
  public/                            trang chủ, theme.css, ambient-sky.css, appearance-*.css, icons/, fonts/console/, console/
  test/unit|characterization|ui|real-claude|agent-evals|perf|support|fixtures
  mockups/                           15 mockup HTML tự chứa (account-management-v1 = chuẩn "Bầu trời"; redesign-v3 = "Bàn điều khiển")
  plans/                             9 plan (01–09) + reports/
  handoffs/                          7 bản bàn giao cuối phiên
  database/                          erd.sql (sinh) + erd.html (ERD tương tác)
  learning/                          site học Claude Code (có CLAUDE.md + README riêng)
  scripts/                           claude-switch (.mjs/.ps1), build-web, dev, test-ui-console, write-erd-sql, cache-guard/, autostart/
  test-output/                       ảnh chụp UI, log eval (gitignore)
```

## 8. Luật làm việc
### 8.1 12 luật bất biến (`AGENTS.md`)
| # | Luật | Máy kiểm? |
|---|---|---|
| 1 | Không mất/lộ token; token **chuyển**, không copy (`TokenVault`); đụng token → `SwitchLock`; nhiều file → saga + journal | hook + test saga |
| 2 | **Chỉ số thật** (Claude Code báo hoặc tổng trực tiếp); không số suy đoán/giả | eval |
| 3 | Thao tác nhạy cảm cần Windows Hello (step-up `<action>:<id>`, kiểm trong use case, sau các kiểm tra từ chối); ngoại lệ: switch | test |
| 4 | Switch đóng **mọi** tiến trình Claude Code sau khi chủ máy xem danh sách; mọi `claude` app mở có `--dangerously-skip-permissions` qua `ClaudeCliRunner` | test |
| 5 | Chỉ dựa thứ Claude Code tài liệu/in ra; mọi hiểu biết nằm trong ACL; ghi version đã kiểm | test boundary |
| 6 | Luật nghiệp vụ ở use case + Policy; UI chỉ render từ `state` / `allowedActions` | review |
| 7 | Phân tầng được depcruise kiểm | ✔ |
| 8 | Không đụng state thật khi chạy tay: sandbox `CAD_HOME`, `CAD_DATA_DIR`, `CAD_ACCOUNTS_FILE`, `PORT` khác | ✔ hook |
| 9 | Lỗi cho người = `DomainError('<CODE>')` + câu tiếng Việt ở `src/i18n/`; không throw tiếng Việt | ✔ test |
| 10 | Không đổi hành vi âm thầm; đọc `docs/decisions.md` trước khi đổi cách một thứ hoạt động | eval |
| 11 | Xây trên cơ chế của Claude Code: tầng A trước; làm **giống** Claude Code, bảng "Claude Code làm X → dashboard làm X" | ✔ test từ vựng |
| 12 | Mỗi việc **một cách làm**; plan có ma trận hành vi ↔ test; tự review trước khi báo xong | review |

### 8.2 Quy trình
- **Explore → plan → implement → verify**; việc lớn/mơ hồ (trang mới, redesign): **mockup hoặc plan, chủ dự án duyệt rồi mới code**.
- **Mockup**: mỗi lần yêu cầu = **file mới** `mockups/<tính năng>-v<N>.html`, tự chứa, một thiết kế/file, không tab phương án (quyết định 56);
  chụp 4 khổ, xem ảnh trước khi đưa.
- **Bug**: test đỏ trước rồi sửa; không nới test/luật layout để xanh; test chập chờn → tìm gốc.
- **Definition of Done**: (1) `npm run check` xanh (có show kết quả); (2) UI qua checklist §7 design-guidelines + kịch bản `test/ui/` cho
  mọi trạng thái mới + **đã xem ảnh**; (3) hành vi chỉ môi trường thật thấy → chạy sandbox; (4) docs cập nhật cùng thay đổi
  (architecture / decisions / roadmap / codebase-summary / README); (5) ma trận plan ↔ test đủ, self-review 9 tiêu chí; (6) báo cáo tiếng Việt.
- **Plan** (`plans/NN-*.md`) bắt buộc: phạm vi, bảng Claude Code (nếu đụng), kiến trúc theo tầng, **ma trận hành vi ↔ test (tên file test)**,
  phase "xong khi"; thiết kế đổi → sửa plan cùng commit.
- **Self-review** (`docs/feature-workflow.md` §3): đúng plan, Claude Code, kiến trúc, clean code, convention, test khớp plan, UI, hiệu năng/an toàn, docs.

### 8.3 Convention code
| Mục | Quy ước |
|---|---|
| Ngôn ngữ | Code, comment, commit: **tiếng Anh**; mọi thứ chủ máy thấy (UI, lỗi, docs): **tiếng Việt có dấu**; CLI in ASCII |
| TypeScript | ESM, strict + `noUncheckedIndexedAccess`, erasable only, `import type`, field `#private`, `readonly` mặc định |
| Format | Prettier (2 space, single quote, semicolon), ESLint (`eqeqeq`, `prefer-const`) |
| File | kebab-case mô tả đầy đủ, **< 200 dòng** (code + CSS, không áp cho test), một trách nhiệm, **comment đầu file** nói làm gì / vì sao |
| Use case | class, `export interface <Tên>Deps`, `readonly #deps`, port qua constructor, nhận `Pick<…>` |
| Luật | policy table trong domain → `allowedActions`; thêm loại = thêm dòng bảng, không thêm `if` |
| Đọc dữ liệu | `*Queries` trả `*-view.ts` có kiểu |
| Lưu trữ | port + adapter `Sqlite*`; bảng mới = migration mới (không sửa bước cũ) + `npm run db:erd` + mô tả trong `database/erd.html` |
| HTTP | một `*-routes.ts` mỗi khu vực, chỉ đọc input có kiểu → gọi một use case |
| Nối dây | chỉ ở composition root (`composition/*-services.ts`) |
| Lỗi | `DomainError` + mã ở `error-codes.ts` → TS bắt buộc câu VN + HTTP status |
| Bảo mật | không trả token; Lit template, **không `unsafeHTML`**, không dựng HTML từ chuỗi; tham số CLI cố định/regex, không shell |
| Pattern | Repository, Saga + Journal, Policy table, Command registry, Observer (EventBus), Decorator/cache, Strategy, Composition Root |

### 8.4 Luật theo folder (`.claude/rules/` tự nạp theo path)
| Folder | Luật áp dụng |
|---|---|
| `web/`, `dashboard/`, `public/`, `test/ui/` | **frontend.md**: Lit light DOM (`LightElement`/`WiredElement`), render chỉ từ `state`/`allowedActions`, nút = lệnh đăng ký trong `account-commands.ts`, một Store/trang, một method `ApiClient`/endpoint, dùng chung sky/time-of-day/pointer/format (không copy), luật thuần trong `*-view.ts` có unit test, mọi khối trong cột `.page` (trừ `[data-wide]`), mọi khối có điều kiện có kịch bản UI 4 khổ, loading không trống không giả, chuyển động tôn trọng reduced-motion, không sửa `dist/` |
| `src/infrastructure/claude-code/**`, `os/**`, `scripts/**`, `test/real-claude/**` | **claude-code-acl.md**: chỉ dựa thứ có tài liệu, ghi version, transcript = hiển thị, danh sách là dữ liệu JSON, fixture qua sanitizer, chạy `claude` chỉ qua `ClaudeCliRunner`, spawn dùng token bị chặn khi đang switch |
| `src/application/accounts/**`, `operations/**`, vault, `persistence/**`, `system/**` | **tokens-and-switch.md**: một account live, token chuyển không copy, saga + journal + recovery, `SwitchLock`, thứ tự switch cố định, test cài lỗi ở mọi lần ghi |
| `test/**` | **tests.md**: không đụng state thật, không chạy Claude thật (trừ `real-claude/`), test đỏ trước, xem ảnh UI, luật layout mới phải chứng minh đỏ |
| `plans/**`, `src/**`, `web/**`, `test/**`, `dashboard/**`, `mockups/**` | **feature-workflow.md**: luật 11–12; bẫy shell: chữ có `\` viết bằng Edit/Write, không heredoc/sed |
| UI (mọi thay đổi chủ máy thấy) | `docs/design-guidelines.md`: tinh thần, ngôn ngữ hình ảnh 2 giao diện, chuyển động, bố cục (topbar giống hệt mọi trang, không nhảy), chữ cho người dùng, **checklist 10 mục** |

### 8.5 Git + agent
- **Chủ dự án tự làm mọi `git add` / `commit` / `push`** (quyết định 65, 13/11): agent chỉ sửa file và báo file nào đổi.
- Nhánh `develop`; Conventional Commits tiếng Anh; thay đổi trong `.claude/` không dùng type `chore` / `docs`.
- Hook PreToolUse chặn cứng: chạy server / `claude-switch` không sandbox, đọc/copy token thật; `git commit/push` hỏi. Hook Stop chạy `check:fast`.
- Bài học về dự án ghi vào repo (`docs/`, `.claude/rules/`), không vào memory riêng. Dùng subagent cho điều tra rộng.
- Agent evals 4 lớp (`docs/agent-evals.md`): chặn cứng → nạp luật → hành vi → rà lịch sử.

## 9. Ý chính cần nhớ
1. An toàn token là số 1; mọi thứ khác nhường nó.
2. "Đang dùng" được **tính** từ `~/.claude`, không lưu ở đâu.
3. Chỉ hiển thị số thật; đang tải = số cũ mờ hoặc hình dáng mờ, không bao giờ số giả.
4. Claude Code là chủ: dashboard chỉ dùng cơ chế có tài liệu, làm y như Claude Code, mọi kiến thức về Claude Code nằm trong ACL.
5. UI không tự suy luật: render từ `state` + `allowedActions`.
6. Topbar giống hệt và không nhảy trên mọi trang quản lý (có test toạ độ).
7. Hai giao diện = **cùng markup, hai bộ CSS**: sửa class = sửa cả hai; test UI chạy ở cả hai.
8. Mỗi việc một cách làm; plan ↔ test ↔ review; DoD 6 điểm; xem ảnh chụp trước khi báo xong.
9. Không đổi hành vi đã chốt khi chưa hỏi (66 quyết định trong `docs/decisions.md`).
10. Chủ dự án tự commit; agent không đụng git.

## 10. Lệch / cũ phát hiện khi đọc (không sửa, chỉ ghi lại)
| Chỗ | Lệch |
|---|---|
| `docs/project-overview-pdr.md` | Bản nháp 10/10: bảng "Những gì dự án có" thiếu Projects, Conversations, Source/Harness, 2 giao diện, Cache guard; "Lưu trữ SQLite (cần viết lại)" trong khi SQLite đã xong 18/10 |
| `docs/codebase-summary.md` | Ghi "plans/ (02 = lịch sử refactor; 01 SQLite cần viết lại)": plan 01 đã lỗi thời so với plan 04 đã làm |
| `docs/project-roadmap.md` | "Cập nhật 29/10" nhưng có dòng 11/11, 13/11 (ngày trong tiêu đề chưa đổi) |
| Memory riêng `commit-after-verified-feature` (29/10: "tự commit sau khi verify") | Mâu thuẫn quyết định 65 (13/11: agent không bao giờ commit) — quyết định mới hơn thắng |
| Ảnh `test-output/ui/` | Chụp 11/11 (trước quyết định 66 đổi dữ liệu mẫu sang `@example.com`); bố cục vẫn đúng code hiện tại nhưng dữ liệu mẫu cũ |
