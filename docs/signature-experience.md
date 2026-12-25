# Từ ý tưởng đến "Hải đăng": cách nghĩ, cách làm, hướng đi tiếp

Tài liệu để học và để áp dụng cho dự án khác. Bản cho agent làm theo nằm ở bốn skill trong `.claude/skills/` (mục 6).

## 1. Ý tưởng hải đăng và sóng biển

### Nghĩ ra thế nào
1. **Nói app làm gì bằng một câu có động từ**, không dùng tính từ: "Cả máy chỉ có một account trực, chủ máy mở khoá, hạn mức vơi rồi đầy lại."
2. **Tìm một thứ ngoài đời vốn đã như vậy.** Hải đăng: một ngọn đèn trực, có người thắp, đèn quay, giờ nào cũng ở đó.
3. **Nối sự kiện với hình**, không trang trí:

| Trong app | Trong cảnh |
|---|---|
| Khoá / mở khoá | Đèn tắt / đèn sáng, tia đèn quét một vòng |
| Đổi account, sang phút mới | Tia đèn quét thêm một vòng chậm |
| Giờ thật trong ngày | Màu trời và biển |
| Theme Sáng / Tối | Hai thời khắc khác nhau, không phải một bảng màu đảo ngược |

4. **Một khoảnh khắc đáng nhớ, rồi nghỉ.** Các bản trước bị chê theo hai kiểu: "đẹp nhưng nhạt" và "spam hiệu ứng". Hải đăng đứng giữa: đèn sáng một lần, sau đó chỉ còn nước gợn.
5. **Công cụ vẫn là công cụ.** Cảnh ở trang chủ và dải cạnh account đang dùng. Bảng và nút không đổi chỗ.

### Đã đi qua những gì
| Bước | Việc | Rút ra |
|---|---|---|
| Các vòng trước | Nhiều vòng mockup bị loại, lý do ghi ở `mockups/review-log.md` | Ghi nguyên văn lời chê; vòng sau đọc trước khi vẽ |
| `mockups/admin-refresh-v1/` | 3 bản đầu được 6 đến 6,5 điểm, làm thêm 5 bản khác hẳn, bản số 4 được chọn | Khác nhau ở **ý tưởng**, không chỉ ở màu |
| Đưa vào app | Thay da tại chỗ, giữ nguyên dữ liệu và luật | Cảnh nhận giá trị, không biết gì về account |
| Dùng thật | Bạn muốn nước gợn, hỏi vệt xanh đậm lúc mở | Người dùng thật thấy điều test không thấy |
| Mùa, lễ, màu, nhạc | Mỗi thứ thêm vào một lớp riêng | Rẻ vì cảnh vẽ từ **các con số**, đổi số là đổi cảnh |

### Vì sao trông thật
Không có file 3D hay video. Một đoạn chương trình chạy trên card đồ hoạ (shader) hỏi cho **từng điểm ảnh**: tia nhìn từ mắt đi tới đâu, ánh sáng gì quay về?

- **Nước soi đúng cảnh thật**: tia nhìn phản xạ ở mặt nước rồi đi tiếp, nên tháp, đèn, mặt trăng đều có bóng dưới nước.
- **Nhìn xa thì nước như gương, nhìn gần thì thấy đáy** (hiệu ứng Fresnel). Một dòng này quan trọng hơn mọi hình dán.
- **Hai lớp gợn trôi chéo nhau**. Một lớp thôi thì trông như tấm vải bị kéo.
- **Vật thể lấy màu của trời**, nên nó nằm *trong* cảnh.

### Vì sao không nặng máy
Trời, tháp, đảo chỉ vẽ **một lần** rồi giữ lại; mỗi giây chỉ vẽ lại **phần nước** khoảng 30 lần. Đo được 5,4 ms một khung ở 1920×1080 trên card Iris Xe. Ẩn tab thì dừng; Windows bật "giảm chuyển động" thì là ảnh tĩnh.

## 2. Theme: mỗi theme là một gói

Cách thường gặp là mỗi theme một đống CSS ghi đè, đến theme thứ ba là rối. Ở đây theme chỉ là **dữ liệu**:

| Phần | Biết gì | Không biết gì |
|---|---|---|
| Gói (một file) | Màu, thứ rơi, ngày, bài nhạc | Trang, CSS |
| Máy chạy | Cách vẽ mọi gói, cách hoà hai gói | Tên một gói nào |
| Trang | Chỗ được đọng tuyết | Đang là theme nào |

- **Màu**: gói chỉ nêu vài màu gốc. Máy lấy *sắc độ* của gói và giữ *độ sáng* của thiết kế gốc, nên chữ vẫn dễ đọc. Màu cảnh báo và lỗi không bao giờ đổi.
- **Hiệu ứng**: tuyết đọng dần trên chính các nút, chuột quét thì tung ra. Rơi không thì chỉ là hình nền; đọng lại thì thành một nơi chốn.
- **Đổi theme**: màu, thứ rơi, cảnh, nhạc cùng chuyển trong một đến hai giây, không tải lại trang.
- **Thêm theme**: một file và một dòng đăng ký. Test sẽ đỏ nếu ai viết tên theme ở chỗ khác.

## 3. Nhạc: viết bằng chữ, trình duyệt tự đàn

