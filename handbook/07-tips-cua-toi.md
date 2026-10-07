# Tips của tôi

Trang ghi chú cá nhân trong lúc học và làm với Claude Code. Bấm **Sửa** để thêm, `Ctrl+S` để lưu. Có thể sửa thẳng file `handbook/07-tips-cua-toi.md` bằng editor.

## Cú pháp hỗ trợ

- `# Tiêu đề`, `## Mục` (hiện trong mục lục bên trái), `### Mục con`
- `**đậm**`, `*nghiêng*`, dấu backtick cho code, `[link](https://...)`
- Danh sách `-` hoặc `1.`, lồng nhau bằng 2 dấu cách
- Bảng `| a | b |`, khối code bằng 3 dấu backtick (ghi tên ngôn ngữ phía sau, vd powershell)
- Hộp `> [!TIP]`, `> [!NOTE]`, `> [!WARNING]`, `> [!IMPORTANT]`

## Ghi chú

> [!TIP]
> Muốn chặn chắc chắn một hành động thì dùng `permissions.deny` / hook `PreToolUse`. `CLAUDE.md` chỉ là hướng dẫn.

- Đổi account: `claude-switch <email>` (cả máy đổi theo), kiểm tra bằng `/status`. Không dùng `/login` để đổi account.
- Chỉ có một `settings.json` / `CLAUDE.md` (trong `~/.claude`) cho mọi account.
