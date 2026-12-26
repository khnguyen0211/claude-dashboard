# Plan 20 — Mở đầu trang public: "Cập đảo trong đêm" · Yêu cầu

> Trạng thái: **đã chốt thiết kế, chưa code** (26/12/2026). Quyết định 101. Mẫu đã duyệt: `mockups/landing-reveal-v1/v6/`.
> Chỉ bắt đầu khi phiên hardening / harness (plan 18, 19) đã xong: chủ dự án dặn vậy.

## Vì sao
Mở hoặc reload trang public thì thấy **hai ngọn hải đăng khác cỡ chồng lên nhau** khoảng 0,7 giây. Đo trên trang thật, Edge, 10 lần reload: lần nào cũng có.

| Nguyên nhân | Ở đâu |
|---|---|
| Ảnh chờ chụp sẵn 1600 × 800, phóng kiểu `cover` | `landing/styles/opening.css`, `landing/styles/base.css` |
| Cảnh thật có camera tính theo cửa sổ, hiện dần 0,8 giây đè lên ảnh | `web/landing/scene/watch-uniforms.ts`, `landing/styles/base.css` |

Hai lớp chỉ khớp khi cửa sổ đúng tỉ lệ 2:1. Ảnh chờ to hơn 6–9% ở laptop, 33% ở 3440 × 1290, 98% ở điện thoại. Phần "One night" cũng bị khi cuộn tới lần đầu.

## Chủ dự án chốt
1. Không dùng ảnh chụp để chờ; chấp nhận tháp hiện muộn hơn, nhưng không được trống và không được thô.
2. Kiểu mở đầu: **biển đêm → tháp nhỏ ở chân trời → tiến lại gần, trời sáng dần suốt đường đi → đèn bật, tia đèn quét → cập đảo**.
3. Chữ "light" có màu đèn ngay khi vào, đèn bật thì thêm quầng sáng.
4. Nhịp: lần đầu 4,5 giây; reload 2,5 giây.

## Mục tiêu đo được
| Mục tiêu | Hiện nay | Cần đạt |
|---|---|---|
| Số hải đăng nhìn thấy cùng lúc, mọi cỡ cửa sổ | 2 | 1 |
| Lần đầu: thấy biển thật (đo cùng máy, cùng lúc) | bằng lúc tháp xong | không quá 1/3 thời gian chờ tháp |
| Khung hình trong lúc mở đầu (Iris Xe, 1382 × 637) | – | trung vị không quá 17 ms |

## Hành vi được phép đổi (danh sách đóng)
- Màn mở đầu của trang public từ lúc mở tới lúc đèn quét xong; màu chữ "light" trước khi đèn bật.
- Ba cảnh còn lại: vẽ sẵn trước khi cuộn tới, nền chờ là trời và biển thay cho ảnh có hải đăng.
- Không đổi: chữ, bố cục, thẻ, phím, camera lúc nghỉ, mùa, nhạc, app cục bộ.

## Ngoài phạm vi
Trang chủ của app (`web/scene/first-picture.ts`): ảnh nhớ từ lần trước không ghi tỉ lệ cửa sổ nên có thể lệch một lần sau khi đổi cỡ cửa sổ. Mới đọc code, chưa đo. Đo rồi hỏi chủ dự án.
