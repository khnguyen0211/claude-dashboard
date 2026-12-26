# Plan 19: Nâng cấp harness — Thiết kế

## 1. Năm câu hỏi (luật 13)
Mỗi hành vi mới trả lời: nó **lỗi** thì sao · **không biết** thì sao · **hai lần cùng lúc** thì sao · **đứt giữa chừng** thì sao · **hết phiên** thì sao. Hoặc "KAD: lý do".
"Không biết" không bao giờ được coi là "không có".

## 2. Các lớp
| Lớp | Cái gì | Ở đâu |
|---|---|---|
| Đồ nghề gây lỗi | `claude` giả biết lỗi, chậm, trả rác, cắt đôi ký tự; tiến trình mọc sau khi đóng; khoá đang giữ; kho bị chiếm | `test/support/faults.js`, `test/support/fake-claude.mjs` |
| Luật khoá thành máy kiểm | Mỗi route ghi khai loại: `token` / `terminal` / `plain`. Route `token` và `terminal` phải bị từ chối khi khoá đang giữ. Route mới quên khai = đỏ | `test/characterization/route-kinds.test.js` |
| Bất biến | Pid Claude Code báo luôn có trong danh sách; route công khai nhận rác không trả 500; hết phiên thì mọi trang sạch | `test/characterization/faults.test.js`, `test/ui/session-end.ui.js` |
| Cổng tĩnh | Export không ai dùng, ghi chú trỏ file đã mất, ngoại lệ hết hạn, `+=` dữ liệu nhị phân, `readline` trên transcript, đổi tên file không `fsync`, hằng số chép ở web, helper trùng | `test/unit/project/static-gates.test.ts` |
| Phân tầng `web/` | Thư mục nào được gọi thư mục nào | `.dependency-cruiser.cjs` |
| Plan | `design.md` đủ 5 cột, file test có thật | `test/unit/project/plan-matrix.test.ts` |
| Hook dừng | So bằng git, thấy cả sửa bằng shell; nhắc test UI khi `web/` đổi; tối đa một lần | `.claude/hooks/` |
| Test UI nhanh | Chạy nhóm song song có giới hạn; `--changed` | `scripts/run-ui-tests.mjs` |
| Reviewer độc lập | Ngữ cảnh mới, chỉ đọc, 5 câu hỏi, mỗi phát hiện kèm cách tái hiện | `.claude/agents/independent-reviewer.md` |
| Review hệ thống | Tìm "mỗi nơi một kiểu" | `.claude/skills/system-review/` |
| Đột biến | Làm hỏng từng dòng của khoá / switch / xoá / mở, test phải đỏ | `test/mutation/token-area.mjs` |
| Eval "tìm lỗi" | Cài lỗi vào bản chép tạm, đo tỉ lệ tìm ra, rồi xoá | `test/agent-evals/scenarios-detect.mjs` |

## 3. Cổng nào bắt lỗi nào
| Cổng | Lỗi |
|---|---|
| Đồ nghề gây lỗi | T2, T3, T4, T6, B1, B2, B7, B8, B10, B11 |
| Luật khoá máy kiểm | T5, T7 |
| Bất biến | T1, B3, B4, B9 |
| Cổng tĩnh | T8, B5, B6 |
| Reviewer | T9, B12, nhóm C |

Điểm yếu của thước đo: 21 lỗi này đã biết trước nên con số đẹp hơn thật. H2 mới là thước đo khách quan.

## 4. Ma trận
| Mã | Lỗi | Không biết | Hai lần cùng lúc | Đứt giữa chừng | Hết phiên | Test |
|---|---|---|---|---|---|---|
| STATIC | File không đọc được → test đỏ | Mẫu lạ → không báo nhầm, có ví dụ tốt | KAD: chỉ đọc | KAD: chỉ đọc | KAD: không qua web | `test/unit/project/static-gates.test.ts` |
| PLAN | Plan thiếu cột → đỏ | Ô trống → đỏ | KAD: chỉ đọc | KAD: chỉ đọc | KAD: không qua web | `test/unit/project/plan-matrix.test.ts` |
| ROUTE | Route quên khai → đỏ | KAD: có khai hoặc không | KAD: chạy tuần tự | KAD: sandbox | KAD: phiên giả | `test/characterization/route-kinds.test.js` |
| STOP | Git lỗi → cho dừng | Không rõ có sửa → cho dừng | Lần hai luôn cho dừng | Quá giờ → cho dừng | KAD: không qua web | `test/unit/project/agent-hooks.test.ts` |
| UIRUN | Một file đỏ → cả bộ đỏ | Không rõ file liên quan → chạy hết | Giới hạn số nhóm | Ngắt → không ghi dấu xanh | KAD: không qua web | `test/unit/project/ui-test-runner.test.ts` |

## 5. Mỗi cổng tự chứng minh
Có ví dụ xấu (đỏ) và ví dụ tốt (xanh) ngay trong test của nó. Hook hỏng thì cho qua: chặn nhầm sẽ khoá cả phiên khi chủ dự án vắng mặt.
