# Quy trình một feature: plan ↔ test ↔ review

Chủ dự án không muốn nhắc lại: **một feature "xong" khi đạt đủ mọi tiêu chí dưới đây**, không phải khi UI chạy và test xanh.
Đây là luật 12 của `AGENTS.md`. Đọc trước khi plan, và đọc lại trước khi báo xong.

## 1. Plan (đầu) và test (cuối) phải khớp nhau
Plan của một feature (`plans/NN-<feature>.md`) bắt buộc có:

| Mục | Nội dung |
|---|---|
| Phạm vi | Mục tiêu, ngoài phạm vi, quyết định đã chốt (đánh số trong `docs/decisions.md`) |
| Claude Code | Nếu đụng Claude Code: phân tầng A / B + bảng "Claude Code làm gì → dashboard làm gì" (`docs/claude-code-integration.md`) |
| Kiến trúc | Module theo tầng (domain / application / infrastructure / interfaces / web), port mới, bảng DB (migration mới) |
| **Ma trận hành vi ↔ test** | Mỗi hành vi / luật / trạng thái / lỗi một dòng: tầng test (unit / characterization / UI 4 khổ / Claude thật) + **tên file test** |
| Phase / bước | Mỗi bước nêu "xong khi" = test nào xanh; chủ dự án review cuối mỗi phase |

Trong lúc làm:
- Thiết kế đổi (một kết quả thật khác dự kiến, một lỗi tìm thấy) → **sửa plan cùng commit** (ghi "khác dự kiến" và lý do).
- Mỗi dòng của ma trận phải có test thật trong repo trước khi báo xong; hành vi mới phát sinh thì thêm dòng + test.
- Bug: test đỏ trước, rồi sửa (`AGENTS.md`). Test chập chờn = tìm nguyên nhân (đo, ghi log), không chạy lại cho xanh.
- Luật đo mới (layout, guard) phải chứng minh **đỏ** trên bản lỗi, và chứng minh đó nằm trong test.

## 2. Đồng bộ toàn dự án: mỗi việc MỘT cách làm
Feature mới dùng đúng mẫu đã có, không tự nghĩ cách khác:

| Việc | Cách duy nhất | Ví dụ |
|---|---|---|
| Use case | Class, `export interface <Tên>Deps`, `readonly #deps`, port qua constructor, nhận `Pick<…>` | `LaunchProject`, `MarkConversation` |
| Luật nghiệp vụ / trạng thái | Policy table trong domain → `state` + `allowedActions`; use case `assert…Allowed` | `project-policy.ts`, `conversation-policy.ts` |
| Đọc dữ liệu | `*Queries` class trả view có kiểu (`*-view.ts`), web import bằng `import type` | `ConversationQueries` |
| Lưu trữ | Port trong `application/ports/` + `Sqlite*` adapter chỉ dùng `SqliteDatabase`; bảng mới = migration mới + `npm run db:erd` + `erd.html` | `SqliteConversationIndex` |
| Claude Code | Chỉ trong ACL, đổi sang khái niệm của dashboard; danh sách là JSON có version | `transcript-line-parser.ts` |
| Lỗi cho người | `DomainError('<CODE>')` + câu tiếng Anh và tiếng Việt + HTTP status (TypeScript bắt đủ) | `CONVERSATION_NOT_FOUND` |
| HTTP | Một file `*-routes.ts` mỗi khu vực, chỉ đọc input có kiểu → gọi một use case | `conversation-routes.ts` |
| Nối dây | Composition root; khu vực mới một file `composition/*-services.ts` | `conversation-services.ts` |
| Trang web | Lit light DOM, `WiredElement`, **một Store mỗi trang**, `*-data.ts` nạp dữ liệu, luật hiển thị thuần trong `*-view.ts` / `*-rows.ts` có unit test, nút theo `allowedActions` | `web/project-detail/` |
| CSS | Token + lớp dùng chung (`page-frame.css`, `projects.css`: `.p-run`, `.p-pin`, `.sk`…), không phát minh hiệu ứng riêng | |
| Test | `test/unit/<area>/`, fake trong `test/support/*-fakes.ts` implement đúng port, characterization qua composition root, UI 4 khổ + xem ảnh | |

Thấy hai cách làm cho cùng một việc trong code → không thêm cách thứ ba; đề xuất gom về một cách (luật 10: hỏi trước nếu đổi hành vi).

## 3. Tự review trước khi báo xong (bắt buộc, ghi kết quả vào báo cáo)
| # | Tiêu chí | Kiểm thế nào |
|---|---|---|
| 1 | **Đúng plan / vision**: mọi bước của phase xong hoặc ghi rõ "dời / khác dự kiến" trong plan | Đọc lại plan từng dòng |
| 2 | **Claude Code**: tiêu chí 1 + 2 của `docs/claude-code-integration.md`; từ vựng chỉ trong ACL | Guard xanh; tự hỏi "Claude Code đổi X thì sửa mấy chỗ?" (đáp án đúng: 1, trong ACL) |
| 3 | **Kiến trúc**: đúng tầng, đúng mẫu §2, không trạng thái toàn cục, domain thuần | `npm run depcruise` + đọc lại diff |
| 4 | **Clean code**: một trách nhiệm mỗi file (< 200 dòng), tên mô tả, comment đầu file nói làm gì / vì sao, không code chết, không lặp (dùng lại helper sẵn có) | Đọc lại diff; grep helper trùng |
| 5 | **Convention**: TypeScript erasable, `#private`, `readonly`, Prettier / ESLint, commit Conventional | `npm run check` |
| 6 | **Test khớp plan**: mỗi dòng ma trận có test; test chập chờn đã tìm ra gốc | Đối chiếu ma trận ↔ file test |
| 7 | **UI**: checklist `docs/design-guidelines.md` §7, ảnh 4 khổ × sáng / tối đã xem | Mở ảnh `test-output/ui/` |
| 8 | **Hiệu năng / an toàn**: không đọc file lớn đồng bộ trên request, không lộ dữ liệu riêng (log, fixture, ảnh) | Đọc lại các chỗ I/O |
| 9 | **Docs** cùng commit (DoD 4) + handoff khi hết phiên | |

Báo cáo cho chủ dự án nêu **cái đã kiểm, cái chưa chắc** (vd "chưa kiểm bằng Claude thật"), không khẳng định "ổn hết" khi chưa soát.
