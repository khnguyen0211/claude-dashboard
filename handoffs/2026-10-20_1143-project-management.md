# Handoff — Project Management · 2026-10-20 11:43

> Dành cho agent tiếp theo. Đọc hết file này trước, sau đó đọc `AGENTS.md` + `README.md`.
> Commit cuối: `f208293` trên `master` (chưa push). Working tree sạch. `npm run check` xanh: 293 test unit/API + 32 test UI.

## 1. Bối cảnh
- App web chạy local (Windows, Node 24, TypeScript chạy trực tiếp) để quản lý nhiều account Claude Code trên một máy. Có trang chủ, trang Accounts (`/manage/`) và trang **Projects** mới.
- Chủ dự án: một người Việt. Trả lời bằng **tiếng Việt**, ngắn gọn, dùng bảng, câu hỏi mở để cuối.
- Feature đang làm: **Project management** (plan: `plans/03-project-management.md`, `plans/04-backend-architecture-and-tasks.md`).
  - Phase 0 (SQLite): xong.
  - Phase 1 (Projects): xong.
  - Tab Cấu trúc: xong.
  - Phase 2 (Conversations): chưa làm.
- Việc chủ dự án sắp làm: **review UI/UX + tính năng + API** của Project management. Nhận phản hồi, sửa đúng chỗ, giữ đúng các luật bên dưới.

## 2. Luật bắt buộc (tóm tắt; đầy đủ ở `AGENTS.md`, `.claude/rules/`)
- Không bao giờ để lộ hay làm mất token. API không bao giờ trả OAuth token. Mọi thứ đụng token phải tôn trọng `SwitchLock`.
- **Chỉ số liệu thật**, không bao giờ số giả hay số mock trong app.
- Thao tác nhạy cảm cần Windows Hello (ngoại lệ: switch account).
- Mỗi `claude` do app mở đều chạy qua `ClaudeCliRunner` / terminal launcher với `--dangerously-skip-permissions`.
- Khi chạy tay: **không đụng dữ liệu thật** của chủ dự án. Dùng sandbox (`CAD_HOME`, `CAD_DATA_DIR`, `CAD_ACCOUNTS_FILE`) và port khác 4317. Server thật của chủ dự án đang chạy ở port 4317.
- **Một nhánh duy nhất: `master`** (quyết định 42). Không push. Được commit sau mỗi đợt việc khi `npm run check` xanh. Commit theo Conventional Commits, tiếng Anh. Không dùng `chore`/`docs` cho thay đổi trong `.claude/`.
- Không thêm dependency khi chưa hỏi.
- Mỗi file module < 200 dòng (test đếm `split('\n').length`, nên 200 dòng thực tế đã là quá giới hạn).
- Không đổi hành vi đã quyết định mà không hỏi trước (luật 10, xem `docs/decisions.md`).
- **UI:** phải qua checklist `docs/design-guidelines.md` §7 (thẳng hàng, không rớt dòng, ít chữ, mọi trường có dữ liệu thật, motion giống nhau ở mọi trang).
  - Mỗi trạng thái có điều kiện cần một kịch bản trong `test/ui/` ở 4 khổ màn hình.
  - **Phải xem ảnh chụp** trong `test-output/ui/`.
  - Không nới lỏng luật trong `layout-audit.js`. Luật mới phải được chứng minh báo đỏ trên bản lỗi trước khi dùng.
- Chủ dự án không muốn chờ test lâu: khi đang sửa chỉ chạy test của phần mình đụng tới, chạy `npm run check` đầy đủ **một lần trước khi commit** (có thể chạy nền).

