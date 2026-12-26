# Code standards

Cách viết code ở dự án này. Luật bất biến ở `AGENTS.md`; kiến trúc ở `docs/system-architecture.md`.
Mục nào có ✔ được máy kiểm trong `npm run check`.

## 1. Ngôn ngữ và style
- ESM; Node 24 chạy thẳng `.ts`, chỉ cú pháp **erasable**: không `enum` (dùng union chuỗi) ✔, không
  `constructor(private x)` ✔, không `namespace`; `import type` cho mọi import chỉ dùng kiểu ✔.
- `tsc` strict + `noUncheckedIndexedAccess` ✔; hai project: server (`tsconfig.json`, không DOM) và
  `web/tsconfig.json` (có DOM).
- Prettier ✔ (2 space, single quote, có semicolon); ESLint ✔ (`eqeqeq`, `prefer-const`, không biến thừa).
- Tên file kebab-case, mô tả đầy đủ (`claude-login-sessions.ts`); mỗi file một trách nhiệm, **< 200 dòng** ✔.
- Mỗi file mở đầu bằng comment: file làm gì, ràng buộc quan trọng, vì sao (nếu không hiển nhiên).
- Code, comment, commit: tiếng Anh. Tài liệu: tiếng Việt có dấu. Chữ người dùng thấy (UI, lỗi): **cả tiếng Anh (mặc định) lẫn tiếng Việt** (quyết định 74): `tr(en, vi)` trong `web/`, `{{en|vi}}` trong HTML ✔
  Console, script, CLI, cache guard: **chỉ tiếng Anh** ✔ (quyết định 91); CLI in ASCII vì console PowerShell 5.1.

## 2. OOP / SOLID ở dự án này
| Nguyên tắc | Ở đây là gì | Ví dụ |
|---|---|---|
| **S** — một lý do để đổi | Use case = một class, một việc; adapter = một nguồn I/O; pure view-model tách khỏi template | `SwitchAccount`, `RemoveAccount`; `account-row-view.ts` vs `account-detail.ts` |
| **O** — thêm, không sửa | Thêm loại vào registry / bảng thay vì thêm `if` | `ALLOWED` trong `AccountPolicy`, `ActionRegistry`, `STEP_UP_ACTIONS`, bảng route, preset nền trời |
| **L** — thay thế được | Fake trong test implement đúng port; không có "account giả" thiếu trường | `test/support/*-fakes.ts` |
| **I** — interface nhỏ | Port chỉ có cái use case cần; nhận `Pick<…>` thay vì object béo | `ClaudeConfigLocation`, `Pick<SwitchAccount, 'preview' \| 'execute'>` |
| **D** — phụ thuộc trừu tượng | Use case nhận port qua constructor; chỉ composition root biết adapter ✔ (depcruise) | `src/composition/app-services.ts` |

Thêm:
- **Trạng thái được tính, không lưu** khi có thể (trạng thái account, "đang dùng").
- **Không trạng thái toàn cục ẩn**: cache, khoá, phiên là field của instance tạo ở composition root.
- **Field private `#x`**, `readonly` mặc định. Use case: `export interface <Tên>Deps` + `readonly #deps` (một kiểu cho mọi use case, vd `SwitchAccount`); adapter đơn giản có thể nhận tham số trực tiếp.
- **Composition root chỉ nối dây**, không chứa luật (vd "account nào sở hữu `~/.claude`" nằm ở `AccountReader.configOwner`). Interface (HTTP, CLI) không đọc `AccountReader` để tự lọc: gọi query/use case.
- **Pattern đang dùng**: Repository, Saga + Journal, Policy table, Command registry, Observer (EventBus),
  Decorator/cache trong adapter, Strategy (preset), Composition Root.
- Đơn giản trước: không thêm lớp trừu tượng khi chưa có lần dùng thứ hai.

## 3. Lỗi
- Lỗi cho người dùng: `DomainError('<CODE>', params)`. Thêm mã ở `src/domain/shared/error-codes.ts` →
  TypeScript bắt buộc thêm câu ở cả hai ngôn ngữ (`src/i18n/error-messages-en.ts`, `error-messages-vi.ts`) và HTTP status
  (`http-error-mapper.ts`) ✔. Không bao giờ `throw new Error('<câu tiếng Việt>')`.
- Lỗi khác là bug: client nhận câu chung, chi tiết chỉ ở log server.
- File dữ liệu của app hỏng → lỗi rõ ràng, không bao giờ coi là rỗng (sẽ bị ghi đè, mất dữ liệu).

## 4. Bảo mật
- Không trả token ra API; adapter token chỉ trả "dữ kiện" và fingerprint.
- Giao diện: template Lit, không `unsafeHTML` ✔, không dựng HTML từ chuỗi dữ liệu.
- Tham số dòng lệnh: cố định hoặc đã kiểm tra regex; không shell.
- Thao tác nguy hiểm: step-up passkey trong use case (xem §6).

