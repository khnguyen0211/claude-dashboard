# Hướng dẫn dùng claude-switch

`claude-switch` đổi **account Claude của cả máy**. Tại một thời điểm chỉ có **một account đang dùng**, áp dụng cho mọi terminal (PowerShell, cmd, Git Bash), VS Code, mọi session mới, cho tới khi switch sang account khác. Không còn cảnh cửa sổ này account A, cửa sổ kia account B.

> [!IMPORTANT]
> Switch **đóng mọi tiến trình Claude Code đang chạy**, không chừa cái nào: mọi session (kể cả session mà cửa sổ này đang chạy bên trong), session chạy nền, VS Code, cầu nối Claude in Chrome (Chrome tự mở lại khi cần). Lý do: chúng giữ token cũ và sẽ ghi đè. App Claude Desktop không bị đụng tới.
> Trước khi đóng, `claude-switch` in danh sách và hỏi `[y/N]`; thêm `-Yes` để khỏi hỏi. Conversation không mất: mở lại bằng `claude --continue` hoặc chính `claude-switch`.

## Dùng nhanh

| Muốn | Gõ |
|---|---|
| Xem account nào đang dùng | `claude-switch` (dấu `*` = đang dùng) |
| Hết usage, đổi account và **làm tiếp** conversation đang dở | `claude-switch pnknguyen0211@gmail.com` |
| Đổi account và mở **conversation mới** | `claude-switch pnknguyen0211@gmail.com -New` |
| Đổi account và mở đúng một conversation | `claude-switch <email> -Session <id>` |
| Đổi account, không hỏi trước khi đóng các tiến trình Claude Code | `claude-switch <email> -Yes` |
| Chỉ mở lại Claude (không đổi account) | `claude-switch <email của account đang dùng>` |
| Kiểm tra trong Claude | `/status`, hoặc `claude auth status --text` |

Không cần gõ đủ email: `claude-switch pnknguyen` là đủ nếu không trùng account khác. Gõ vài chữ rồi bấm **Tab** để tự điền. `-New` đặt trước hay sau email đều được.

Claude luôn được mở với `--dangerously-skip-permissions`.

Trên dashboard: nút **⇄ Dùng account này** làm đúng việc đó: hiện danh sách tiến trình sẽ bị đóng, bấm **Đóng hết & chuyển** (không mở terminal, không cần Windows Hello).

## Các tình huống hay gặp

### 1. Đang làm dở thì hết usage

```powershell
/exit                                  # thoát Claude, vẫn đứng ở thư mục dự án
claude-switch pnknguyen0211@gmail.com  # cả máy sang account mới + mở lại conversation vừa rồi
```

Conversation mở lại đầy đủ lịch sử, giờ chạy bằng account mới. Các cửa sổ khác mở `claude` sau đó cũng dùng account mới.

> [!TIP]
> Lượt hỏi đầu tiên sau khi switch tốn usage của account mới (Claude đọc lại toàn bộ lịch sử). Conversation đã rất dài thì `/compact` ngay sau khi switch.

### 2. Account cũ có usage lại, muốn quay về

```powershell
claude-switch khnguyen.learning@gmail.com
```

Không cần mang gì qua lại: mọi account dùng chung lịch sử trong `~/.claude`.

> [!TIP]
> Dùng luân phiên mượt hơn: khi bắt đầu dùng account A, bấm **⚡ Bắt đầu phiên** cho account B trên dashboard. Phiên usage của B bắt đầu chạy từ lúc đó, nên khi A hết usage và switch sang B thì B đã gần tới lúc được làm mới.

### 3. Sau khi switch, gõ `claude` thường thì sao?

Dùng account vừa switch, ở **mọi** cửa sổ (kể cả cửa sổ mới, cmd, VS Code), cho tới lần switch sau.

## Tham số

| Tham số | Ý nghĩa |
|---|---|
| `<email>` | Account muốn dùng. Đủ email hoặc một phần, không phân biệt hoa thường |
| `-New` | Mở conversation mới |
| `-Session <id>` | Mở đúng conversation `<id>` (tên file `.jsonl` trong `~/.claude/projects/<thư mục>/`) |
| Tham số khác | Chuyển thẳng cho `claude`, ví dụ `claude-switch <email> -p "câu hỏi"` |

## Lệnh hoạt động thế nào

Mọi session dùng **một** config: `~/.claude` + `~/.claude.json`, không đặt `CLAUDE_CONFIG_DIR`. Mỗi account có một **kho token** `~/.claude-<id>` để cất token khi không dùng.

