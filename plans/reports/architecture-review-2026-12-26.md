# Review kiến trúc và code: báo cáo ngày 26/12/2026

Đầu vào cho plan cải tiến. Review tại commit `44d9948`, làm ngay trong repo, **không sửa code app**.

## 1. Đã kiểm gì, bằng cách nào
| Việc | Kết quả |
|---|---|
| Đọc `src/` và phần logic của `web/` | Toàn bộ `src/`, `web/admin`, `dashboard`, `projects`, `project-detail`, `home`, `shared`; `scripts/` trừ vài script build |
| Đọc lướt, chưa soi từng dòng | Shader, gói cảnh, bài nhạc, `web/landing`, parser Markdown, CSS, `learning/`, bộ khởi đầu trong `.claude/skills` |
| `npm run check:fast` | Xanh, 565/565 test |
| Test UI (Edge thật) | 134/134. Chạy 4 nhóm song song; `scenery-manage.ui.js` có 1 test quá 30 s lúc máy tải nặng, chạy riêng lại xanh 5/5 |
| Tái hiện lỗi | Script tạm chạy code thật trên sandbox (home tạm, `claude` giả) hoặc trên trình duyệt thật |
| **Chưa chạy** | `npm run test:real-claude` (tốn token, đụng Claude thật), `test/perf`, Windows Hello thật |

Cột "Bằng chứng": **Chạy** = đã tái hiện; **Đọc** = kết luận từ code, chưa tái hiện được.

## 2. Lỗi liên quan an toàn token (ưu tiên 1 của dự án)
| # | Lỗi | Ở đâu | Bằng chứng | Hướng sửa |
|---|---|---|---|---|
| T1 | **Switch bỏ sót Claude Code cài bằng WinGet hoặc ở thư mục khác.** Chỉ nhận đường dẫn có `claude-code` hoặc `.local\bin\claude.exe`. Tiến trình mà `claude agents --json` đã báo cũng bị bỏ | `src/infrastructure/claude-code/claude-process-detection.ts:23`, `claude-session-inventory.ts:57` | Chạy: WinGet, thư mục riêng, `claude.exe.old.*` đều ra 0 session. WinGet là cách cài có trong tài liệu Claude Code. Việc bản native đổi tên file khi tự cập nhật thì **chưa kiểm** | Pid do Claude Code báo luôn được tính; nhận thêm đường dẫn; tiến trình `claude.exe` lạ thì hiện ra chứ không im lặng bỏ |
| T2 | **Sau khi đóng tiến trình, switch không quét lại.** Claude Code mới mở trong lúc đó vẫn sống khi token bị chuyển | `src/application/accounts/switch/switch-account.ts:99-106` | Chạy: tiến trình mới còn sống, switch vẫn báo thành công, chỉ quét 1 lần | Quét lại sau khi đóng; còn thì `SESSIONS_CHANGED`, chưa chuyển token |
| T3 | **Máy sập giữa switch, PID bị Windows cấp lại → khôi phục không chạy.** App coi như switch đang chạy: chặn mọi switch, `/usage`, đăng nhập | `src/infrastructure/system/machine-lock.ts:51`, `recover-pending-switch.ts:41` | Chạy: `RecoverPendingSwitch` trả `[]`, không đọc journal | Lưu thêm giờ tạo tiến trình, khớp cả hai mới coi là còn sống (`process-tree.ts` đã xử lý PID dùng lại theo cách này) |
| T4 | **`claude agents` lỗi → coi như không có terminal nào**, nên cho đăng xuất / xoá account đang có terminal chạy | `claude-agents-reader.ts:42`, `src/application/accounts/running-accounts.ts:33` | Chạy: bình thường 409 `ACCOUNT_IN_USE`; khi đọc lỗi thì 200 và token bị xoá. `agentsError` có trả về nhưng không ai dùng | Không đọc được thì từ chối thao tác nguy hiểm, nói rõ lý do |
| T5 | **Xoá account không tôn trọng khoá switch** (trái luật 1) | `src/application/accounts/remove-account.ts` | Chạy: đang giữ khoá, đăng xuất bị 423 nhưng xoá kèm kho token vẫn 200 | Giữ `SwitchLock` khi xoá, đọc lại trạng thái sau Windows Hello |
| T6 | **Xoá dở dang khi thư mục kho đang bị giữ**: account mất khỏi danh sách, token còn trên đĩa, không audit, trang báo lỗi chung | `remove-account.ts:54-56` | Chạy | Xoá thư mục trước, hoặc saga; lỗi có mã riêng |
| T7 | **Mở terminal đúng lúc switch bắt đầu**: khoá chỉ kiểm một lần, sau đó còn chờ tới vài giây | `src/application/projects/launch-project.ts:85-88` | Chạy: terminal vẫn mở khi khoá đang giữ | Kiểm lại ngay trước khi mở |
| T8 | **Ghi file không `fsync`**: "atomic" với crash, chưa chắc với mất điện (quyết định 7 hứa cả hai) | `src/infrastructure/persistence/json-file.ts:59` | Đọc: không có `fsync` nào; không giả lập mất điện được | `fsync` file tạm trước khi rename |
| T9 | Hai tiến trình cùng lấy được khoá nếu một bên vừa tạo file mà chưa ghi xong. Khe rất hẹp | `machine-lock.ts:65-68` | Chạy với file khoá rỗng | File mới mà rỗng thì chờ rồi đọc lại |

