# Cơ chế từng thành phần

> [!NOTE]
> Sơ đồ ở trang *Bức tranh tổng quan* trả lời câu hỏi **"nằm ở đâu, áp dụng cho ai"**. Trang này trả lời **"hoạt động thế nào"**. Hai câu hỏi khác nhau: hai thứ nằm cùng thư mục `~/.claude` (vd `CLAUDE.md` và `skills/`) có thể vận hành hoàn toàn khác nhau.

## Ba câu hỏi để hiểu bất kỳ thành phần nào

1. **Khi nào nó vào context?** Luôn luôn (mọi request) · chỉ khi cần · chạy ở context riêng · không bao giờ (chương trình tự chạy).
2. **Ai kích hoạt?** Tự động · bạn gõ lệnh · Claude tự quyết theo mô tả · Claude Code chạy khi có sự kiện.
3. **Bắt buộc hay chỉ hướng dẫn?** *Hướng dẫn* = Claude đọc và cố làm theo, có thể sai. *Bắt buộc* = Claude Code thi hành, Claude không "từ chối" được.

## Bảng: ai làm gì, vào lúc nào trong một session

```widget:claude-mechanisms
```

## Bảy nhóm cơ chế

| Nhóm | Thành phần | Tốn context | Bản chất |
|---|---|---|---|
| **Luôn trong context** | CLAUDE.md, rules (không `paths:`), MEMORY.md, output style | Mọi request | Hướng dẫn |
| **Nạp khi cần** | Skills, rules có `paths:`, file chủ đề của memory | Thấp: chỉ tên + mô tả, nội dung khi dùng | Hướng dẫn |
| **Context riêng** | Subagents | Tách khỏi hội thoại chính, chỉ tóm tắt quay về | Hướng dẫn |
| **Claude Code thực thi** | Hooks, settings / permissions | Không (trừ output hook trả về) | **Bắt buộc** |
| **Tool bên ngoài** | MCP servers | Thấp: tên tool, schema khi cần | Tool có permission |
| **Đóng gói** | Plugins | Tuỳ thành phần bên trong | Gói skills/agents/hooks/MCP |
| **Trạng thái account** | Đăng nhập, `.claude.json`, lịch sử | Không | Dữ liệu |

## Chọn đúng công cụ

| Bạn muốn | Dùng | Vì sao |
|---|---|---|
| Claude **luôn** biết lệnh build, convention | `CLAUDE.md` | Nằm trong mọi request |
| Hướng dẫn chỉ cho một loại file (vd `src/api/**`) | Rule có `paths:` | Chỉ nạp khi đụng file khớp, tiết kiệm context |
| Quy trình dùng lại (`/deploy`, `/review`), tài liệu tham khảo dài | Skill | Chỉ mô tả nằm sẵn, nội dung nạp khi dùng |
| Việc phụ đọc rất nhiều file, chỉ cần kết luận | Subagent | Làm ở context riêng, không làm đầy hội thoại chính |
| Điều **phải** xảy ra mọi lần (format sau khi sửa, chặn lệnh nguy hiểm) | Hook | Claude Code chạy, không phụ thuộc Claude nhớ |
| Chặn/cho phép tool | `permissions` trong settings | Chương trình thi hành |
| Lấy dữ liệu / thao tác hệ thống ngoài (browser, DB, Slack) | MCP | Thêm tool mới cho Claude |
| Giọng văn, độ dài trả lời cho cả session | Output style | Áp cho mọi câu trả lời |
| Mang cả bộ cấu hình sang dự án/máy khác | Plugin | Cài một lần, có cập nhật |

> [!WARNING]
> "Đừng bao giờ sửa `.env`" viết trong `CLAUDE.md` hay skill chỉ là **lời nhờ**. Muốn chắc chắn, dùng `permissions.deny` hoặc hook `PreToolUse`.

## Khi trùng tên / có ở nhiều tầng

- **CLAUDE.md, rules**: nối lại, không ghi đè.
- **Skills**: managed > cá nhân (`~/.claude`) > dự án. Bản cá nhân thắng!
- **Subagents**: managed > `--agents` > dự án > cá nhân > plugin. Bản dự án thắng!
- **MCP**: local (theo dự án, trong `.claude.json`) > `.mcp.json` > user.
- **Settings**: tầng cao ghi đè giá trị; danh sách (`permissions.allow`…) gộp.
- **Hooks**: gộp, tất cả cùng chạy.

Chi tiết: trang *Thứ tự ưu tiên & cách gộp*. Nguồn: [Extend Claude Code](https://code.claude.com/docs/en/features-overview) (docs chính thức, có bảng "Context cost by feature").