1. Tìm account theo email trong `accounts.json` của dashboard.
2. Đóng mọi session Claude Code đang chạy.
3. Lần đầu: gộp dữ liệu cũ của các thư mục account kiểu cũ (`~/.claude-acc-1/projects`, history, checkpoint, trust) vào `~/.claude`. Không xoá, không ghi đè; khác nhau thì giữ cả hai (`*.from-<id>`).
4. Chuyển token: token đang dùng → kho của nó; token account đích → `~/.claude` (kèm hồ sơ `oauthAccount` trong `~/.claude.json`). Mỗi token chỉ nằm một chỗ.
5. Bỏ `CLAUDE_CONFIG_DIR` của cửa sổ này (nếu còn từ kiểu switch cũ), rồi chạy `claude --dangerously-skip-permissions --resume <id>`. `<id>` là conversation **mới nhất có câu trả lời** của thư mục đang đứng; session chỉ gõ `/status`, `/usage`… bị bỏ qua. Thư mục chưa có conversation thì mở mới.

> [!NOTE]
> "Account đang dùng" không lưu ở đâu cả: là account đang đăng nhập trong `~/.claude`. Dashboard và lệnh luôn khớp nhau.

## Mode khi mở Claude

- `claude-switch` và nút **Mở Claude / Tiếp tục session** trên dashboard luôn thêm `--dangerously-skip-permissions`.
- Gõ `claude` thường thì mode lấy từ `~/.claude/settings.json` (giờ chỉ còn **một** file cho mọi account):

```json
"permissions": { "defaultMode": "bypassPermissions" }
```

- `skipDangerousModePermissionPrompt: true` chỉ bỏ hộp cảnh báo khi bật bypass, **không** tự bật bypass.

> [!WARNING]
> Từ Claude Code 2.1.291 có hộp thoại **một lần** mời "chuyển mode mặc định sang auto mode". Đồng ý thì Claude Code ghi `defaultMode: "auto"` vào `settings.json` và bắt đầu hỏi quyền liên tục. Ngày 06/10/2026 đã bị như vậy và đã sửa lại. Gặp hộp thoại đó thì chọn **từ chối**.

> [!WARNING]
> `permissions.blockReadsOutsideWorkingDirectories: true` bắt Claude xin phép **mỗi lần đọc file ngoài thư mục dự án**, **kể cả khi đang bypass**. Đã gỡ ngày 06/10/2026, không thêm lại.

## Cài đặt (đã làm trên máy này)

- Script: `claude-account-dashboard/scripts/claude-switch.ps1` (gọi `claude-switch.mjs`, cần Node)
- Nạp tự động bằng 1 dòng ở cuối `$PROFILE` (mở bằng `notepad $PROFILE`):

```powershell
. "C:\Users\pnkng\OneDrive\Desktop\Hiptech\claude-custom\claude-account-dashboard\scripts\claude-switch.ps1"
```

- Cửa sổ PowerShell mở **trước** khi cài thì chạy `. $PROFILE` một lần để có lệnh.
- cmd / Git Bash: `node "<...>\scripts\claude-switch.mjs" switch <email>` rồi gõ `claude`. Account áp dụng cho cả máy nên switch ở đâu cũng được.

## Xử lý lỗi

| Thông báo / hiện tượng | Nguyên nhân & cách xử lý |
|---|---|
| `Not a terminal: re-run with --yes ...` | Lệnh chạy không có terminal để hỏi (vd từ script). Thêm `-Yes` |
| `Dang co mot lan chuyen account khac` | Dashboard hoặc cửa sổ khác đang switch. Chờ vài giây rồi gõ lại |
| `Co session Claude Code moi mo sau khi ban xem danh sach` | Vừa có session mới mở trong lúc hỏi `[y/N]`. Lệnh in danh sách mới, gõ lại |
| `Switch that bai, da khoi phuc nguyen trang` | Ghi file lỗi giữa chừng (vd file bị khoá). Không có gì thay đổi, gõ lại |
| `Kho ... dang giu token cua mot account khac` | Kho của account đích bị đăng nhập nhầm account. Bấm **Kết nối lại** trên dashboard và chọn đúng account |
| `Khong co account ...` / `khop nhieu account` | Email sai hoặc gõ thiếu khiến trùng. Gõ `claude-switch` để xem danh sách |
| `... chua dang nhap (khong co token ...)` | Account đích mất đăng nhập. Bấm **Kết nối lại** trên dashboard |
| `~/.claude dang dang nhap X, account nay chua co trong dashboard` | Ai đó đã `/login` account khác trong Claude. Thêm account đó vào dashboard (hoặc `/logout`) rồi switch |
| `This window still has CLAUDE_CONFIG_DIR=...` | Cửa sổ còn biến của kiểu switch cũ. Chạy `claude-switch <email>` (tự bỏ biến) hoặc mở cửa sổ mới |
| `claude-switch` không được nhận ra | Cửa sổ mở trước khi cài: chạy `. $PROFILE` |
| `No conversation in this folder yet` | Thư mục đang đứng chưa có conversation nào. `cd` đúng thư mục dự án, hoặc cứ làm mới |
| Mở ra không đúng conversation mong muốn | Lệnh lấy conversation có trả lời gần nhất. Dùng `-Session <id>`, hoặc `/resume` trong Claude để chọn |
| Lỡ tay `/login` account khác trong Claude | Không làm vậy: switch bằng `claude-switch` / dashboard để token được cất đúng kho |