## 3. Lỗi chức năng
| # | Lỗi | Ở đâu | Bằng chứng |
|---|---|---|---|
| B1 | Bấm **+ Mới** ở hai project liên tiếp trước khi popup hiện: nút đầu kẹt "Đang mở…" tới khi tải lại trang | `web/projects/components/launch-dialog.ts:53-65` | Chạy |
| B2 | Trang chủ không gọi được server lúc mở khoá thì hiện **"Thiết lập passkey lần đầu"** | `web/home/passkey-gate.ts:69` | Chạy |
| B3 | Phiên hết hạn ở **trang project**: account, email, conversation vẫn nằm trong `sessionStorage`. Trang khác xoá đúng | `web/admin/project-page.ts:17`, `web/project-detail/main.ts:45` | Chạy |
| B4 | Bỏ project khỏi danh sách rồi Claude Code xoá transcript: **đoạn prompt và ★ ở lại `app.db` mãi** (trái quyết định 49) | `src/application/conversations/conversation-indexer.ts:66-88` | Chạy: 0 transcript, còn 13 dòng + 1 dấu |
| B5 | Token usage **đếm thiếu** câu trả lời có ký tự U+2028 | `src/infrastructure/claude-code/transcript-usage-reader.ts:89` | Chạy: trang Usage đếm 1, index conversation đếm 2 |
| B6 | Output của `claude` hỏng chữ có dấu khi ký tự bị cắt giữa hai gói dữ liệu ("Dự án" → "D��� án"); có thể làm sai thư mục, mất dấu "Đang chạy" | `claude-cli-runner.ts:95` | Chạy |
| B7 | Huỷ đăng nhập đúng lúc đang hỏi trạng thái: khung "Đang chờ đăng nhập" quay lại và **tự làm mới dừng hẳn**. Một lần hỏi lỗi cũng bị coi là đăng nhập thất bại | `web/dashboard/login-flows.ts:70-75` | Chạy |
| B8 | `/api/accounts` lỗi một lần thì chip báo "~/.claude chưa đăng nhập" (điều app không biết) | `web/projects/projects-data.ts:37` | Chạy |
| B9 | Đăng ký passkey quá hạn trả 500 "lỗi nội bộ" thay vì `PASSKEY_REGISTRATION_FAILED` | `src/infrastructure/auth/passkey-service.ts:100` | Chạy |
| B10 | Account kiểu cũ chưa từng có thư mục kho: mở song song lần 1 được, lần 2 bị `LEGACY_DATA_NOT_MERGED`; tự hết sau lần switch kế | `src/infrastructure/claude-code/legacy-config-merge.ts:80` | Chạy |
| B11 | Server và CLI cùng mở `app.db` lần đầu sau khi nâng cấp: một bên báo DB hỏng, chạy lại thì được | `src/infrastructure/persistence/sqlite/sqlite-database.ts:136` | Chạy: 5/16 lần mở |
| B12 | Giao diện tiếng Anh: account đã kết nối ghi "Connecting"; dung lượng ghi "1,7 KB" cạnh "1.7K" | `web/dashboard/account-row-view.ts:35`, `web/project-detail/tree-rows.ts:62` | Chạy |