Không tải nhạc, không dùng AI tạo nhạc, không có file âm thanh. Có ba lớp:

| Lớp | Là gì | Ví dụ |
|---|---|---|
| **Bản nhạc** | Vài dòng chữ: hợp âm và giai điệu | `F#4:2 A4:1` = nốt Fa thăng 2 phách, La 1 phách |
| **Nhạc cụ** | Phép tính tạo ra âm thanh | Bảng dưới |
| **Máy phát** | Thu sẵn từng đoạn 2 ô nhịp ở luồng riêng, rồi chỉ phát lại | Gần như không tốn máy |

| Tiếng | Tạo ra thế nào |
|---|---|
| Hộp nhạc | Ba âm đơn chồng lên nhau, âm càng cao tắt càng nhanh |
| Đàn tranh, đàn hạc | Một nhúm tiếng ồn chạy vòng, mỗi vòng mềm đi một chút, đúng như dây đàn rung (thuật toán Karplus-Strong) |
| Sáo trúc | Âm đơn, rung nhẹ đến muộn, thêm chút tiếng hơi thở |
| Piano | Hai dây lệch nhau rất ít, tiếng tối dần sau khi gõ |
| Căn phòng | Tiếng vang 3,4 giây bao quanh mọi thứ; bỏ nó đi thì nghe như đồ chơi |

**Tôi không nghe được, vậy làm sao viết?** Bằng luật nhạc lý, và cho máy kiểm: đủ phách từng ô, nốt ngân phải hợp hợp âm (cách nửa cung là chói), tối đa 66 phách một phút và 2,2 nốt một giây, kết bằng nốt dài. Âm lượng thì đo được. **Hay hay không thì cần tai bạn**: vì vậy có 3 bài mẫu trước khi viết đủ 10 bài.

**Hạn chế đã biết**: trình duyệt nạp một trang mới (trang chủ sang trang quản trị) thì nhạc ngắt khoảng 1,5 giây, máy bận thì lâu hơn. Bạn đã quyết định giữ nguyên: nhạc mặc định tắt, sửa thì thêm nhiều logic.

## 4. Hướng phát triển

**Từ cảnh đang có**, rẻ trước, đắt sau:
1. Giá trị thật khác: thời tiết nơi bạn ở, tuần trăng thật, biển động khi sắp hết hạn mức.
2. Gói mới: ngày giỗ Tổ, Quốc khánh, sinh nhật bạn, màu thương hiệu của khách hàng.
3. Vật thể khác trong cùng thế giới: mỗi dự án một hòn đảo; con thuyền cập bến khi việc xong.

**Cho dự án khác**, cùng cách nghĩ:

| Dự án | Một thứ ngoài đời giống vậy | Khoảnh khắc |
|---|---|---|
| Deploy / CI | Đèo núi ban đêm, mỗi lần deploy là một chuyến tàu | Tàu ra khỏi hầm khi deploy xong |
| Chi tiêu | Bến cảng có thuỷ triều, mực nước = số dư thật | Triều lên ngày lĩnh lương |
| Tập trung làm việc | Ngọn đèn bàn trong phòng tối | Đèn sáng khi bắt đầu phiên |
| Học tập | Cái cây qua các mùa | Một cành nở hoa khi học xong bài |
| Giám sát hệ thống | Đài thiên văn dưới trời sao | Mái vòm quay về ngôi sao cần chú ý |

## 5. Những lỗi đã trả giá
- Trang trí không mang nghĩa: một tuần là chán.
- Hiểu "trầm" thành trắng đen, trống trải.
- Chép gần y nguyên một trang tham khảo, hoặc chỉ thay da bản đã được khen.
- Hình một màu, giao diện một màu khác.
- Test xanh nhưng hình vỡ: luôn tự xem ảnh chụp.
- Sửa quá sâu một lỗi nhỏ của phần phụ.

## 6. Bốn skill

| Skill | Dùng khi | Kèm theo |
|---|---|---|
| `signature-idea-pipeline` | Chưa có ý tưởng, UI nhạt, cần nhiều phương án | Quy trình 8 bước, bảng hướng ý tưởng |
| `living-webgl-scene` | Muốn cảnh 3D, sóng biển, trời theo giờ | Bộ khởi đầu chạy được, có 2 vật thể: hải đăng và thuyền buồm |
| `seasonal-theme-packs` | Muốn nhiều theme, hiệu ứng mùa / lễ | Bộ khởi đầu với 4 gói, máy kiểm màu |
| `browser-made-music` | Muốn nhạc nền tự tạo | Bộ khởi đầu với 3 bài, máy kiểm nhạc lý |

**Xem thử một bộ khởi đầu**: mở terminal trong thư mục `assets/starter` của skill, chạy `python -m http.server 8000`, rồi mở `http://localhost:8000`.

**Dùng ở dự án khác**: chép thư mục skill vào `.claude/skills/` của dự án đó, hoặc vào `~/.claude/skills/` để mọi dự án đều có. Sau đó cứ yêu cầu bình thường, ví dụ "làm trang chủ có cảnh núi tuyết, đèn sáng khi deploy xong".

Bộ khởi đầu là **bản chép** từ code của app tại ngày 25/12/2026, đã gỡ phần riêng của app. Sửa app thì bộ khởi đầu không tự đổi theo.