## 5. Test
- Bug: viết test tái hiện (đỏ) trước, sửa sau. Không xoá/nới test để xanh.
- Use case: test với port giả; saga: cài lỗi từng lần ghi; HTTP/CLI: characterization; UI: kịch bản trong
  `test/ui/` cho mọi trạng thái có điều kiện, và **xem ảnh chụp**.
- Không test nào đụng home thật hay chạy Claude thật (trừ `test/real-claude/`).

## 6. Thêm tính năng (Adding things)
- **API mới:** một dòng `router.get/post(...)` trong controller của khu vực
  (`src/interfaces/http/controllers/`). Controller chỉ đọc input có kiểu (`request-fields.ts`) rồi gọi use case.
- **Thao tác mới trên account:** `AccountAction` + dòng trong `ALLOWED`
  (`src/domain/account/account-policy.ts`) → use case trong `src/application/accounts/` gọi `assertAllowed`
  → đăng ký ở `src/composition/app-services.ts` → route → method trong `web/shared/api-client.ts` →
  `register(...)` trong `web/accounts/account-commands.ts` (nút tự ẩn/hiện theo `allowedActions`).
- **Thao tác nguy hiểm mới:** use case nhận `StepUpVerifier`, gọi `stepUp.verify(assertion,
  stepUpPurpose(action, id))` **sau** các kiểm tra có thể từ chối; thêm tên vào `STEP_UP_ACTIONS`
  (`src/domain/shared/step-up-purpose.ts`); giao diện dùng `confirmWithPasskey` (`web/shared/passkey-step-up.ts`).
- **Ghi nhiều file / đụng token:** các bước là `SagaStep` (có `compensate`), chạy bằng `runSaga` + `OperationJournal`
  (một kiểu record + recovery riêng), giữ `SwitchLock`.
- **Bảng / cột mới trong app.db:** thêm bước mới vào `src/infrastructure/persistence/sqlite/migrations.ts` (không sửa
  bước cũ) → `npm run db:erd` (sinh lại `database/erd.sql`) → mô tả bảng/cột/khoá ngoại trong khối `#schema` của
  `database/erd.html` ✔ (`test/unit/project/database-erd.test.ts` đỏ nếu quên). Adapter `Sqlite*` mới chỉ dùng `SqliteDatabase`.
- **Phản ứng khi có chuyện với account:** subscriber trên `EventBus`, không sửa use case.
- **Chỉ số usage mới:** `src/domain/usage/usage-summary.ts` + test → render ở `web/manage/pages/usage-page.ts`.
- **Hiểu biết mới về Claude Code:** chỉ trong `src/infrastructure/claude-code/`, ghi version đã kiểm, đổi sang khái niệm của dashboard;
  theo đúng 2 tiêu chí và quy trình của `docs/claude-code-integration.md` (từ vựng mới thêm vào `test/unit/project/claude-code-boundary.test.ts`).
- **Mỗi feature:** plan có ma trận hành vi ↔ test, dùng đúng mẫu của từng việc, tự review trước khi báo xong: `docs/feature-workflow.md`.
- **Khối giao diện mới:** theo `docs/design-guidelines.md`; component trong `web/<trang>/components/`, luật
  thuần trong `*-view.ts` có unit test; kịch bản trong `test/ui/`.
- **Mùa / lễ mới (gói cảnh, plan 13):** một file trong `web/scenery/packs/` theo hợp đồng `web/scenery/scenery.ts` (mã, tên, biểu tượng, `when`,
  màu cảnh, `page` = vài màu gốc của giao diện, thứ rơi, `music` = bài nhạc nền trong `web/scenery/packs/scores/`; dựa trên gói khác bằng `...autumn.scene`) + một dòng trong `web/scenery/registry.ts`. Không sửa CSS, trang, server;
  test hợp đồng và test UI tự chạy cho gói mới. Chỉ khi cần **hình hạt mới**: tên trong `SpriteName` + hình trong `web/scenery/sprites/sprites.ts`
  (thiếu thì typecheck đỏ). Chỗ mới cho tuyết đọng: gắn `data-ledge` vào phần tử.
- **Ô ứng dụng mới ở trang chủ:** một dòng trong `APPS` của `web/home/home-cards.ts`; cổng passkey tự áp dụng.
- **Trang mới có nền trời:** link `/ambient-sky.css`, khối `.bg`, `startAmbientSky(canvas, preset)`, đặt `--sky-strength`.

## 7. Git
Conventional Commits tiếng Anh (`feat(ui): …`, `fix(switch): …`, `refactor(…)`), nêu lý do khi đổi hành vi
hoặc đổi test characterization. Agent tự commit phần đã xong và đã kiểm, không bao giờ push (quyết định 78). Thay đổi trong thư mục `.claude/` không
dùng type `chore` hay `docs` (quy ước của chủ dự án).
