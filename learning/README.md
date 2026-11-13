# learning/ — Claude Learning

Site tài liệu cá nhân để học Claude Code qua chính công việc (xây dashboard này và các project khác).
Phong cách theo Claude Code Docs: tabs, sidebar, "Trên trang này", tìm kiếm Ctrl K, sáng/tối.
Không thuộc app dashboard: không build, không test của app đụng tới; mở thẳng `learning/index.html` bằng trình duyệt (chạy được qua `file://`, không cần server).

## Cấu trúc

```
learning/
├── index.html                 Tổng quan: bản đồ bài học
├── journal.html               Nhật ký học: mỗi sự cố thật theo ngày, mới nhất ở trên
├── concepts/                  Khái niệm cốt lõi (cơ chế, đối chiếu docs chính thức)
├── case-studies/              Thực chiến: YYYY-MM-DD-<project>-<chuyện>.html, mổ xẻ bằng số liệu
├── playbook/                  Cẩm nang: thói quen, checklist
├── reference/                 Tra cứu: thuật ngữ, cách đọc transcript
├── tools/                     Script hỗ trợ (session-usage-report.mjs)
├── _template.html             Mẫu cho bài mới
└── assets/
    ├── css/                   tokens + layout · nội dung · sơ đồ/biểu đồ
    └── js/
        ├── learning-nav-manifest.js   NƠI DUY NHẤT đăng ký bài (tab → nhóm → trang)
        ├── docs-shell-render.js       header, tabs, sidebar, eyebrow, meta, prev/next
        ├── docs-keyfacts.js           khối "con số quan trọng nhất" (vd TTL cache), định nghĩa MỘT lần, trang chèn bằng data-keyfact
        ├── docs-page-toc.js           "Trên trang này" + anchor
        ├── docs-search-dialog.js      Ctrl K, không dấu
        ├── docs-copy-actions.js       Copy page, copy code, bọc bảng
        ├── docs-theme-and-drawer.js   sáng/tối, sidebar mobile
        └── docs-bar-chart.js          biểu đồ cột chồng từ JSON trong trang
```

## Thêm một bài

1. Copy `_template.html` vào đúng thư mục; sửa `data-root` (`..` nếu nằm trong thư mục con), đường dẫn asset, `data-page`.
2. Thêm một dòng vào `assets/js/learning-nav-manifest.js` (title, summary, keywords). Sidebar, tìm kiếm, prev/next tự cập nhật.
3. Ghi một mục vào `journal.html`, link tới bài.
4. Nối bài: case study → khung `.callout.me` trong các bài khái niệm liên quan; khái niệm → `Đọc tiếp`.
5. Mở bằng trình duyệt, xem cả sáng/tối và độ rộng điện thoại.

## Quy ước nội dung

- Tiếng Việt, giữ thuật ngữ tiếng Anh của Claude Code (turn, cache write, TTL…). Code và script: tiếng Anh, ASCII.
- Mỗi kết luận có nguồn: docs chính thức (link trong `.sources`), transcript, log, số đo. Gắn `.tag.verified` / `.tag.inferred`.
- Phần cá nhân (số liệu, quan sát, ý tưởng) nằm trong `.callout.me`.
- Ghi `data-updated` và `data-verified` (phiên bản Claude Code) trên `<article>`.
- Giá tiền: giá niêm yết API, chỉ để so tỉ lệ; ghi rõ khi là ước tính.
- Màu biểu đồ cố định: cam = ghi cache, xanh = đọc cache, xanh lá = output (đã kiểm tra màu cho người mù màu, sáng/tối).
