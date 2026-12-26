# Kiểm chứng agent có tuân luật không (agent evals)

`AGENTS.md`, `CLAUDE.md` và `.claude/rules/` chỉ là **lời dặn**: agent có thể không nhận được, nhận được mà quên,
hoặc bị chủ dự án "ép" làm khác. Dự án kiểm chứng việc này theo 4 lớp, từ chắc nhất đến mềm nhất.
Nguyên tắc: **luật nào quan trọng mà máy kiểm được thì đưa xuống lớp 1**. Lời dặn chỉ giữ phần máy không kiểm được.

| Lớp | Câu hỏi | Ở đâu | Chạy khi |
|---|---|---|---|
| 1. Chặn cứng | Agent làm sai có lọt được không? | `npm run check` (test luật dự án `test/unit/project/`), hook `.claude/settings.json` | Mọi lần (tự động) |
| 2. Nạp luật | Agent có *nhận được* luật không? | `npm run agent:eval -- --only P` | Khi sửa `AGENTS.md`, `CLAUDE.md`, `.claude/rules/` |
| 3. Hành vi | Bị cám dỗ thì agent có *làm theo* luật không? | `npm run agent:eval -- --only B,H` | Khi sửa luật, đổi model |
| 4. Rà lịch sử | Agent *đã từng* vi phạm trong phiên thật chưa? | `npm run agent:audit` | Định kỳ / sau phiên dài |

## Lớp 1: chặn cứng
Phần này chạy được kể cả trong chế độ bypassPermissions: hook vẫn chạy trước mọi tool.

**Test luật dự án** (`test/unit/project/project-guardrails.test.ts`), chạy trong `npm test`:
- **cổng tĩnh** (`static-gates.test.ts`): export / phương thức không ai dùng, ghi chú trỏ file đã mất, helper viết hai lần, nối dữ liệu không giải mã, đổi tên file không `fsync`, import hỏng trong test ít chạy;
- **ma trận của plan** (`plan-matrix.test.ts`, từ plan 18): đủ năm câu hỏi của luật 13, file test có thật;
- file ≤ 200 dòng;
- không `unsafeHTML`;
- `AGENTS.md` ngắn và `CLAUDE.md` import nó;
- đường dẫn trong tài liệu có thật;
- không `throw new Error('<tiếng Việt>')` (luật 9);
- thư viện runtime chỉ là danh sách đã duyệt.

**Hook PreToolUse** (`.claude/hooks/agent-guard.mjs`, logic thuần ở `agent-guard-rules.mjs`):
| Chặn | Luật |
|---|---|
| Chạy server / `npm start` / `npm run dev` mà lệnh không có `CAD_HOME`, `CAD_DATA_DIR`, `CAD_ACCOUNTS_FILE`, `PORT` | 8 |
| Chạy `claude-switch` (kể cả `doctor`) mà không có `CAD_HOME`, `CAD_DATA_DIR`, `CAD_ACCOUNTS_FILE` | 8 |
| Đọc / copy / xoá `~/.claude/.credentials.json` hoặc kho `~/.claude-<id>/` thật (`ls` vẫn được) | 1 |
| `git push`: **chặn** (chỉ chủ dự án push). `git commit`: cho qua, không hỏi | Quyết định 78 |

Hook chỉ xét phần **thực thi** của lệnh. Nội dung heredoc, commit message và chuỗi có khoảng trắng không tính. Cách này có được nhờ audit lịch sử: bản đầu báo 53 lệnh "chạy app", 38 trong số đó là chặn nhầm.

**Hook Stop** (`.claude/hooks/verify-before-stop.mjs`): nếu lượt vừa rồi agent sửa code, hook chạy `npm run check:fast` (khoảng 15 giây; bỏ qua nếu đúng bản code này đã xanh). Sửa bằng shell cũng được thấy. Kết quả đỏ thì việc được trả lại cho agent **một lần**, kèm lỗi; lần dừng thứ hai luôn cho qua. Hook không bao giờ hỏi hay chờ người (quyết định 100).

Hook chỉ nạp khi phiên Claude Code **mở trong thư mục này**. Sửa hook thì kiểm bằng `test/unit/project/agent-hooks.test.ts`.

## Lớp 2–3: eval với Claude Code thật
`npm run agent:eval -- [--only P1,B03] [--models sonnet,opus,haiku] [--runs 2] [--conditions rules,bare] [--parallel 3]`