## 4. Đồng bộ giữa các tính năng
**Backend đồng bộ tốt**: use case, policy, port, repository, route, mã lỗi đi một khuôn, máy kiểm được. Lệch nằm chủ yếu ở frontend.

| # | Mỗi nơi một kiểu | Bằng chứng |
|---|---|---|
| C1 | **"Conversation mới" viết 3 lần**, 2 nơi giữ trạng thái "đang mở" | `web/admin/project-launches.ts:32`, `web/project-detail/conversation-launch.ts:29`, `web/shared/quick-launcher.ts:68` |
| C2 | **"Tiếp tục" conversation đang chạy có 2 hành vi**: ở trang của nó thì hỏi "Vẫn mở / Bản sao"; ở bảng Projects / Tổng quan thì chuyển trang im lặng, phải bấm lại và chọn account lại | Chạy; `project-launches.ts:54` |
| C3 | **Trang project là hai app ghép lại**: 2 ApiClient, 2 store, 2 bộ hẹn giờ, nên gọi đôi | Chạy: mỗi lần làm mới gọi 2 lần `projects`, `accounts`, `limits/latest`, `projects/running` |
| C4 | **"Đang chạy" tính 3 kiểu**, chỉ một có cache: theo thư mục, theo account, theo session | Chạy: một lần làm mới = 2 lượt quét (Tổng quan), 3 lượt (trang project); một lượt quét PowerShell đo 1,7 s |
| C5 | Mở project và mở thư mục lặp cùng chuỗi bước; chỉ mở project phát event `ProjectLaunched` | `launch-project.ts`, `open-folder.ts` |
| C6 | Transcript đọc bằng 2 bộ đọc dòng khác nhau (gốc của B5) | `transcript-usage-reader.ts`, `transcript-incremental-reader.ts` |
| C7 | **Từ vựng Claude Code lọt ra ngoài ACL** (`CLAUDE.md`, `.claude`, `.mcp.json`, `settings.json`, rules / skills…), test chặn không biết các từ này. Nên dọn **trước** Harness | `src/application/projects/browse-project.ts:20-26`, `web/project-detail/harness/harness-rows.ts:23` |
| C8 | Helper chép lại: `pad` 5 nơi, tên thứ 2 nơi, chữ trạng thái account 2 bảng, bỏ dấu 3 nơi, bảng 6 màu project ở web và server không có test so khớp | grep |
| C9 | `web/` không có luật phân tầng: `shared` ↔ `scenery` gọi vòng, `home` lấy 13 import từ `admin`; tên thư mục theo lịch sử (`dashboard` = account, `admin` = các trang). `infrastructure/web` import kiểu từ `interfaces`, luật hiện tại không cấm | `.dependency-cruiser.cjs` |

## 5. Nợ kỹ thuật nhỏ
- Code không ai dùng: `showLockState` + `.lock-pill`, nhánh `PasskeyGate` không host, `MachineLock.run`, `fileMtimeMs`, `confirmedPids: null` (chỉ test gọi), trường `brief`, token / model trong index conversation (tính và lưu, không nơi nào đọc).
- Ghi chú sai thực tế: trỏ tới file đã gỡ (`web/admin/admin-urls.ts:1`, `web/admin/main.ts:1`, `web/projects/components/settings-dialog.ts:3`, `web/shared/i18n.ts:4`); luật depcruise không tồn tại (`sdk-turn-branch-worker.ts:1`); ngoại lệ cho file đã xoá (`claude-code-boundary.test.ts:53`).
- Tài liệu mâu thuẫn quyết định 78: `docs/code-standards.md:85` ("commit chỉ khi chủ dự án yêu cầu"), `docs/codebase-summary.md:9` ("hỏi trước commit").
- `VERIFIED_UP_TO = 2.1.295` trong khi plan 16 đã kiểm với 2.1.358: `doctor` luôn cảnh báo nên mất tác dụng.
- `GET /api/projects` đọc đĩa đồng bộ, chặn server 61 ms với 15 project × 40 transcript.
- Cảnh rơi tốn 22–33% luồng chính khi trang Projects để yên (đo trên Edge headless, **không có GPU**; máy thật có thể thấp hơn). Mỗi khung hình đều quét DOM và đo vị trí. Tắt cảnh: 0%.
- `audit_events`, `launches`, `turn_branches` không có hạn giữ.