## 3. Bẫy đã gặp (đừng lặp lại)
- **Bash heredoc / `node -e` / `sed` làm hỏng `\`** (`\n`, `\\`, `\s`, `\r`, `\x`). Nội dung có dấu `\` thì **dùng tool Edit/Write**, hoặc `String.raw` / `String.fromCharCode(92)`.
- Trình duyệt giữ JS cũ trong cache, ghép với CSS mới thì giao diện vỡ. Sau khi build: restart server (`restart.bat`) và bấm **Ctrl + Shift + R**.
- Đổi code server thì phải restart; `npm start` tự build `web/`.
- Hộp thoại chọn thư mục thật sẽ bật lên trên màn hình chủ dự án; đừng thử thật nhiều lần.
- Grid dùng chung một bộ cột (subgrid): ẩn một ô thì các ô sau bị lệch cột. Phải gán `grid-column` cố định cho từng ô.

## 4. Đã làm (commit)
| Commit | Nội dung |
|---|---|
| `f0b2c27` | Backend Phase 1: migration v2 (`projects`, `launches`), use case Add/Update/Remove/Launch, `ProjectQueries`, routes |
| `1c43a41` | Trang `/manage/projects/` (UI-1): thẻ, chip account, Ctrl K, cài đặt terminal, nav dùng chung, luật layout 10–12 |
| `bb1b059` | Chọn thư mục bằng hộp thoại Windows (PowerShell + IFileOpenDialog, nổi trên trình duyệt); gợi ý gọn (subgrid, 3 dòng + "Xem thêm"); `restart.bat`; luật layout 4 tính cả chữ tràn ra từ ô rộng 0px |
| `f208293` | Trang chi tiết `/manage/projects/detail/?id=`, tab **Cấu trúc**: cây thư mục chỉ đọc, xem file, VS Code / Explorer, danh sách lọc |

## 5. Màn hình (để review)
| Màn hình | Vào bằng cách | Nội dung |
|---|---|---|
| Danh sách | `/manage/projects/` | Thẻ: ↻ Tiếp tục / + Mới / ▶ Mở Claude / ⋯; chip account (% Phiên/Tuần lần đo gần nhất); số session đang chạy; thư mục mất thì thẻ xám + "Sửa đường dẫn" |
| Lần đầu | Chưa có project | Gợi ý các thư mục Claude Code từng mở, bấm một lần là thêm |
| Thêm / sửa | + Thêm project, ⋯ | **Chọn thư mục…** (hộp thoại Windows) → tên gợi nhớ, màu, ghim; "Dán đường dẫn" để dự phòng (điện thoại luôn dùng cách này); bỏ khỏi danh sách phải bấm 2 lần |
| Ctrl K | Mọi trang quản lý | Gõ không cần dấu; Enter = tiếp tục, Shift Enter = mới |
| Chi tiết | Bấm tên/biểu tượng thẻ | Chip CLAUDE.md / AGENTS.md / `.claude · N rules…`; cây thư mục (tải từng tầng); xem file chữ ≤ 200 KB; VS Code / Explorer / copy đường dẫn |

Mockup: `mockups/project-management-v2.html`, đã publish ở https://claude.ai/artifact/AYGTH7NGSfctr3d43AhQVr

## 6. API
| Method | Route | Use case |
|---|---|---|
| GET | `/api/projects`, `/running`, `/suggestions` | `ProjectQueries` |
| POST | `/api/projects/inspect` | `ProjectQueries.inspectPath` |
| POST | `/api/projects/pick-folder` | `PickProjectFolder` (mỗi lúc một hộp thoại; lỗi → `FOLDER_PICKER_FAILED`) |
| POST | `/api/projects`, `/:id/update`, `/:id/remove` | Add / Update / RemoveProject |
| POST | `/api/projects/:id/launch` `{mode: new\|continue}` | `LaunchProject` |
| GET | `/api/projects/:id/tree?dir=`, `/:id/file?path=` | `BrowseProject` (bị lọc / ignored / sai loại → `PROJECT_ENTRY_NOT_FOUND` 404) |
| POST | `/api/projects/:id/open` `{path, app: vscode\|explorer}` | `BrowseProject.open` |
| GET/POST | `/api/settings` | `ManageSettings` (terminal) |

Characterization test cho mọi route: `test/characterization/projects.test.js`.

## 7. Bản đồ code
- Domain:
  - `src/domain/project/`: `project.ts`
  - `project-policy.ts`: action `browseFiles` mới.
  - `entry-filter.ts`: luật lọc.
- Application:
  - `src/application/projects/`: `browse-project.ts`, `pick-project-folder.ts`, …
  - Ports: `project-files.ts`, `folder-picker.ts`.
- Infrastructure:
  - `src/infrastructure/project-files/`: `fs-project-files.ts` (chặn đường dẫn thật ra ngoài gốc, gọi `git check-ignore`), `excluded-entries.json` (danh sách lọc).
  - `src/infrastructure/os/`: `windows-folder-picker.ts`, `open-in-apps.ts` (VS Code qua link `vscode://`, Explorer `/select,`).
- Wiring: `src/composition/app-services.ts` (196 dòng, gần giới hạn), `src/composition-root.ts` (overrides cho test).
- Web:
  - `web/projects/`: trang danh sách; `components/folder-suggestion-list.ts`, `project-form-*`.
  - `web/project-detail/`: trang chi tiết; `tree-rows.ts` là phần thuần, có test.
  - `web/shared/`: `api-client.ts`, `project-format.ts`, `quick-launcher.ts`.
- CSS: `dashboard/projects.css`, `dashboard/project-detail.css`, `dashboard/page-frame.css`.
- HTML: `dashboard/projects/index.html`, `dashboard/projects/detail/index.html`.
- Test UI: `test/ui/projects-layout.ui.js`, `projects-actions.ui.js`, `project-detail.ui.js`; luật bố cục `test/ui/support/layout-audit.js`.
- Test server có bản giả: `folderPicker.next`, `openedFiles`, `opened` (`test/support/test-server.js`).
- DB thật: `%LOCALAPPDATA%\claude-account-dashboard\app.db`. Bản để review: `database/erd.html`, `erd.sql` (`npm run db:erd`).

## 8. Quyết định mới (`docs/decisions.md` #43–45)
- **43:** thư mục được **chọn**, không gõ; người dùng chỉ gõ tên gợi nhớ.
- **44:** tab Cấu trúc chỉ đọc, tải từng tầng; ≤ 200 KB; VS Code / Explorer chỉ trên máy tính.
- **45:** danh sách lọc theo **tên**.
  - File nhạy cảm và rác không bao giờ hiện, đọc hay trả qua API.
  - `.gitignore` cũng ẩn; không có ô "File ẩn".
  - Ngoại lệ được hiện: `.env.example/.sample/.template`.

## 9. Chưa kiểm chứng / điểm nên soi
1. Hộp thoại chọn thư mục thật: chưa chọn đến cuối với thư mục có tên tiếng Việt.
2. Nút VS Code / Explorer thật: test chỉ dùng bản giả.
3. Trang chi tiết chưa có thanh tab (sẽ thêm khi có Conversations) và chưa sửa được project tại chỗ.
4. Tốc độ trên repo lớn: mỗi thư mục mở ra là một lần gọi `git check-ignore`.

## 10. Việc tiếp theo
- Nhận review UI/UX / API từ chủ dự án và sửa.
- Phase 2 Conversations: lô E + F (T2.1 gọi Haiku thật, tốn vài cent, đã duyệt), rồi UI-2 là tab Conversations cạnh tab Cấu trúc.

## 11. Câu hỏi đang mở
1. Có cần sửa project ngay trên trang chi tiết (nút ⋯ ở thanh đầu trang) không?
2. Làm tiếp Phase 2, hay chỉnh theo kết quả review trước?
