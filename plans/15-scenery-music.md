# Plan 15 — Nhạc nền theo cảnh

> Trạng thái: **đã xong, chờ chủ dự án nghe trên app thật** (25/12/2026). Quyết định 85. Mẫu nghe thử đã duyệt: `mockups/theme-music-v1/`.

## 0. Phạm vi
Mỗi mùa / lễ có một bài nhạc nền riêng, tắt sẵn, bật bằng một phím loa nhỏ. Yêu cầu của chủ dự án: "nhẹ nhàng, êm ả thôi, để còn tập trung làm việc; đây là nhạc theme, không phải nhạc để quẩy".

| Cảnh | Nhạc cụ | Bài |
|---|---|---|
| Xuân | Sáo trúc, đàn hạc | viết cho app |
| Hạ | Kalimba | viết cho app |
| Thu | Piano | viết cho app |
| Đông | Hộp nhạc | viết cho app |
| Tết | Đàn tranh, sáo trúc | viết cho app |
| Valentine | Piano, đàn dây | viết cho app |
| Trung thu | Sáo trúc, đàn tranh | viết cho app |
| Halloween | Hộp nhạc, điệu valse chậm | viết cho app |
| Giáng sinh | Hộp nhạc, piano | "Silent Night" (Gruber, 1818, hết bản quyền) |
| Không | Đàn dây, vài nốt piano, tiếng sóng | viết cho app |

## 1. Thiết kế
- **Bài nhạc là dữ liệu của gói** (`music` trong `web/scenery/scenery.ts`): nhịp, hợp âm, giai điệu, ai chơi gì. Nằm ở `web/scenery/packs/scores/`. Thêm lễ = viết thêm một bài.
- **Tiếng đàn do trình duyệt tạo** (`web/scenery/music/instruments.ts`): không file nhạc, không bản quyền, chạy offline.
- **Không tốn máy khi làm việc**: bài được tính thành từng đoạn 2 ô nhịp ở luồng riêng (`segments.ts`), một lần, rồi chỉ phát lại. Phát được sau khoảng 1 giây; cả bài tính xong trong 1–2,5 giây; giữ khoảng 30–65 MB bộ nhớ khi đang bật.
- **Hai vòng** mỗi bài: vòng một có giai điệu, vòng hai thưa hơn hoặc đổi nhạc cụ; 80–140 giây mới lặp lại.
- **Phím loa** `<music-key>` cạnh phím cảnh (điện thoại: chỉ ở trang chủ). Đổi cảnh thì bài cũ nhỏ dần trong khi bài mới vào. Chỉ một tab phát.
- **Mở app luôn im lặng.** Trạng thái bật chỉ nhớ trong tab đang mở (`sessionStorage`), để sang trang khác nhạc không tắt. Trình duyệt cũng chỉ cho phát sau một cú bấm.

**Chưa làm**: thanh âm lượng riêng (dùng âm lượng của Windows cho trình duyệt).

**Hạn chế đã biết, giữ nguyên** (quyết định 86): trang chủ ↔ trang quản trị là hai document, trình duyệt tắt âm thanh khi nạp trang mới. Đo trên Edge thật: im 1,3–1,7 giây rồi to dần, và bắt đầu lại từ đầu đoạn 2 ô nhịp.

## 2. Ma trận hành vi ↔ test
| # | Hành vi | Test |
|---|---|---|
| 1 | Mọi cảnh có bài riêng, ô nhịp đủ phách, tên nốt đúng | `test/unit/web/scenery-music.test.ts` |
| 2 | Nốt ngân không chỏi hợp âm | `test/unit/web/scenery-music.test.ts` |
| 3 | Chậm (tối đa 66 phách / phút), thưa (tối đa 2,2 nốt / giây), không nốt chói, kết êm, ít nhất 75 giây mới lặp | `test/unit/web/scenery-music.test.ts` |
| 4 | Hai vòng khác nhau | `test/unit/web/scenery-music.test.ts` |
| 5 | Mở trang nào cũng im lặng, chưa chuẩn bị âm thanh gì | `test/ui/scenery-music.ui.js` |
| 6 | Bấm thì có tiếng thật; đổi cảnh thì đổi bài; tắt thì không còn gì chạy ngầm | `test/ui/scenery-music.ui.js` |
| 7 | Sang trang khác nhạc vẫn tiếp tục | `test/ui/scenery-music.ui.js` |
| 8 | Một tab phát một lúc; tab mới im lặng | `test/ui/scenery-music.ui.js` |

Âm lượng (đo trên bản tính thật): mọi bài trung bình −30 đến −32 dB, đỉnh dưới 0,25, không vỡ tiếng. Hay hay không thì chỉ tai người quyết.
