// The ten directions of this round: notes and the one-colour mark (inline, so it follows the theme). The pictures: v<N>/icon.svg, small.svg (16-24 px).
window.ICONS = [
 {
  "name": "Beacon",
  "vibe": "Phẳng, hình học",
  "idea": "Ngọn hải đăng của trang chủ, rút gọn. Đèn sáng = workspace đang mở, account đang phục vụ cả máy.",
  "good": "Khớp nhất với giao diện đang dùng: tab, menu và trang chủ kể cùng một chuyện.",
  "cost": "Nói về \"Hải đăng\" trước, \"nhiều account\" sau.",
  "colors": [
   "#0b6470",
   "#fafdfb",
   "#c8452f",
   "#ffc46b"
  ],
  "mark": "<svg viewBox=\"0 0 64 64\"><path d=\"M38 19.7 60 11v17.4z\" fill=\"var(--acc2,#c8452f)\"/><path d=\"M25 16 32 8l7 8z\" fill=\"currentColor\"/><path d=\"M27 18h10v5H27zM23 25h18v4H23zM25.6 31h12.8l.9 7H24.7zM24.2 42h15.6l1.7 14h-19z\" fill=\"currentColor\"/></svg>"
 },
 {
  "name": "Beam",
  "vibe": "Poster đêm, tương phản mạnh",
  "idea": "Ba account là ba chấm. Tia đèn chiếu vào đúng một chấm: account cả máy đang dùng.",
  "good": "Kể đúng việc cốt lõi của app: nhiều account, chỉ một được chọn. Nổi trên cả thanh tab sáng lẫn tối.",
  "cost": "Trừu tượng hơn Beacon, cần nhìn một lần để hiểu.",
  "colors": [
   "#071a26",
   "#ffc46b",
   "#c8452f",
   "#3f6f82"
  ],
  "mark": "<svg viewBox=\"0 0 64 64\"><path d=\"M14 47 60 10v26z\" fill=\"currentColor\" opacity=\".32\"/><circle cx=\"12\" cy=\"48\" r=\"6.5\" fill=\"currentColor\"/><circle cx=\"45\" cy=\"24.5\" r=\"8.5\" fill=\"var(--acc2,#c8452f)\"/><circle cx=\"21\" cy=\"16\" r=\"6\" fill=\"currentColor\" opacity=\".6\"/><circle cx=\"46\" cy=\"52\" r=\"6\" fill=\"currentColor\" opacity=\".6\"/></svg>"
 },
 {
  "name": "One of four",
  "vibe": "Swiss, Bauhaus",
  "idea": "Bốn ô là các account trong kho. Một ô đổi hình và đổi màu: account đang ra làm việc.",
  "good": "Đơn giản nhất, sắc nét tuyệt đối ở 16px, in một màu vẫn đọc được.",
  "cost": "Lưới bốn ô là hình nhiều app đã dùng, dễ lẫn.",
  "colors": [
   "#fafdfb",
   "#0b6470",
   "#c8452f"
  ],
  "mark": "<svg viewBox=\"0 0 64 64\"><g fill=\"currentColor\"><rect x=\"8\" y=\"8\" width=\"21\" height=\"21\" rx=\"4\"/><rect x=\"8\" y=\"35\" width=\"21\" height=\"21\" rx=\"4\"/><rect x=\"35\" y=\"35\" width=\"21\" height=\"21\" rx=\"4\"/></g><circle cx=\"45.5\" cy=\"18.5\" r=\"11.5\" fill=\"var(--acc2,#c8452f)\"/></svg>"
 },
 {
  "name": "Relay",
  "vibe": "Trừu tượng, chuyển động",
  "idea": "Hai account chạy tiếp sức trên một vòng: người này nghỉ thì người kia vào thay, công việc không dừng.",
  "good": "Nói rõ nhất hành động \"đổi account\". Có năng lượng, dễ làm chuyển động khi switch.",
  "cost": "Gần với biểu tượng đồng bộ / làm mới quen thuộc.",
  "colors": [
   "#c8452f",
   "#fafdfb",
   "#ffc46b"
  ],
  "mark": "<svg viewBox=\"0 0 64 64\"><g fill=\"none\" stroke-width=\"7.5\" stroke-linecap=\"round\"><path d=\"M12 26A21 21 0 0 1 46 16.5\" stroke=\"currentColor\"/><path d=\"M52 38A21 21 0 0 1 18 47.5\" stroke=\"var(--acc2,#c8452f)\"/></g><circle cx=\"50.6\" cy=\"23\" r=\"8\" fill=\"currentColor\"/><circle cx=\"13.4\" cy=\"41\" r=\"8\" fill=\"var(--acc2,#c8452f)\"/></svg>"
 },
 {
  "name": "Quota ring",
  "vibe": "Đồng hồ đo, dashboard",
  "idea": "Vòng hạn mức đang đầy dần, giữa là dấu nhắc lệnh của Claude Code: còn bao nhiêu để làm việc.",
  "good": "Hai thứ bạn nhìn mỗi ngày trong một hình: hạn mức và terminal.",
  "cost": "Vòng tiến độ là hình phổ biến; không nói tới nhiều account.",
  "colors": [
   "#0e2b33",
   "#ffc46b",
   "#fafdfb"
  ],
  "mark": "<svg viewBox=\"0 0 64 64\"><circle cx=\"32\" cy=\"32\" r=\"23\" fill=\"none\" stroke=\"currentColor\" stroke-opacity=\".28\" stroke-width=\"7\"/><circle cx=\"32\" cy=\"32\" r=\"23\" fill=\"none\" stroke=\"var(--acc2,#c8452f)\" stroke-width=\"7\" stroke-linecap=\"round\" pathLength=\"100\" stroke-dasharray=\"66 100\" transform=\"rotate(-90 32 32)\"/><path d=\"M25 24.5 32.5 32 25 39.5M35 40h7\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"4.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"
 },
 {
  "name": "Passkey",
  "vibe": "Nét đơn, tối giản",
  "idea": "Một chìa khoá mở mọi account. Răng chìa cao thấp khác nhau như các vạch hạn mức; chấm trong vòng là account đang dùng.",
  "good": "Nói về điều app coi trọng nhất: giữ token an toàn, mở bằng Windows Hello. Thanh thoát.",
  "cost": "Dễ hiểu nhầm là app quản lý mật khẩu; nét mảnh yếu hơn ở 16px.",
  "colors": [
   "#cfe4e3",
   "#0b3a46",
   "#c8452f"
  ],
  "mark": "<svg viewBox=\"0 0 64 64\"><g transform=\"rotate(45 32 32)\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"15.5\" cy=\"32\" r=\"10.5\"/><path d=\"M26 32h33M38 32v12M47.500 32v8.500M57 32v5\"/><circle cx=\"15.5\" cy=\"32\" r=\"3.6\" fill=\"var(--acc2,#c8452f)\" stroke=\"none\"/></g></svg>"
 },
 {
  "name": "Glass deck",
  "vibe": "Kính mờ, nhiều lớp",
  "idea": "Chồng thẻ account: thẻ trên cùng là account đang dùng, có dấu nhắc lệnh và vạch hạn mức; phía sau là các account chờ.",
  "good": "Hợp xu hướng kính mờ hiện nay, đẹp nhất ở cỡ lớn (taskbar, màn hình chính).",
  "cost": "Chi tiết mất dần ở 16px, phải dùng bản rút gọn. Xu hướng này có thể cũ đi.",
  "colors": [
   "#0b6470",
   "#58b3ad",
   "#ffd1a1",
   "#fafdfb"
  ],
  "mark": "<svg viewBox=\"0 0 64 64\"><path d=\"M24 9h23a8 8 0 0 1 8 8v16\" fill=\"none\" stroke=\"currentColor\" stroke-opacity=\".45\" stroke-width=\"5\" stroke-linecap=\"round\"/><rect x=\"9\" y=\"19\" width=\"37\" height=\"35\" rx=\"8\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"5\"/><path d=\"M19 30l6.500 6.500L19 43\" fill=\"none\" stroke=\"var(--acc2,#c8452f)\" stroke-width=\"5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"
 },
 {
  "name": "Pixel",
  "vibe": "8-bit, hoài cổ",
  "idea": "Hải đăng vẽ đúng trên lưới 16 × 16 điểm: mỗi điểm trên tab trình duyệt là một điểm vẽ tay.",
  "good": "Nét nhất ở favicon, có cá tính dân lập trình, gần gũi với terminal.",
  "cost": "Phóng to lên taskbar thì vui nhộn hơn là trang nhã.",
  "colors": [
   "#071a26",
   "#fafdfb",
   "#c8452f",
   "#ffc46b",
   "#0b6470"
  ],
  "mark": "<svg viewBox=\"0 0 64 64\" shape-rendering=\"crispEdges\"><rect x=\"28\" y=\"4\" width=\"8\" height=\"4\" fill=\"currentColor\"/><rect x=\"24\" y=\"8\" width=\"16\" height=\"4\" fill=\"currentColor\"/><rect x=\"24\" y=\"12\" width=\"4\" height=\"8\" fill=\"currentColor\"/><rect x=\"36\" y=\"12\" width=\"4\" height=\"8\" fill=\"currentColor\"/><rect x=\"28\" y=\"12\" width=\"8\" height=\"8\" fill=\"var(--acc2,#c8452f)\"/><rect x=\"44\" y=\"12\" width=\"8\" height=\"8\" fill=\"var(--acc2,#c8452f)\"/><rect x=\"56\" y=\"8\" width=\"8\" height=\"16\" fill=\"var(--acc2,#c8452f)\"/><rect x=\"20\" y=\"20\" width=\"24\" height=\"4\" fill=\"currentColor\"/><rect x=\"24\" y=\"28\" width=\"16\" height=\"8\" fill=\"currentColor\"/><rect x=\"20\" y=\"40\" width=\"24\" height=\"8\" fill=\"currentColor\"/><rect x=\"12\" y=\"52\" width=\"40\" height=\"8\" fill=\"currentColor\"/></svg>"
 },
 {
  "name": "Dial",
  "vibe": "Vật lý, thiết bị phần cứng",
  "idea": "Núm xoay chọn kênh: mỗi nấc là một account, xoay tới đâu cả máy chạy account đó.",
  "good": "Ẩn dụ rất đúng: một núm, nhiều nấc, chỉ một nấc sáng. Có chất đồ thật.",
  "cost": "Bóng đổ, kim loại lạc với giao diện phẳng hiện tại; hợp \"Bàn điều khiển\" hơn.",
  "colors": [
   "#f1eee7",
   "#2b2d31",
   "#f0621d"
  ],
  "mark": "<svg viewBox=\"0 0 64 64\"><circle cx=\"8.6\" cy=\"47.5\" r=\"3.4\" fill=\"currentColor\" opacity=\".55\"/><circle cx=\"8.6\" cy=\"20.5\" r=\"3.4\" fill=\"currentColor\" opacity=\".55\"/><circle cx=\"32.0\" cy=\"7.0\" r=\"3.4\" fill=\"currentColor\" opacity=\".55\"/><circle cx=\"55.4\" cy=\"20.5\" r=\"4.4\" fill=\"var(--acc2,#c8452f)\"/><circle cx=\"55.4\" cy=\"47.5\" r=\"3.4\" fill=\"currentColor\" opacity=\".55\"/><circle cx=\"32\" cy=\"34\" r=\"17.500\" fill=\"currentColor\"/><path d=\"M36.3 31.5L43.3 27.5\" stroke=\"var(--acc2,#c8452f)\" stroke-width=\"5\" stroke-linecap=\"round\"/></svg>"
 },
 {
  "name": "Dock",
  "vibe": "Chữ cái thương hiệu, khoảng âm",
  "idea": "Vòng tròn hở là chiếc máy, chấm tròn là account cắm vào đúng khớp. Nhìn xa là chữ C của \"cad\", tên gốc của app.",
  "good": "Một nét, một chấm: dễ nhớ, dễ vẽ lại, dùng được mọi nơi. Vàng đèn giữ chất Hải đăng.",
  "cost": "Kín đáo nhất: cần thời gian để gắn với ý nghĩa.",
  "colors": [
   "#ffc46b",
   "#0e2b33",
   "#c8452f"
  ],
  "mark": "<svg viewBox=\"0 0 64 64\"><path d=\"M45 17A20.500 20.500 0 1 0 45 47\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"10\" stroke-linecap=\"round\"/><circle cx=\"48.500\" cy=\"32\" r=\"7.600\" fill=\"var(--acc2,#c8452f)\"/></svg>"
 }
];
