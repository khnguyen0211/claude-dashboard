# Plan 20 — Việc

## Điều kiện bắt đầu
- [ ] Phiên plan 18 / 19 đã xong: cây git không còn thay đổi của phiên đó, `npm run check:fast` xanh.
- [ ] Đọc lại `web/landing/` và `web/scene/`: phiên đó có đổi gì thì sửa plan trước.

## Các bước
| # | Việc | Xong khi |
|---|---|---|
| 1 | Test đỏ trước: ở 1382 × 637, 1920 × 940, 3440 × 1290, 820 × 1180, 390 × 844, lúc chờ không có ảnh hải đăng nào phía sau cảnh (R1); trăng và đảo trọn trên cả quãng đường (R4) | R1 đỏ đúng vì lỗi đang có |
| 2 | Shader "biển trước" + nền CSS; bỏ ảnh có hải đăng khi có WebGL | R1, R2 xanh |
| 3 | Kịch bản v6: đường đi, trời sáng dần, đèn, chữ "light" | R4, R7 xanh; so với `mockups/landing-reveal-v1/v6/` bằng mắt |
| 4 | Bản ngắn khi reload; "giảm chuyển động"; shader bị từ chối; mất ngữ cảnh | R3, R5, R6 xanh |
| 5 | Ba cảnh bên dưới vẽ sẵn | R8 xanh |
| 6 | Quay lại bằng Edge có card đồ hoạ thật: tối / sáng × lần đầu / reload × 1920, 1366, 768, 390 và siêu rộng; đo thời gian và khung hình | Đạt bảng mục tiêu, đã xem ảnh |
| 7 | Docs: `docs/design-guidelines.md` §3.2, `docs/project-roadmap.md`, `docs/codebase-summary.md` (ảnh chờ), `mockups/CLAUDE.md`; dọn `dusk-*.jpg` | `npm run check` xanh, commit |
| 8 | Chủ dự án push; mở trang thật, reload nhiều lần | Không còn hai hải đăng trên trang thật |

## Chưa kiểm được ở đây
Firefox, Safari, điện thoại thật: nhờ chủ dự án mở thử sau khi đăng.

## Bẫy đã gặp khi làm mockup
- Đo khi máy đang chạy test khác thì lần mở đầu lâu gấp 2–3 lần: luôn đo bản cũ và bản mới cùng lúc.
- Bắt đầu từ xa trên màn hình hẹp làm trăng bị mép cắt: phải rút ngắn quãng đường.
- Lớp màu đêm làm lõi đèn ngả xanh: chỗ đèn đang sáng giữ màu gốc, nhưng chỉ khi thật sự sáng, nếu không lúc chờ có một đốm mờ.
- Ẩn chữ bằng CSS khi chụp làm đổi bố cục, camera đổi theo: chụp trang nguyên vẹn.

## Khác dự kiến
(ghi khi làm)
