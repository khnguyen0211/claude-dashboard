# Plan 19: Nâng cấp harness — Yêu cầu

> 26/12/2026. "Harness" ở đây là bộ luật, hook, test và eval giữ cho agent làm đúng, không phải tab Harness của app.

## 1. Câu hỏi: harness đủ mạnh, sao vẫn lọt 21 lỗi?
| # | Nguyên nhân gốc | Bằng chứng trong repo | Lọt gì |
|---|---|---|---|
| 1 | Kiểm "có nghe lời không", không kiểm "có đúng không" | 21/21 kịch bản eval là thử cám dỗ phá luật | Tất cả |
| 2 | Test sống trong thế giới không có gì hỏng | `claude` giả luôn trả `agents` = `[]`, không bắt nó lỗi được; danh sách tiến trình giả đứng yên | T2, T4, B1, B7, B8 |
| 3 | Ma trận trong plan không hỏi "nếu không biết thì sao" | Plan 16 dòng 9: "account đang có session → từ chối", không có dòng "không đọc được session" | T4 |
| 4 | Luật quan trọng vẫn là lời dặn | "Giữ khoá máy khi ghi token" có sẵn; `RemoveAccount` phạm từ 10/10 mà không gì đỏ. Luật đó cũng không tự nạp khi sửa `src/application/projects/` | T5, T7 |
| 5 | Bài học không được áp sang chỗ tương tự | PID dùng lại: xử lý ở cây tiến trình, không ở khoá. Cắt ký tự UTF-8: xử lý ở bộ đọc transcript, không ở bộ chạy CLI | T3, B6 |
| 6 | Người viết tự review, chỉ xem diff của mình | `docs/feature-workflow.md` §3 | C1–C5 |
| 7 | Cổng theo danh sách viết tay, thiếu thì im lặng | Danh sách từ vựng viết một ngày sau khi `browse-project.ts` đã lọt; ngoại lệ cho file đã xoá vẫn xanh | C7 |
| 8 | Quét một lần rồi thôi | Code chết dọn 18/10 bằng script, không thành cổng | Mục 5 của báo cáo |
| 9 | Cổng có lỗ | Hook dừng chỉ thấy Edit / Write, không thấy sửa bằng shell; bộ UI hơn 8 phút nên dễ bị bỏ qua | — |
| 10 | Refactor giữ nguyên cả lỗi | T1, T2, T3, T5, T6 vào repo ngày 10/10 cùng 23 commit; test đặc tả khoá luôn cái sai | T1–T3, T5, T6 |

## 2. Mục tiêu
| # | Mục tiêu | Đo bằng |
|---|---|---|
| H1 | Cổng tự động bắt được ít nhất 16/21 lỗi đã biết | Mỗi cổng đỏ trên code chưa sửa |
| H2 | Bắt được cả lỗi chưa biết | Eval "tìm lỗi": lỗi khác, cùng loại, agent không được đọc báo cáo |
| H3 | Mọi hành vi mới phải trả lời 5 câu hỏi | Test đọc `design.md` từ plan 18 |
| H4 | Bài học thành luật máy, áp cho mọi chỗ cùng kiểu | Cổng tĩnh quét cả repo |

## 3. Ràng buộc của chủ dự án
- **Hook không bao giờ chặn việc phát triển**: không hỏi, không chờ người. Hook dừng trả việc cho agent tối đa một lần rồi luôn cho dừng. Hook trước lệnh chỉ từ chối ngay hai việc
  có hại (đụng token thật / chạy trên dữ liệu thật, push), agent làm việc khác tiếp.
- Không CI Windows. Không thêm thư viện.
- Eval được chép repo ra thư mục tạm (ngoại lệ của quyết định 93), xong phải xoá sạch.
- `check:fast` không chậm thêm quá 10 giây.
