# Mockups — luật thư mục (quyết định 67, thay #56)

**Hiện tại (25/12/2026, quyết định 73): `admin-refresh-v1/v4/` "Lighthouse" được chọn**, đã vào app thành giao diện mặc định "Hải đăng" (`web/admin/`,
`web/admin-home/`); thay `re-structure-v2/v15/` (#71). Mockup cho tính năng mới (nếu chủ dự án yêu cầu) = vòng mới theo luật dưới, giữ DNA của v4. App chạy hai ngôn ngữ, mặc định tiếng Anh (#74): mockup cũng vậy.

**Icon của app** (quyết định 77): `app-icon-v1/v8/` "Pixel" được chọn, trong app là `public/icons/app.svg`. Mockup mới dùng file này, không dùng logo "Meter" nữa.

**Landing page** (quyết định 94): `landing-page-v1/v1/` "Một đêm trực" được chọn, trong project là `landing/` + `web/landing/`. Sửa trang thật ở đó, không sửa mockup.

**Đọc `review-log.md` trước tiên**: nhận xét của chủ dự án qua các vòng và danh sách những điều phải TRÁNH.

Mỗi lần chủ dự án yêu cầu mockup = **một thư mục mới cho một vòng**; trong đó mỗi phương án là **một thư mục con độc lập**;
một trang `index.html` ngoài cùng để xem, chuyển và đánh giá các phương án. Không bao giờ sửa vòng cũ: đổi ý = vòng mới.

```
mockups/
  <tính-năng>-v<N>/          một VÒNG (vd re-structure-v1, vòng sau re-structure-v2; tính năng khác: chat-v1, chat-v2…)
    index.html                trang review DUY NHẤT chủ dự án mở: chuyển v1/v2/v3…, màn hình, sáng / tối, trạng thái,
                              độ rộng (vừa khung, 1920, 1366, 768, 390), ghi chú từng phương án, chấm điểm + sao chép nhận xét
    shared/                   (tuỳ chọn) dữ liệu mẫu + icon + script đồng bộ dùng chung CỦA VÒNG NÀY, để các phương án so trên cùng nội dung
    v1/  v2/  v3/  …          mỗi thư mục MỘT thiết kế hoàn chỉnh: index.html + CSS + JS riêng (chia file theo trách nhiệm)
```

## Bắt buộc
- **Đánh số tiếp trong vòng khi chủ dự án bảo thêm phương án vào vòng đang mở**: nhánh của một phương án là `v2-1/`, `v2-2/`…;
  phương án mới hoàn toàn đánh số tiếp (`v7/`, `v8/`…). Thêm vào cùng `index.html` (nhóm theo đợt), không xoá phương án cũ.
- **Một thư mục con = một thiết kế.** Không trộn hai phương án trong một thư mục; không để "bản cũ" bên cạnh bản mới.
- **Mở được bằng file://** (bấm đúp `index.html`): script thường (`<script src>`), không ES module, không build, không server.
  Phương án ↔ trang review nói chuyện bằng `postMessage` + hash URL (`#/<màn>?theme=…&view=…`), xem `staging-1/shared/mockup-bridge.js`.
- **Cùng tên màn hình** ở mọi phương án (vd `lock`, `home`, `accounts`, `projects`, `conversations`, `source`, `harness`,
  `usage`, `switch`, `command`) để trang review mở đúng màn đó khi đổi phương án.
- **Dữ liệu mẫu theo quyết định 66**: email `@example.com`, đường dẫn `C:\Users\owner`, project chung chung (`sample-app`…).
  Mỗi ô dữ liệu phải có nguồn thật trong app (checklist §7 #6 của `docs/design-guidelines.md`); tính năng chưa có = "sắp có", không số.
- **Mỗi phương án có Sáng + Tối** (đọc `data-theme` trên `<html>`), trạng thái "Đang tải" (số cũ mờ + "đang cập nhật…") nếu
  màn có số liệu, tôn trọng `prefers-reduced-motion`.
- **Ghi chú trong `index.html`** cho từng phương án: ý tưởng, kiến trúc / bố cục, màu (mã), chữ, điểm mạnh, đánh đổi; tab
  "Chung" ghi điểm chung và **những đề xuất đổi hành vi cần chủ dự án quyết** (luật 10).
- **Trước khi đưa chủ dự án**: chụp mọi màn × 4 khổ (1920 / 1366 / 768 / 390) × sáng / tối trong trình duyệt thật, kiểm không
  cuộn ngang, nút / chip không rớt dòng, không lỗi console; **xem ảnh** rồi mới báo; checklist §7 `docs/design-guidelines.md`.
- Mockup không phải code app: không áp luật < 200 dòng / Lit; vẫn chia file theo trách nhiệm, đặt tên kebab-case mô tả.
- Thư mục vòng rỗng (tạo sẵn chưa có nội dung) thì xoá hoặc điền; không để `index.html` rỗng.

## Vòng staging (từ 22/11/2026)
- Chủ dự án **chọn một phương án** → chép sang vòng `staging-<n>/v1/` làm **BASE** (vd `staging-1/v1` = phương án v11 "TTY" của vòng re-structure-v1, vòng đó đã xoá).
  Các bản sau trong vòng staging (`v2/`, `v3/`…) **phát triển tiếp** DNA của base (màu, bố cục, chuyển động sâu hơn), không phải
  thay da (T3), không chép base 1–1. Chủ dự án bảo "hoàn thiện v1" thì sửa thẳng `v1/` (ngoại lệ của luật "không sửa phương án cũ").
- **Tiếng Anh** cho mọi chữ trong mockup và ghi chú phương án; nhãn ngắn, không câu dài (T10).
- **Homepage "/"** có hai màn: `lock` (đang khoá) và `start` (đã mở khoá: workspace launcher). Phải có thông số thời gian; mọi con
  số thời gian lấy từ `staging-1/shared/time-facts.js` (`TimeFacts.now()`, `calendar()`, `quote()`, `onTick()`), không tự tính.
  Bridge của vòng staging có thêm route `start` (`staging-1/shared/mockup-bridge.js`).
- **KHÔNG có hiệu ứng nền chạy qua trang** (T11). Chuyển động chính là **lúc vào trang**: mỗi lần chuyển cửa sổ / tab, nội dung hiện
  tuần tự từ trên xuống dưới theo vị trí trên màn hình (~1–1,5 s), không hiện toàn bộ một lần. Mỗi trang thêm tối đa 1–2 tín hiệu
  "đang sống" nhỏ có nghĩa, có phím tắt; dừng khi tab ẩn; đứng yên khi `prefers-reduced-motion`.
- **Phím mũi tên chuyển focus giữa các section** (pane) trên mọi trang, kể cả homepage; focus luôn thấy rõ.
- Không còn **Memory dùng chung** trong mockup (chủ dự án ít dùng).
- Dữ liệu mẫu tiếng Anh: `shared/sample-data-en.js`.
- **Logo** (chỉ cho vòng staging này; mockup mới: icon "Pixel" ở đầu file): "Meter", dùng `staging-1/shared/brand/` (`brand-mark.js` = svg inline theo token `--ink` / `--acc`, `icon.svg` = favicon) cho mọi phương án, không vẽ lại.

## Sau khi chủ dự án chọn
Ghi quyết định vào `docs/decisions.md` (hướng nào, phần nào lấy từ hướng khác), cập nhật `docs/design-guidelines.md` trỏ tới
`mockups/<vòng>/v<N>/` đã duyệt, rồi mới lập plan + code.
