# Claude Account Dashboard

Dashboard chạy local để quản lý nhiều account Claude Code theo mô hình **một account cho cả máy** (mọi session dùng `~/.claude`; account khác cất token trong kho `~/.claude-<id>`), switch account, xem hạn mức `/usage` và token usage. Trang quản lý được khoá bằng passkey của laptop (Windows Hello).

## Cần có

| Cần | Ghi chú |
|---|---|
| **Windows 10 / 11** | Chỉ chạy trên Windows: khoá bằng Windows Hello, hộp chọn thư mục, cách lưu token (macOS cất token trong Keychain nên switch bị khoá) |
| **Windows Hello** (PIN, vân tay hoặc khuôn mặt) | Settings → Accounts → Sign-in options → đặt PIN. Chưa có thì trang chủ báo "Không tìm thấy Windows Hello" |
| **Node.js 24** trở lên | [nodejs.org](https://nodejs.org) (bản LTS). Node cũ hơn: `npm install` từ chối kèm lý do |
| **Claude Code** đã cài (`claude` chạy được trong terminal) | [Hướng dẫn cài](https://docs.claude.com/en/docs/claude-code/setup). Chưa có thì dashboard vẫn chạy, các nút mở Claude báo "Không tìm thấy lệnh claude" |
| Microsoft Edge hoặc Google Chrome | Để mở trang (và cho `npm run test:ui`) |

## Bắt đầu nhanh

1. `git clone` repo này, mở PowerShell trong thư mục `claude-account-dashboard`.
2. `npm install`
3. `npm start` (hoặc bấm đúp `restart.bat`). Console in **mã setup 6 số**.
4. Mở **http://localhost:4317** → **Claude Management** → nhập mã setup → Windows Hello tạo passkey.
5. **+ Kết nối account** để thêm account Claude đầu tiên.

Dữ liệu của app nằm ở `%LOCALAPPDATA%\claude-account-dashboard` (không nằm trong repo). Server không khởi động được
(port bận, file dữ liệu hỏng…) thì console in lý do và cách xử lý.

Mở repo bằng Claude Code: `.claude/settings.json` bật hook của dự án (chặn thao tác ngoài luật, chạy `npm run check:fast`
khi agent dừng sau khi sửa code), nên chạy `npm install` trước.

## Chạy

```powershell
cd claude-account-dashboard
npm install        # lần đầu
npm start          # build giao diện (web/ → dashboard/dist + public/dist) rồi chạy http://localhost:4317   (đổi port: $env:PORT=5000; npm start)
.\restart.bat      # bấm đúp: tắt server đang chạy ở port 4317 (nếu có) rồi npm start trong cửa sổ đó (Ctrl+C để tắt)
npm test           # unit + characterization test (node:test; home tạm + `claude` giả, không bao giờ chạy claude thật)
npm run check      # typecheck + lint + format + luật phân tầng + test + test giao diện: chạy trước mỗi commit
npm run test:ui    # giao diện trong Edge/Chrome thật (headless), API thật trên sandbox: mọi trạng thái × 4 độ rộng (1920/1366/768/390); ảnh chụp ở test-output/ui/
npm run test:real-claude   # test với Claude Code THẬT: mở/đóng session; kịch bản tạo file abcd → đọc → ghi → đọc → xoá → mở google.com phải chạy KHÔNG hỏi quyền (permission_denials rỗng). Chỉ đụng tiến trình test tự mở; tốn vài cent (Haiku)
npm run dev        # chế độ phát triển: tự restart + tự tải lại trang (xem bên dưới)
```

Luôn mở bằng `http://localhost:4317`. WebAuthn không chạy với `127.0.0.1`, server tự redirect.

**Tự chạy ngầm khi đăng nhập Windows** (không cửa sổ terminal, tự mở Brave): `powershell -ExecutionPolicy Bypass -File scripts\autostart\install-autostart.ps1`. Chi tiết, tắt, gỡ: `docs/deployment-guide.md` § "Tự chạy khi đăng nhập Windows".

Chế độ phát triển, chạy thử an toàn trên sandbox, xử lý sự cố: `docs/deployment-guide.md`.

## Tính năng

### Trang chủ + khoá passkey

- `/` là trang chủ công khai: một ngọn hải đăng trên biển theo đúng giờ trong ngày, đồng hồ, ngày. Đang khoá thì **không hiện gì về account**.
- **Mở khoá bằng Windows Hello** (PIN): đèn hải đăng sáng, trang chủ hiện account đang dùng + hạn mức, account khác (bấm **Dùng** để chuyển) và conversation gần đây. Bấm thẳng **Claude Management / Projects / Usage** khi đang khoá: mở khoá rồi vào trang đó.
- Hai giao diện kia có trang chủ riêng: đồng hồ, nền trời đổi theo giờ, ô ứng dụng. Mọi chuyển động tự tắt khi Windows bật "giảm chuyển động".
- **Lần đầu:** chưa có passkey → nhập **mã setup 6 số** in trong console khi `npm start` → Windows Hello tạo passkey. Sai 5 lần → mã đổi.
- Session: cookie HttpOnly + SameSite=Strict, lưu trong RAM. Tự khoá khi idle 30 phút, tối đa 8 giờ, hoặc khi restart server. Nút **Khoá** để khoá ngay.
- Mất passkey (vd cài lại Windows): xoá `<data>/passkeys.json`, restart → đăng ký lại bằng mã setup mới.

### Giao diện, Sáng / Tối, ngôn ngữ

- Ba giao diện hoàn chỉnh: **Hải đăng** (mặc định: menu trái, bảng; mô tả bên dưới), **Bầu trời** (kính mờ, trời đổi màu theo giờ) và **Bàn điều khiển** (nhôm / graphite như một bàn điều khiển: phím bấm, đèn LED, đồng hồ kim cho hạn mức, cột VU cho token). Mỗi giao diện có **Theo máy / Sáng / Tối**.
- **Ngôn ngữ**: **English** (mặc định) hoặc **Tiếng Việt**, cho mọi giao diện và mọi câu báo lỗi. Chữ của Claude Code (gợi ý `/usage`), CLI `claude-switch` và cửa sổ console không đổi theo.
- Chọn ở nút **Giao diện** (🎨, "Appearance") phía trên bên phải, có trên **mọi trang**; "Hải đăng" có thêm phím **EN / VI** và ☀ / ☾ ngay trên thanh. Đổi màu áp ngay; đổi giao diện hoặc ngôn ngữ thì trang tải lại. Các tab khác của app đang mở cũng đổi theo.
- Lưu trên server (`app.db`): mọi trang, mọi trình duyệt dùng chung một lựa chọn, không nháy màu khi mở trang. Trang chủ "Hải đăng" đang khoá vẫn đổi được ngôn ngữ và màu; lựa chọn được lưu khi bạn mở khoá.

#### Giao diện "Hải đăng" (mặc định)

Menu trái có 4 trang; phím `1`–`4` chuyển trang, `/` vào ô lọc, `↑` `↓` chọn hàng, `Enter` mở.
- **Tổng quan** (`/manage/`): account đang dùng cạnh hải đăng → "Cần chú ý" (hạn mức ≥ 80%, account mất kết nối, thư mục project không còn) → account khác (bấm **Dùng** để chuyển) → conversation gần đây của mọi project.
- **Accounts** (`/manage/accounts/`): danh sách bên trái; bên phải là hạn mức, biểu đồ 7 ngày (mỗi chấm là một lần đọc `/usage` thật), thư mục làm việc, kho token, đăng xuất / xoá.
- **Projects** (`/manage/projects/`): conversation của mọi project trong một bảng: lọc, sắp xếp, gập từng project, **Tiếp tục** ngay trên hàng.
- **Usage** (`/manage/usage/`): tổng token, 14 ngày, theo model, và thứ đang ngốn hạn mức.

"Memory dùng chung" chỉ có ở hai giao diện kia. Phần mô tả bên dưới là của hai giao diện đó.

### Trang Accounts (`/manage/`)

Thanh trên cùng giống hệt trang Projects (chip account, Ctrl K, Cài đặt, Khoá); nút Giao diện ở góc màn hình như mọi trang. Thứ tự: **Đang dùng → Token usage → Đang ngốn hạn mức → Account khác → Memory dùng chung**. Giải thích, nguồn số liệu để trong ⓘ (rê chuột).

- **Thẻ "Đang dùng cho cả máy"**: account có token trong `~/.claude`. Hai đồng hồ **Phiên / Tuần** từ `/usage` (vòng tròn ở "Bầu trời", kim ở "Bàn điều khiển") (≥80% vàng, ≥95% đỏ), đếm ngược tới giờ reset Claude báo, phiên / tuần đã qua bao lâu (lúc đọc số liệu), hạn mức khác (vd Opus) ở chân thẻ. Nút **Mở Claude** · **Tiếp tục session** (`claude --resume` không id: picker `/resume` của chính Claude Code, bạn tự chọn) · **Đăng xuất** (luôn `--dangerously-skip-permissions`); ô **Thư mục** ngay dưới các nút là nơi terminal mở (để trống = home, nhớ theo trình duyệt). Nút **↻** cạnh "Cập nhật HH:MM" lấy lại ngay hạn mức (bỏ qua cache) và token usage.
- **Token usage** của account đang dùng: hôm nay / 7 ngày / 30 ngày, biểu đồ 14 ngày, tỷ lệ theo model.
- **Đang ngốn hạn mức** (phần "What's contributing to your usage?" của `/usage`): 24 giờ và 7 ngày qua, số request / session, gợi ý của Claude (nguyên văn) kèm % usage liên quan, skill / subagent / MCP server dùng nhiều.
- **Account khác** (lưới thẻ): trạng thái **Sẵn sàng / Mất kết nối / Sai account**, 2 thanh đo Phiên / Tuần.
  - **⇄ Dùng account này**: popup liệt kê **mọi tiến trình Claude Code** sẽ bị đóng → **Đóng hết & chuyển**. Có session mới trong lúc xem thì server từ chối (409) và hiện danh sách mới. Không cần Windows Hello.
  - **⚡ Bắt đầu phiên**: gửi `Hi` bằng `claude -p` (Haiku, không tool/MCP, không tạo transcript, chạy trong thư mục temp) để phiên usage 5 giờ của account bắt đầu ngay. Chỉ ghi lại giờ bấm; **không** suy ra giờ reset.
  - **Kết nối lại** (mất kết nối / sai account): phải đăng nhập đúng account cũ (cùng `accountUuid`); chọn nhầm thì kho token được khôi phục nguyên trạng.
  - **Chi tiết**: kho token (nút copy), lần bắt đầu phiên gần nhất, hạn mức khác, **Đăng xuất**, **Xoá** (bắt buộc Windows Hello, gắn với `delete:<id>`; tuỳ chọn xoá luôn kho token).
- **+ Kết nối account** → đăng nhập Claude → kiểm tra Tên/Email/Gói → **Lưu**. Account trùng bị chặn.
- **Lúc tải:** số liệu thật của lần trước hiện ngay ở dạng mờ kèm "đang cập nhật…"; lần đầu là hình dáng mờ. Không bao giờ có số giả. Số mới về thì số **chạy** từ số cũ sang (vd 6% → 60%), vòng đo và thanh trượt theo (tắt khi Windows bật "giảm chuyển động").
- Banner chỉ xuất hiện khi switch **bị khoá** để tránh mất token.

### Trang Projects (`/manage/projects/`)

Lối tắt tới thư mục dự án: bấm một nút là mở terminal chạy Claude Code đúng chỗ, bằng account đang dùng cho cả máy.

- **Thanh trên cùng**: chuyển trang Accounts / Projects; chip account cho biết terminal sẽ mở bằng email nào + % Phiên / Tuần lần đo gần nhất (bấm để sang Accounts). Chưa có account trên máy: chip vàng, không mở được.
- **Thẻ project**: tên, thư mục, nhánh git, "Lần cuối" (lần Claude Code ghi conversation hoặc lần mở từ dashboard, lấy cái mới hơn), số session đang chạy trong thư mục.
  - **+ Mới**: conversation mới (chưa từng dùng: **▶ Mở Claude**). Tiếp tục một conversation: bấm tên project rồi chọn nó (không còn "↻ Tiếp tục" đoán conversation gần nhất, quyết định 53).
  - **⋯**: đổi tên, thư mục, màu, ghim lên đầu, **Bỏ khỏi danh sách** (bấm 2 lần; chỉ xoá lối tắt, thư mục và conversation không bị đụng).
  - Thư mục bị dời / xoá: thẻ xám + **Sửa đường dẫn**.
- **+ Thêm project**: **Chọn thư mục…** mở hộp thoại chọn thư mục của Windows (trên máy chạy dashboard), hoặc chọn từ các thư mục Claude Code từng mở (3 dòng gọn, "Xem thêm" cho phần còn lại); "Dán đường dẫn" để dự phòng (điện thoại luôn dùng cách này). Thư mục được kiểm tra (dùng được, nằm trong repo git → gợi ý dùng gốc repo, đã có trong danh sách); chỉ cần gõ **tên gợi nhớ** (mặc định = tên thư mục). Lần đầu: trang gợi ý sẵn các thư mục này, một cú bấm để thêm.
- **Ctrl K** (mọi trang quản lý): gõ tên project (không cần dấu) → **Enter** mở trang project (chọn conversation), **Shift Enter** conversation mới.
- **Nút Cài đặt** (góc phải, icon thanh trượt): Claude Code mở bằng PowerShell hoặc Windows Terminal (tab mới). Ẩn trên điện thoại vì terminal chỉ mở trên máy tính.
- **Bấm tên (hoặc biểu tượng) project** → trang của project (thanh trên cùng giống hệt trang Projects). Cột trái: tên project, nút **+ Mới** (conversation mới, ở mọi tab) và 3 tab **Conversations · Source · Harness**; tab nằm trong địa chỉ trang (Back / F5 giữ tab). Khung làm việc rộng tối đa 1200px.
  - **Conversations** (mặc định): các conversation Claude Code đang giữ cho thư mục này và thư mục con, **giống `/resume` của Claude Code** (bỏ session `claude -p` / Agent SDK / mở đầu bằng `/loop`; tiêu đề = tên đã đặt > tiêu đề Claude Code tự đặt > prompt đầu). Nhóm Hôm nay / Hôm qua / Tuần này / Cũ hơn; mỗi dòng: giờ · số lượt · nhánh git · thư mục con, "Đang chạy", ★, nhãn VS Code. Ô tìm không cần dấu; nút ★ / ● lọc; gõ **`ẩn:`** để xem conversation đã ẩn. Khung phải: ★ và **Ẩn** (chỉ là dữ liệu của dashboard, không đụng transcript). Project lồng nhau: conversation thuộc project sâu nhất. Lần đầu dashboard đọc transcript ở nền ("Đang đọc conversation (12/63)…").
  - **Source**: cây thư mục cao hết màn hình (tag **Claude** / **Agent** cho file Claude Code đọc), thư mục trước, bấm ▶ mới tải tầng con, chỉ đọc. Bấm file → xem nội dung (chữ, có số dòng, ≤ 200 KB; lớn hơn hoặc không phải chữ → nút mở VS Code). Nút **VS Code**, **Explorer**, **copy đường dẫn**.
  - **Harness**: Claude Code đọc gì trong project: CLAUDE.md / AGENTS.md…, `.claude/` rules · skills · agents · commands (kèm số lượng, mục chưa có thì mờ), settings; bấm file → xem như Source, bấm thư mục → mở ngay tại chỗ (cây Source cũng mở theo).
  - **Không bao giờ hiện**: file nhạy cảm (`.env*`, khoá, chứng chỉ, `.credentials.json`…), rác (`.git`, `node_modules`, `dist`…) và mọi thứ `.gitignore` loại. Danh sách: `src/infrastructure/project-files/excluded-entries.json` (quyết định 45).
  - Chọn một conversation → khung phải hiện **các lượt gần nhất** (prompt của bạn nguyên văn, chữ của Claude dạng **Markdown**: tiêu đề, bảng, danh sách, khối code…, dòng `🔧 Read × 6 · Edit × 2`; không bao giờ hiện kết quả tool / thinking), **Xem cũ hơn** ở trên. Giống `/resume` của Claude Code: chỉ nhánh đang dùng (nhánh đã rewind không hiện), qua cả mốc tóm tắt hội thoại. Dòng không có tiêu đề (chỉ chạy `/usage`…) bị ẩn (quyết định 53).
  - **▶ Tiếp tục** (`claude --resume <id>`) / **⑂ Bản sao** (`--fork-session`, bản gốc giữ nguyên) mở **đúng conversation đã chọn**, ở thư mục Claude Code cất nó (mất thì ở gốc project). Đang mở ở terminal khác → hỏi **Vẫn mở / ⑂ Mở bản sao / Huỷ**; đang chạy nền (`--bg`) → chỉ mở được bản sao. Claude Code đổi định dạng → không đọc được lượt nhưng vẫn Tiếp tục / Bản sao được.
  - **⑂ Rẽ nhánh từ đây** dưới mỗi lượt (trừ lượt cuối): tạo conversation **mới** chỉ gồm các lượt từ đầu **tới hết lượt đó** rồi mở terminal để hỏi tiếp (`1→2→3→4→5`, rẽ sau lượt 3 → `1→2→3→6→7`); bản gốc giữ nguyên. Popup nói trước: code trên máy **không** quay lại, memory của project dùng chung, prompt đầu phải đọc lại context. Nhánh hiện dòng **"⑂ Rẽ nhánh từ «…» · sau lượt N"** (bấm để về bản gốc). Làm bằng Agent SDK `forkSession` có tài liệu (plan 09, quyết định 64); mọi lần rẽ ghi vào bảng `turn_branches` để tracking. SDK hỏng / đổi API → nút tự ẩn, Tiếp tục / Bản sao vẫn chạy.
- Dashboard **không tự đoán "conversation mới nhất"** ở đâu cả (quyết định 53): thẻ project chỉ có **+ Mới**, bấm tên để vào chọn conversation; Ctrl K **Enter** mở trang project, **Shift Enter** mới.

### Switch account: một account cho cả máy (`claude-switch`)

Tại một thời điểm **chỉ một account đang dùng**, áp dụng cho mọi terminal (PowerShell, cmd, Git Bash), VS Code, mọi session mới, tới lần switch sau. Không còn mỗi cửa sổ một account.

- **Cơ chế:** mọi session dùng chung **một** config `~/.claude` + `~/.claude.json` (không đặt `CLAUDE_CONFIG_DIR`). Switch chỉ **chuyển token**: token của account đang dùng → kho `~/.claude-<id>` của nó; token của account đích → `~/.claude`. Kèm hồ sơ (`oauthAccount`) và vài cache theo account trong `~/.claude.json`. Mỗi token chỉ nằm **một chỗ** (Claude xoay vòng refresh token, 2 bản copy sẽ làm 1 bản mất hiệu lực).
- Lịch sử, memory, trust thư mục, MCP, settings, skills **dùng chung**, nên switch xong `claude --continue` vẫn thấy đủ conversation. Không copy conversation qua lại nữa.
- **Account đang dùng không lưu ở đâu cả**: là account có `accountUuid` đang đăng nhập trong `~/.claude`. Dashboard và CLI luôn khớp nhau.
- Switch **đóng mọi tiến trình Claude Code**, không ngoại lệ (quyết định của chủ máy): session tương tác, chạy nền, VS Code, `claude -p`, cầu nối Claude in Chrome (Chrome tự mở lại khi cần), và cả session mà dashboard/CLI đang chạy bên trong (session đó được đóng riêng, không kèm cây con, để tiến trình đang switch sống tiếp). Không đụng app Claude Desktop. Transcript ghi liên tục nên `claude --continue` mở lại được.
  - Danh sách lấy từ tiến trình hệ điều hành, mô tả thêm bằng `claude agents --json` (lệnh chính thức của Claude Code: tên session, thư mục, trạng thái).
  - **Khoá chung** `<data>/account-switch.lock` cho dashboard và CLI: trong lúc switch không chạy `claude -p` (hạn mức, Bắt đầu phiên), đăng nhập hay đăng xuất.
  - **Tất cả hoặc không**: mọi file bị đụng được chụp lại trước; ghi lỗi giữa chừng hoặc kiểm tra sau khi ghi không khớp → khôi phục nguyên trạng từng byte.
  - **Sống sót khi bị tắt ngang** (mất điện, kill tiến trình): trước khi ghi, switch ghi một journal `<data>/operations/<id>.json` (chỉ fingerprint, không token). Lần chạy sau (server hoặc CLI) xem token đang nằm đâu: đã sang account đích thì hoàn tất, còn ở account cũ thì trả lại như trước, không rõ thì giữ journal và in cảnh báo để kiểm tra tay.
- **Lần switch đầu** tự gộp dữ liệu cũ của các thư mục account kiểu cũ (`~/.claude-acc-N` có `projects/`, `history.jsonl`…) vào `~/.claude`, mỗi thư mục một lần (đánh dấu bằng `.merged-into-live.json`). Không xoá, không ghi đè: file khác nhau thì giữ cả hai (`*.from-<id>`).
- Xoá account kèm thư mục kho mà kho đó còn dữ liệu kiểu cũ **chưa gộp** → bị từ chối (switch một lần để gộp, hoặc xoá mà giữ thư mục).
- Nếu `~/.claude` đang đăng nhập một account **không có** trong dashboard (vd tự `/login` trong Claude), switch từ chối để không mất token đó.

```powershell
# Thêm vào $PROFILE (notepad $PROFILE)
. "<đường dẫn>\claude-account-dashboard\scripts\claude-switch.ps1"

claude-switch                          # danh sách, * = đang dùng
claude-switch binh.tran                # switch cả máy + picker /resume của Claude Code (tự chọn conversation)
claude-switch binh.tran -New           # switch + conversation mới
claude-switch binh.tran -Session <id>  # switch + resume đúng conversation đó
claude-switch binh.tran -Yes           # không hỏi [y/N] trước khi đóng các tiến trình Claude Code
```

Luôn mở Claude với `--dangerously-skip-permissions`. Phần lõi là `scripts/claude-switch.mjs` (Node, không phụ thuộc shell): từ cmd/Git Bash dùng `node <...>\scripts\claude-switch.mjs switch <email>` rồi gõ `claude`.

**Kiểm tra tương thích Claude Code.** Switch chuyển các file `.credentials.json`; nếu Claude Code đổi cách lưu token (macOS dùng Keychain, hoặc file không còn khoá `claudeAiOauth`), switch **bị khoá** (`SWITCH_BLOCKED_INCOMPATIBLE`) thay vì "thành công" mà không chuyển gì. Kiểm tra chạy trước mỗi lần xem trước/switch (dashboard và CLI). Dashboard chỉ hiện banner khi switch **bị khoá**; cảnh báo không đổi gì cho chủ máy (vd Claude Code mới hơn bản đã kiểm chứng) không hiện trên trang (quyết định 10/10/2026), xem bằng `doctor`. `node scripts/claude-switch.mjs doctor` in phiên bản, trạng thái switch và các key trong `~/.claude.json` trông như thuộc account nhưng chưa được phân loại (danh sách key: `src/infrastructure/claude-code/account-scoped-state-keys.json`).

### Memory dùng chung theo dự án

Mặc định auto memory của Claude Code nằm trong thư mục config của **từng account** (`<configDir>/projects/<dự án>/memory`), nên đổi account là mất memory. Bật tính năng này cho một dự án thì mọi account dùng chung `<dự án>/.claude/memory`.

- Cơ chế: ghi setting chính thức `autoMemoryDirectory` vào `<dự án>/.claude/settings.local.json` (giữ nguyên các setting khác). Claude Code tự đọc file này, nên áp dụng cho **cmd, PowerShell, Git Bash, VS Code…** và mọi account.
- Bật **từng dự án** qua dashboard: **+ Bật cho dự án** → chọn thư mục (gợi ý từ các dự án Claude Code từng mở) → **Kiểm tra** (xem trước) → **Windows Hello**.
- Khi bật: gộp memory riêng cũ của các account vào thư mục chung. File trùng tên mà khác nội dung được giữ cả hai (`*.from-<account>.md`). Memory riêng cũ vẫn giữ làm bản dự phòng.
- Git repo: thêm `.claude/memory/` và `.claude/settings.local.json` vào `.git/info/exclude`, nên không commit nhầm thông tin cá nhân.
- **Tắt**: chỉ xoá `autoMemoryDirectory`. File memory vẫn còn trong dự án.
- ⚠️ Mỗi account phải **trust** thư mục dự án một lần (Claude Code hỏi khi mở lần đầu) thì setting mới có hiệu lực. Dashboard hiện trạng thái trust của từng account.

### Cache guard: cảnh báo trước khi gửi prompt vào session đã nguội

Add-on cho chính Claude Code (mọi project), không chạy trong dashboard. Cài / gỡ:

```powershell
node scripts/cache-guard/install-cache-guard.mjs              # thêm statusLine + hook UserPromptSubmit vào ~/.claude/settings.json (sao lưu settings.json.before-cache-guard)
node scripts/cache-guard/install-cache-guard.mjs --uninstall  # gỡ đúng phần của nó
```

- **Thanh trạng thái**: `● cache ấm · còn 42 phút · 690K` / `◐ cache sắp nguội` / `○ cache nguội · lượt tới ghi lại 664K` (số liệu `prompt_cache` của Claude Code).
- **Chặn**: cache nguội và lượt tới phải ghi lại ≥ 100K token → prompt không được gửi (không tốn usage), kèm lựa chọn `/clear` + handoff, `/compact`. Vẫn muốn gửi: gửi lại đúng prompt trong 3 phút. Lệnh `/…` luôn qua.
- Chưa có dữ liệu (session mở trước khi cài, VS Code, `-p`) → không chặn. Đã có `statusLine` khác → installer giữ nguyên nó và báo (hook khi đó luôn cho qua).
- Tuỳ chỉnh: `CACHE_GUARD_MIN_TOKENS` (ngưỡng), `CACHE_GUARD_OFF=1` (tắt). Vì sao cần: `learning/case-studies/2026-10-25-sample-app-continue.html`.

### Sổ tay Claude Code

Đã gỡ ngày 10/10/2026 (không đúng dự định ban đầu, sẽ làm lại theo plan mới). Nội dung cũ (`handbook/*.md`, sơ đồ setup, bảng cơ chế) còn trong git: `git show 9cb195c:handbook/07-tips-cua-toi.md`, `git checkout 9cb195c -- handbook web/handbook`.

## Độ chính xác dữ liệu

Nguyên tắc: chỉ hiển thị số liệu **lấy trực tiếp** từ Claude Code hoặc **cộng thẳng** từ số đó. Không suy đoán.

| Thông tin | Nguồn | Độ tin cậy |
|---|---|---|
| Tên, email, tổ chức | `.claude.json` → `oauthAccount` (Claude Code lấy từ Anthropic) | Cao. Có thể cũ đến lần Claude Code làm mới hồ sơ tiếp theo |
| Gói (PRO/MAX…) | `.credentials.json` → `subscriptionType`, `rateLimitTier` | Cao |
| "Đang kết nối" | Có token trong `.credentials.json` | Chỉ kiểm tra trên máy, không hỏi Anthropic token còn hiệu lực |
| Token usage | Tổng `usage` mà API trả về, trong log `~/.claude/projects/**/*.jsonl` | Số đúng. **Toàn máy, mọi account** (log dùng chung, Claude Code không ghi account nào gửi), nên chỉ hiện ở account đang dùng. Không gồm claude.ai / máy khác. Log bị Claude Code xoá sau ~30 ngày |
| Số lớn ở ô usage | Input + Output + Cache write (không tính Cache read) | Tổng dùng để hiển thị, **không phải** chỉ số hạn mức của Anthropic |
| Conversation của project | Transcript `~/.claude/projects/<slug>/<id>.jsonl` (vị trí, tên file theo tài liệu Claude Code; nội dung dòng là định dạng nội bộ, đọc trong ACL, kiểm theo version) | Tiêu đề, prompt, số lượt, các lượt đọc lại: đúng như Claude Code ghi (chữ rất dài bị cắt, xem đủ trong Claude Code). Nhánh đang dùng theo cây `parentUuid` (kiểm trên 279 transcript thật: khớp lá của Claude Code 278/279). Định dạng đổi → dòng hiện "(Claude Code đổi định dạng)", vẫn Tiếp tục được. Claude Code xoá transcript (~30 ngày) → dashboard xoá theo |
| Hạn mức phiên / tuần (% + giờ reset) | Lệnh `/usage` của Claude Code (`claude -p "/usage"`, 0 token) | Cao: số của Anthropic, gồm claude.ai + máy khác. Dashboard chỉ đổi định dạng (giờ địa phương, "còn X giờ"). Cache ~90s; nút **↻** đọc lại ngay |
| Đang ngốn hạn mức | Cùng lệnh `/usage` | Ước tính của Claude Code, **chỉ session trên máy này**; các % chồng nhau, không cộng lại thành 100% |

Hạn mức **chỉ** lấy từ `/usage`, không bao giờ suy ra từ log (log không thấy usage trên claude.ai hay máy khác). `/usage` trả về chữ, được tách thành số trong `src/infrastructure/claude-code/usage-text-parser.ts`; nếu Claude Code đổi định dạng, dashboard hiện nguyên văn thay vì số sai.

## Dữ liệu trên máy

Trạng thái của dashboard nằm **ngoài thư mục code** (không đồng bộ lên OneDrive cùng code), gọi tắt là `<data>`: Windows `%LOCALAPPDATA%\claude-account-dashboard`, macOS `~/Library/Application Support/claude-account-dashboard`, Linux `$XDG_STATE_HOME/claude-account-dashboard`. Server in đường dẫn này lúc khởi động. Bản cũ để ở `<app>/data/` + `<app>/accounts.json`: lần chạy đầu (server hoặc `claude-switch`) tự chuyển sang, kiểm tra từng byte rồi mới xoá bản cũ; file trùng tên mà khác nội dung thì giữ cả hai và in cảnh báo.

- `<data>/app.db` (SQLite, kèm `app.db-wal`, `app.db-shm`): danh sách account (snapshot hồ sơ, ngày kết nối), lần "Bắt đầu phiên" gần nhất, lịch sử số `/usage` (30 ngày, chỉ khi số đổi), nhật ký thao tác nhạy cảm (switch, kết nối, đăng xuất, xoá, bật/tắt memory dự án; không có token), các dự án bật memory dùng chung, cài đặt (`/api/settings`), project + lịch sử mở terminal, **index conversation** (cache của transcript Claude Code, dựng lại được; lưu đoạn ≤ 300 ký tự của prompt đầu và cuối để tìm, quyết định 47) và **★ / ẩn** của từng conversation (xoá theo khi Claude Code xoá transcript, quyết định 49). Server và `claude-switch` dùng chung file này. File hỏng hoặc do bản dashboard mới hơn tạo → báo lỗi, không bao giờ tạo file mới đè lên.
- Chuyển từ JSON (một lần, tự động lúc server hoặc `claude-switch` khởi động): `accounts.json`, `session-activations.json`, `shared-memory-projects.json`, `audit.jsonl` được chép vào `app.db`, kiểm tra lại từng bản ghi, rồi **đổi tên** thành `*.imported-into-app-db.*` (không xoá; xoá tay khi yên tâm). `accounts.json` hỏng → dừng khởi động, không ghi gì. Bảng đã có dữ liệu thì không gộp, chỉ in cảnh báo.
- `<data>/account-switch.lock`: chỉ tồn tại trong lúc switch (pid + mục đích). Tiến trình giữ khoá đã chết thì khoá tự bị thu hồi.
- `<data>/operations/`: journal của switch đang chạy (mỗi lần một file, chỉ fingerprint + đường dẫn). Bình thường rỗng; còn file nghĩa là có lần switch bị tắt ngang mà chưa khôi phục tự động được.
- `CAD_DATA_DIR` / `CAD_ACCOUNTS_FILE`: đổi chỗ lưu `<data>` (gồm `app.db`) / chỗ tìm `accounts.json` cũ để chuyển vào DB (test, bản copy `PORT=4399`); khi đặt thì không chuyển thư mục cũ trong `<app>/`.
- `CAD_HOME`: home tạm thay cho `~` (test): `~/.claude`, `~/.claude.json`, các kho `~/.claude-<id>` đều nằm trong đó, và `claude` do app mở cũng dùng home này.
- `<data>/passkeys.json`: public key passkey (cố ý **không** vào `app.db`: cổng đăng nhập không phụ thuộc DB). File hỏng → dashboard báo lỗi, không bao giờ coi là "chưa có passkey".
- `<data>/logs/server.log` + `server.err.log`: output console của server khi chạy ngầm bằng autostart (mã setup passkey, cảnh báo khôi phục switch); lần chạy trước ở `*.prev.log`.
- `~/.claude` + `~/.claude.json`: config **duy nhất** mọi session dùng, chứa token của account đang dùng.
- Kho token `~/.claude-<id>` (account cũ `a` không có `configDir` → `~/.claude-a`): `.credentials.json` + `.claude.json` (hồ sơ, `hasCompletedOnboarding`) khi account **không** dùng. Dashboard chạy `/usage` và Activate bằng kho này. Thư mục account kiểu cũ (có `projects/`, junction…) được gộp vào `~/.claude` ở lần switch đầu, sau đó chỉ còn là kho.
- `~/.claude/backups/.claude.json.before-switch`: bản `~/.claude.json` ngay trước lần switch gần nhất.

## Tài liệu cho người phát triển và AI agent

| Đọc | Khi |
|---|---|
| `AGENTS.md` (Claude Code nạp qua `CLAUDE.md`) | Luôn: luật bất biến, cách làm việc, Definition of Done |
| `docs/project-overview-pdr.md` | Tầm nhìn, mục tiêu, những gì không làm |
| `docs/design-guidelines.md` | Mọi thay đổi giao diện (vibe, quy ước hiển thị) |
| `docs/system-architecture.md` | Các tầng, switch, ACL Claude Code, dữ liệu |
| `docs/code-standards.md` | OOP/SOLID ở dự án này, cách thêm tính năng |
| `docs/claude-code-integration.md` | **Mọi tính năng đụng Claude Code** (Harness…): 2 tiêu chí bắt buộc + quy trình |
| `docs/feature-workflow.md` | **Mọi feature**: plan ↔ test, mỗi việc một cách làm, tự review trước khi báo xong |
| `docs/decisions.md` | Vì sao một thứ hoạt động như vậy |
| `docs/project-roadmap.md` | Đã xong / tiếp theo / câu hỏi mở |
| `docs/codebase-summary.md` | File nào làm gì |
| `docs/deployment-guide.md` | Chạy, phát triển, sandbox, sự cố |
