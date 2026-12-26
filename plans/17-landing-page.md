# Plan 17 — Landing page trên GitHub Pages

> Trạng thái: **đã đăng** (26/12/2026). Quyết định 94. Mockup đã duyệt: `mockups/landing-page-v1/v1/` ("Một đêm trực").

## 0. Phạm vi
Một trang giới thiệu công khai, tĩnh, EN (mặc định) và VI, ở `https://khnguyen0211.github.io/claude-dashboard/`. Trang độc lập với app: app chạy cục bộ không phục vụ nó, nó không gọi API nào.

Ngoài phạm vi: form liên hệ, đo lượt xem, tên miền riêng, tải bản cài sẵn.

## 1. Kiến trúc
| Phần | Ở đâu | Ghi chú |
|---|---|---|
| Chữ và khung | `landing/page.html` + `landing/sections/` | Hai ngôn ngữ viết cạnh nhau `{{English\|Tiếng Việt}}`, dùng lại `applyAppearance` của server |
| Kiểu dáng | `landing/styles/` nối sau `public/styles/` (font, token màu, nút, thanh hạn mức) | Đổi màu app thì landing đổi theo ở lần build sau |
| Hành vi | `web/landing/` | Dùng lại cảnh (`web/admin/scene/`), mùa và nhạc (`web/scenery/`), phím EN / VI và sáng / tối (`web/shared/look-keys.ts`) |
| Cảnh nhiều khung | `web/landing/scene/` | Một WebGL vẽ cho 4 khung; shader là của app, thêm camera di chuyển được (`watch-shader.ts`) |
| Build | `scripts/build-landing.mjs` → `landing/dist/` (không commit) | `index.html` + `vi/index.html` + `assets/`, đường dẫn tương đối, mở được bằng bấm đúp |
| Deploy | `.github/workflows/landing.yml` | Push `develop` có đổi phần liên quan → build → GitHub Pages |

## 2. Luật riêng của trang
- **Màn đầu đọc xong trong một cái liếc**: hai câu tiêu đề và đúng một dòng mô tả. Chữ "light" sáng cùng lúc với đèn; bấm "Use" thì ánh sáng lướt qua câu thứ hai. Các phần dưới: tối đa hai câu ngắn mỗi ý.
- Hiệu ứng ở khung riêng, chạy một lần khi tới rồi nghỉ; tia đèn nghỉ ở phía không có chữ.
- Chữ không nêu con số dễ cũ (số công cụ, phiên bản). Màn hình minh hoạ: hình dáng và lời thật của app, dữ liệu mẫu `@example.com`.
- Không nói tới việc "lách" hạn mức. Có dòng "dự án độc lập, không thuộc Anthropic".
- Không tải gì từ nơi khác (font, script, đo lường).

## 3. Ma trận hành vi ↔ test
| # | Hành vi | Test |
|---|---|---|
| 1 | Build ra hai trang EN / VI, đủ chữ, không sót `{{`, mọi file được nhắc tới đều có, không gọi ra ngoài | `test/unit/project/landing-build.test.ts` |
| 2 | Mọi chữ Việt có chữ Anh bên cạnh | `test/unit/project/ui-languages.test.ts` |
| 3 | Shader của app đổi thì báo ngay, không vẽ sai lặng lẽ | `test/unit/web/landing-scene.test.ts` |
| 4 | Ngọn tháp và hòn đảo luôn nằm trọn trong phần trống giữa chữ, thanh trên và thẻ (đo từ trang: `web/landing/rooms.ts`); trăng không bị cắt | `test/unit/web/landing-scene.test.ts` |
| 5 | Đồng hồ của "một đêm" đúng giờ từng chương, qua nửa đêm | `test/unit/web/landing-scene.test.ts` |
| 6 | Bố cục 4 khổ × 2 ngôn ngữ, sáng / tối | `test/ui/landing.ui.js` |
| 6b | **Mỗi cảnh trọn trong một khung hình** trên 25 cỡ cửa sổ thật (laptop, PC, 2K, siêu rộng, chia đôi màn hình, máy tính bảng, điện thoại): màn mở đầu đủ hai thẻ, từng chương đủ màn hình, phần mùa đủ hàng phím; chữ không chạm tháp | `test/ui/landing.ui.js` |
| 7 | "Use" đổi account trong thẻ; đổi ngôn ngữ sang đúng trang; sáng / tối được nhớ | `test/ui/landing.ui.js` |
| 8 | Chương nào thì màn hình và giờ đó; chọn mùa thì cảnh đổi | `test/ui/landing.ui.js` |
| 9 | File CSS và module dưới 200 dòng | `test/unit/project/project-guardrails.test.ts` |

## 4. Việc của chủ dự án
1. GitHub → repo → Settings → Pages → **Source: GitHub Actions** (một lần).
2. Push `develop`. Tab Actions chạy "Landing page"; xong thì địa chỉ ở trên mở được.

## 5. Còn chờ quyết định
Tên sản phẩm (nhãn hiệu "Claude"), đọc lại điều khoản Anthropic về dùng nhiều account: xem `docs/project-roadmap.md`.
