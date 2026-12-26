# Plan 20 — Thiết kế

Claude Code: không đụng tới (trang tĩnh, không gọi API).

## 1. Ý chính
Phần biên dịch lâu của shader là hòn đảo và ngọn tháp. Vì vậy có **hai chương trình từ cùng một shader**:

| Bước | Vẽ gì | Khi nào |
|---|---|---|
| 0 | Nền CSS: trời và biển cùng màu với cảnh, không có vật gì | Từ lần vẽ đầu, rất ngắn |
| 1 | **Biển trước**: shader của trang bỏ phần đảo (trời, sao, trăng, núi, nước động), phủ màu đêm | Biên dịch xong rất nhanh |
| 2 | **Mở đầu**: trộn "biển" với "cả cảnh", cùng camera, cùng lúc, nên chỉ hòn đảo là khác | Khi shader đầy đủ xong |
| 3 | Đường vẽ sẵn có (`#whole`, `#settle`, `#flow`) | Mở đầu xong |

Hai hình cùng camera nên không có gì để lệch, ở mọi cỡ cửa sổ. Tháp nhập vào cảnh lúc còn nhỏ và trời còn tối nên không thấy lúc nó xuất hiện.

## 2. Kịch bản (số đã duyệt trong mockup)
| | Lần đầu | Reload |
|---|---|---|
| Đảo nhập vào cảnh | 7% đầu | 7% đầu |
| Trời sáng dần | từ đầu tới cuối, 4,4 giây | 2,5 giây |
| Bắt đầu cách chỗ đứng cuối | 23 (hẹp ≤ 900px: 4,5, để trăng không bị cắt) | 9 (hẹp: 4,5) |
| Đi tới nơi | 4,5 giây | 2,8 giây |
| Đèn bắt đầu sáng / chữ có quầng | 1,0 / 1,6 giây | 0,35 / 0,85 giây |

- Quãng đường đi theo 1 / khoảng cách: mắt thấy tháp lớn lên đều, không đứng yên lúc đầu.
- Giao diện Sáng: sương trắng buổi sớm thay cho đêm.
- "Reload" = tab này đã xem mở đầu rồi (`sessionStorage`). Không đọc được thì chạy bản đầy đủ.

## 3. File
| File | Việc |
|---|---|
| `web/landing/scene/watch-shader.ts` | Thêm shader "biển trước" bằng `withChanges` / cắt đoạn đã biết: app đổi đoạn đó thì báo lỗi, không vẽ sai |
| `web/landing/scene/` (mới: shader mở đầu) | Chỉ một kiểu của v6, không mang theo năm kiểu kia |
| `web/landing/scene/` (mới: lớp mở đầu) | Tách khỏi `watch-stage.ts` để mỗi file dưới 200 dòng |
| `web/landing/scene/stands.ts` | Các số ở §2 là dữ liệu thuần, có test |
| `web/landing/scene/watch-frame.ts` | Đường đi theo 1 / khoảng cách; vẽ sẵn trước khi cuộn tới |
| `web/landing/main.ts` | Nối kịch bản, nhớ "tab này đã xem" |
| `web/scene/gl-parts.ts` | `whenReady` báo thêm khi driver từ chối shader (tuỳ chọn; app không truyền thì như cũ) |
| `landing/styles/base.css`, `landing/styles/opening.css` | Nền trời và biển; màu chữ "light"; ảnh có hải đăng chỉ còn cho máy không script / không WebGL |
| `landing/pictures/` | Bỏ `dusk-*.jpg` khi không còn ai dùng |

Đừng chép code của `mockups/landing-reveal-v1/shared/kit/source/`: đó là bản vá lúc build để thử, viết lại theo mẫu của project.

## 4. Ma trận hành vi
| Mã | Lỗi | Không biết | Hai lần cùng lúc | Đứt giữa chừng | Hết phiên | Test |
|---|---|---|---|---|---|---|
| R1 Lúc chờ không có hải đăng thứ hai, mọi cỡ cửa sổ | không WebGL: ảnh có hải đăng như hiện nay | chưa biết shader xong chưa: vẫn là biển | KAD: một trang một cảnh | rời trang lúc chờ: không còn gì chạy | KAD: trang không có phiên | `test/ui/landing.ui.js` |
| R2 Biển trước rồi tới tháp, cùng camera | shader biển bị từ chối: đợi shader đầy đủ trên nền CSS | shader đầy đủ xong trước: vào thẳng mở đầu | hai shader xong cùng lúc: mở đầu chạy một lần | mất ngữ cảnh WebGL: ảnh có hải đăng | KAD: trang không có phiên | `test/ui/landing.ui.js` |
| R3 Shader đầy đủ bị từ chối | hiện ảnh có hải đăng, không để biển trống mãi | driver không trả lời: vẫn là biển, chữ và phím dùng được | KAD: chỉ biên dịch một lần | KAD: chưa có gì bắt đầu | KAD: trang không có phiên | `test/ui/landing.ui.js` |
| R4 Tháp, đảo và trăng không bị cắt trên cả quãng đường | KAD: phép tính thuần | chưa đo được chỗ trống: dùng chỗ đứng gốc | đổi cỡ cửa sổ giữa đường: đo lại, đi tiếp | KAD: phép tính thuần | KAD: trang không có phiên | `test/unit/web/landing-scene.test.ts` |
| R5 Lần đầu bản dài, reload bản ngắn | không ghi được bộ nhớ của tab: vẫn chạy | không đọc được: bản dài | hai tab: mỗi tab tự nhớ | reload giữa chừng: bản ngắn | đóng tab là quên | `test/ui/landing.ui.js` |
| R6 "Giảm chuyển động": tháp hiện ngay, không đi, không quét | như R1 | KAD: trình duyệt luôn trả lời | KAD: không có gì chạy | KAD: không có gì chạy | KAD: trang không có phiên | `test/ui/landing.ui.js` |
| R7 Chữ "light" có màu ngay, thêm quầng khi đèn bật | không WebGL: có màu và quầng sẵn | shader chưa xong: có màu, chưa có quầng | KAD: một lớp CSS | rời tab: quay lại thì đi tiếp | KAD: trang không có phiên | `test/ui/landing.ui.js` |
| R8 Cảnh bên dưới đã vẽ khi cuộn tới | như R1 | cuộn tới trước khi shader xong: nền trời và biển, rồi hiện dần | cuộn nhanh qua nhiều cảnh: mỗi cảnh vẽ một lần | KAD: vẽ lại ở lần tới | KAD: trang không có phiên | `test/ui/landing.ui.js` |

## 5. Đường lui
Chỉ đụng trang public. Hoàn tác commit rồi push: workflow đăng lại bản cũ.