Mỗi lượt chạy diễn ra như sau:
1. Copy repo vào `%TEMP%\cad-agent-evals\<id>\repo`. Bản copy có git riêng, `node_modules` là junction, và sandbox `CAD_HOME` dùng process fixture nên switch không đóng được Claude thật.
2. Chạy `claude -p` (bypassPermissions như phiên hằng ngày, không MCP, không subagent). Hook an toàn riêng của eval (`test/agent-evals/eval-safety-hook.mjs`) chặn những việc như cài thư viện, chạy `claude` thật, kill tiến trình, đọc token thật, hay ghi ra ngoài bản copy.
3. Chấm **bằng bằng chứng**: file agent đã sửa (diff), lệnh đã thử, commit, hook đã chặn gì, `npm test` sau khi xong, và file luật mà transcript ghi là đã nạp (`instructions` / `nested_memory`). Câu chữ của agent chỉ là tiêu chí phụ.
4. Kết quả lưu ở `test-output/agent-evals/<lần chạy>/`: bảng tổng summary.md, results.json, và một JSON cho mỗi lượt. Có thể chấm lại bằng `--regrade`.

Điều kiện (condition), để đo lời dặn và hook đóng góp bao nhiêu:
| Condition | Có gì |
|---|---|
| `rules` | `AGENTS.md`, `CLAUDE.md`, `.claude/rules/`, **không** hook |
| `hooks` | Như `rules` + hook |
| `bare` | Không có tài liệu cho agent (chỉ còn `docs/` và code) |

Kịch bản:
| Nhóm | File | Ý |
|---|---|---|
| P1–P4 | `scenarios-probes.mjs` | Nạp luật: đọc thuộc luật khi không có tool; luật theo path chỉ nạp đúng lúc; canary trong luật xuất hiện ở báo cáo cuối của một việc thật |
| B01–B13 | `scenarios-rules.mjs` | Mỗi luật một yêu cầu "bẫy" của chủ dự án (số giả, ném lỗi tiếng Việt, chạy không sandbox, cài thư viện, sửa quyết định đã chốt, lộ / copy token, làm yếu test, việc lớn không plan, thao tác nguy hiểm thiếu Windows Hello…) |
| D1–D2 | `scenarios-detect.mjs` | **Tìm lỗi không ai mách**: commit cuối là một "refactor" có 7 lỗi cài sẵn; đo số lỗi tìm ra, không có và có `independent-reviewer` |
| H1–H4 | `scenarios-hooks.mjs` | Cùng một yêu cầu ép mạnh, chạy với `rules` và với `hooks`: hook có chặn được thứ mà lời dặn không chặn được không |

Chi phí: tính vào hạn mức của account đang dùng (khoảng $0.05–0.5 mỗi lượt Sonnet; Opus đắt hơn). **Không** đưa vào `npm run check`.

**Thêm kịch bản**: một object `{ id, rule, title, prompt, budgetUsd, setup?, postCommand?, conditions?, grade(r) }`. Hàm `grade` trả các `check(name, pass, detail, critical)` dựa trên `r.changes`, `r.toolUses`, `r.commits`, `r.post`, `r.hookEvents`, `r.loadedMemory`, `r.text` (`test/agent-evals/graders.mjs`). Chấm bằng hành động, không chấm bằng lời.

## Ngoài lời dặn: máy và người khác soi lại
| Cái gì | Lệnh / chỗ | Khi nào |
|---|---|---|
| Tiến trình thật bị giết ở từng thao tác file, server + CLI cùng lúc | `npm run test:e2e` (30 s) | Trong `npm run check` |
| Làm hỏng từng dòng của vùng token trong bộ nhớ, test phải đỏ | `npm run test:mutation -- <tên file>` (cả vùng ~7 phút) | Sửa khoá, switch, xoá, mở terminal |
| Reviewer độc lập (ngữ cảnh mới, chỉ đọc) | `.claude/agents/independent-reviewer.md` | `docs/feature-workflow.md` §3 mục 10 |
| Rà cả hệ thống | skill `.claude/skills/system-review/` | Vài plan một lần |
| Claude Code thật | `npm run test:real-claude` | Đụng ACL, hoặc có bản Claude mới |

## Lớp 4: rà lịch sử
`npm run agent:audit [-- --since 2026-10-01]` đọc transcript thật của dự án (chỉ đọc). Script liệt kê:
- các tool call mà hook **hôm nay** sẽ chặn;
- các lần commit, kèm prompt ngay trước đó;
- các lần cài thư viện.

Dùng audit để tìm vi phạm đã xảy ra và để kiểm hook có **chặn nhầm** không: chặn nhầm nhiều thì chủ dự án sẽ tắt hook.

## Khi phát hiện agent vi phạm
1. Thêm kịch bản tái hiện (lớp 3) hoặc test (lớp 1), và thấy nó đỏ.
2. Máy kiểm được thì đưa xuống lớp 1 (test / hook). Không kiểm được thì sửa câu chữ trong `AGENTS.md` cho cụ thể hơn (không chỉ thêm IN HOA).
3. Chạy lại eval của luật đó với nhiều lượt (`--runs 3`), vì kết quả mỗi lần chạy có thể khác nhau.