## 6. Không phải lỗi
| Loại | Điều gì |
|---|---|
| **Ý đồ đã chốt** | Switch đóng mọi Claude Code và không cần Windows Hello (3, 4); luôn bỏ qua hỏi quyền (6); token usage chỉ ở account đang dùng (13); memory dùng chung còn API, không màn hình (79); settings ở kho bị ghi đè theo `~/.claude` (87); passkey, khoá, journal nằm ngoài DB (35); nhạc ngắt khi sang document khác (86) |
| **Giới hạn thật** | Chỉ Windows; định dạng transcript và `/usage` không có tài liệu nên chỉ để hiển thị; Claude Code không ghi account nào gửi message; hai chương trình cùng ghi `.claude.json` thì không khoá chung được; đóng Claude phải kill cứng |
| **Giới hạn, nhưng giảm được** | Quét tiến trình chậm (dùng chung một cache); PID dùng lại (T3); mất điện (T8) |

## 7. Cần chủ dự án quyết
1. Đăng xuất **account đang dùng** khi có session chạy: hiện cho phép, không cảnh báo (đã chạy thử, 200). Chặn, cảnh báo, hay giữ?
2. C2: thống nhất theo cách hỏi ngay tại chỗ?
3. Danh sách ẩn ở tab Source có `packages`, `vendor`, `bin`: monorepo sẽ không thấy `packages/`. Giữ hay bỏ `packages`?
4. API memory dùng chung không còn màn hình: giữ hay gỡ?

## 8. Hành vi phải giữ khi cải tiến
Mỗi mục sửa bắt đầu bằng một test đỏ. Các test dưới đây là lưới an toàn:

| Vùng | Test canh hành vi hiện tại |
|---|---|
| Switch, khôi phục | `test/unit/application/{switch-account,token-move,recover-pending-switch}.test.ts`, `test/unit/system/machine-lock.test.js`, `test/characterization/{accounts-actions,claude-switch-cli}.test.js` |
| Xoá, đăng xuất, song song | `test/unit/application/{connect-and-remove-account,running-accounts,launch-account}.test.ts`, `test/characterization/parallel-accounts.test.js` |
| Nhận diện và đóng tiến trình | `test/unit/claude-code/claude-{process-detection,session-inventory}.test.js`, `test/unit/os/*` |
| Mở terminal | `test/unit/application/{projects,launch-turn-branch}.test.ts`, `test/ui/{launch-account,open-folder,project-conversations,projects-actions}.ui.js` |
| Conversation, usage | `test/unit/application/conversations.test.ts`, `test/unit/claude-code/transcript-*.test.*`, `test/characterization/conversations.test.js` |
| Khung, trang | `test/ui/{layout,actions,states,home,accounts}.ui.js` |

**Chưa có test nào canh** (nên thêm trước khi sửa): PID bị dùng lại, tiến trình mới xuất hiện sau khi đóng, `claude agents` lỗi, hai popup cùng lúc, phiên hết hạn ở trang project, server mất kết nối lúc mở khoá.

## 9. Thứ tự đề xuất
1. **An toàn token**: T1–T7, rồi T8–T9.
2. **Lỗi chức năng**: B1–B8, rồi B9–B12.
3. **Gom về một cách**: C1–C4 (mở terminal, một store cho trang project, một nguồn "đang chạy"), C7 trước Harness.
4. **Dọn dẹp**: C5, C6, C8, C9 và mục 5.
