# Audit UI/UX: khuyết điểm, chỗ chưa tối ưu, chỗ "quá AI" (21/11/2026)

Chỉ ghi nhận, **chưa sửa gì**. Đầu vào cho plan enhance UI sau này. Tổng quan dự án: `plans/reports/project-overview-and-conventions-2026-11-21.md`.

## 0. Phạm vi và cách làm
| Mục | Chi tiết |
|---|---|
| Trang | Trang chủ (+ cổng passkey), Accounts, Projects, trang project (Conversations / Source / Harness), các popup; 2 giao diện ("Bầu trời", "Bàn điều khiển"), sáng / tối, 1366 / 390 px |
| Evidence | Ảnh `test-output/ui/` và `test-output/ui-console/` (chụp 11–13/11, code UI không đổi sau 13/11; dữ liệu mẫu là bản trước quyết định 66), đọc CSS / TS / HTML, đo bằng grep + script, contrast tính theo công thức WCAG 2.x |
| Thước đo | Skill **ui-ux-pro-max** (10 nhóm luật: a11y, touch, performance, style, layout, typography/color, animation, forms, navigation, charts) + skill **design-taste-frontend** (luật "anti-slop": một hệ thống, không tilt/glow theo chuột, không emoji làm icon, không gradient button, không tím, copy tells). Taste skill viết cho website công ty nên chỉ áp phần hợp với app; + checklist §7 của `docs/design-guidelines.md` |
| Đối chiếu | `plans/reports/ui-review-and-redesign-directions-2026-10-25.md` (review cũ, 12 vấn đề) |
| Mức | **Cao** = ảnh hưởng dùng hằng ngày / sai a11y cơ bản / hỏng cảm nhận "đáng tin"; **TB** = rõ ràng nhưng không chặn; **Thấp** = đánh bóng |

## 1. Tóm tắt 12 vấn đề lớn nhất
| # | Vấn đề | Mức | Chi tiết |
|---|---|---|---|
| 1 | Ngôn ngữ hình ảnh "Bầu trời" là bộ trang trí **template AI** (mạng hạt nối dây, aurora, kính mờ mọi nơi, icon gradient phát sáng, thẻ nghiêng + phát sáng theo chuột, rise + blur) | Cao | A1–A8 |
| 2 | **Không có type scale**: 23 cỡ chữ khác nhau, 138 khai báo ≤ 12px, body 14px, đọc câu trả lời Claude ở 13px | Cao | B2 |
| 3 | **Nút chính chữ trắng trên cam gradient**: 2.96:1 (tối) / 3.90:1 (sáng), dưới chuẩn AA 4.5:1; và có 2 định nghĩa `.btn.primary` khác nhau | Cao | B3, C1 |
| 4 | **Quá nhiều nút "chính"** trên một màn (6 nút cam đặc ở Accounts); "Đăng xuất" đứng ngay cạnh "Mở Claude" | Cao | E2.3, E2.4 |
| 5 | Trang Accounts **dài và loãng**: Token usage chiếm ~1/3 trang nhưng ít giá trị thao tác; không có chỗ so sánh nhanh hạn mức các account (câu hỏi chính khi định switch) | Cao | E2.1, E2.2, E2.5 |
| 6 | Hai giao diện = **hai bộ CSS song song** (82 KB vs 123 KB): mọi enhance tốn ×2, đã có lỗi lệch (giờ reset hiện 2 lần ở "Bàn điều khiển") | Cao | B7, G1 |
| 7 | **Focus bàn phím** gần như vô hình ở danh sách / cây (7 chỗ focus = nền nhạt giống hover, `outline: none`), "Bầu trời" không có luật `:focus-visible` chung | Cao | C2 |
| 8 | Thông tin chỉ có khi **rê chuột** (ⓘ = `<span title>`, giá trị cột biểu đồ chỉ `:hover`) và **vùng bấm nhỏ** (↻ 26px, "Chi tiết" ~20px, icon 34–36px) | TB | C3, D1 |
| 9 | **Emoji / ký tự làm icon** (25 loại: 🌙 🌅 ☀️ 🔧 📄 🧩 ⚡ ⇄ ⑂ ▶ ★ ⚠ ⎇ …) lẫn với icon SVG nét; không có bộ icon | TB | A9, B5 |
| 10 | **Trang project**: khung rộng lệch mép với topbar (82px), điện thoại xếp list + pane chồng nhau với cuộn lồng | TB | E4.1, E4.6 |
| 11 | **Chữ lẫn lộn**: "Hủy/Huỷ", "Xóa/Xoá", "khóa/khoá"; "Claude Management" vs "Accounts" cho cùng một trang; tiếng Anh xen tiếng Việt | TB | F1–F3 |
| 12 | Trang chủ = đồng hồ + chip trang trí + 2 ô app trùng nav: thêm một bước, nhiều chuyển động cùng lúc, không trả lời "chủ máy làm gì với nó" | TB | E1 |

## 2. Đối chiếu 12 vấn đề của review 25/10
| # cũ | Vấn đề 25/10 | Hiện tại |
|---|---|---|
| 1 | Bề mặt phẳng một tầng, không thang độ cao | **Còn** ở "Bầu trời" (mọi khối `.glass` cùng nền/viền/bóng: `dashboard/page-frame.css:32`); "Bàn điều khiển" đã có panel / well |
| 2 | Bầu trời bị che, trang quản lý như nền xám | **Còn** (`--sky-strength: .5` `page-frame.css:26`; ảnh `all-states-laptop-1366.png`) |
| 3 | Chữ không có giọng (chỉ Segoe UI) | **Còn** ở "Bầu trời"; "Bàn điều khiển" có Space Grotesk / JetBrains Mono / Be Vietnam Pro |
| 4 | Tâm điểm Accounts yếu | **Còn** ở "Bầu trời" (2 vòng nhỏ góc phải); "Bàn điều khiển" tốt hơn (đồng hồ kim to) |
| 5 | Token usage nhiều chỗ ít tin | **Còn** (E2.5) |
| 6 | Projects trống trải | **Còn** (`projects-laptop-1366.png`: nửa dưới trống) |
| 7 | Màu model tím lệch tông | **Còn** (`#7c5cff`, `web/dashboard/components/token-usage.ts:10`) |
| 8 | Topbar Accounts ≠ Projects | **Đã sửa** (quyết định 62, test toạ độ) |
| 9 | Emoji làm icon | **Còn**, nhiều hơn (A9) |
| 10 | Chuyển động chỉ ở trang chủ | Một phần: có `rise` + tilt/glow (nhưng chính tilt/glow là "AI smell", A5) |
| 11 | Chữ phụ nhỏ, chưa đo contrast | Đã đo: màu `--muted` đạt (5.1–6.5:1); **không đạt** là chữ trắng trên nút cam (C1); vấn đề cỡ chữ còn (B2) |
| 12 | Điện thoại: 3 nút rớt 2 hàng, "Đăng xuất" cạnh nút chính | **Còn** (`typical-phone-390.png`) |

## 3. Chi tiết

### A. Chỗ "quá AI" / generic template (ui-ux-pro-max §4 Style; taste skill: motion "Never", system "Never")
| ID | Vấn đề | Evidence | Mức |
|---|---|---|---|
| A1 | **Nền "mạng hạt nối dây"** (particles.js / plexus): hạt trôi + đường nối mờ, đẩy theo chuột. Đây là nền "công nghệ" generic nhận ra ngay | `web/shared/ambient-sky.ts:1-2` ("drifting particles joined by faint lines"), `HOME_SKY.link`, `pointer.push`; ảnh `home-laptop-1366.png` | Cao |
| A2 | **Aurora blobs** blur 70px trôi phía sau + **spotlight** theo chuột ở trang chủ | `public/ambient-sky.css:21` (`filter: blur(70px) saturate(130%)`), `public/home.html` (`.spotlight`) | TB |
| A3 | **Kính mờ ở mọi khối** (`backdrop-filter: blur(16px) saturate(140%)` trên mọi `.glass`), không phân biệt lớp nổi / lớp nền. Skill: blur dùng để báo "nền bị che" (popup), không để trang trí | `dashboard/page-frame.css:32-35` | TB |
| A4 | **Icon vuông gradient cam + bóng phát sáng** (logo, ô app trang chủ, avatar, chữ tắt project) và **nút gradient có bóng màu** (`box-shadow: 0 8px 18px -10px var(--accent)`). Taste skill: "Never a gradient … or shadowed button" | `page-frame.css:55` (`.logo`), `:81` (`.btn.primary`), `:107` (`.p-icon`), `accounts-cards.css:31` (`.avatar`), `public/home.css:91` | TB |
| A5 | **Thẻ nghiêng 3D + phát sáng dưới con trỏ** (`.glow-card`, `followPointer`). Taste skill `motion.md` Never: "A card that tilts … follows the pointer or glows at the cursor" | `page-frame.css:39-43`, `web/shared/pointer-follow.ts:1-30` | TB |
| A6 | **Vào trang "rise" có blur(4px) + stagger 70ms** cho mọi khối: kiểu "fade-up-blur" của template | `page-frame.css:30-31`, `public/theme.css` (`--stagger: 70ms`) | Thấp |
| A7 | **Viền gradient** cam → xanh trên thẻ hero (mask-composite), **dải gradient cam → tím** dưới topbar ("Bàn điều khiển") | `accounts-cards.css:7`; ảnh `ui-console/all-states-laptop-1366.png` (dải dưới topbar) | Thấp |
| A8 | **Màu "cầu vồng" ngẫu nhiên**: chữ tắt project CD cam / CW xanh / L2 lục / SC tím, ô folder memory xanh → tím, thanh model `claude-sonnet-4` tím neon; màu cứng trong TS. Taste skill: không tím trong thiết kế riêng | `token-usage.ts:10` (`MODEL_COLORS = [..., '#7c5cff', '#2a9d8f', '#4f7fd6', ...]`), `accounts-usage.css:35` (`#4f7fd6 → #7c5cff`); ảnh `projects-laptop-1366.png`, `light-laptop-1366.png` | TB |
| A9 | **Emoji làm icon**: lời chào 🌙 🌅 ☀️ 🌤️ 🌆, 🔧 dòng tool, 📄 🧩 trạng thái file, ⚡ ⇄ trên nút, ▶ ⑂ ★ ● ⚠ ⎇ ↻ ✓ ⛔ … (25 loại ký tự) cạnh icon SVG nét. ui-ux-pro-max `no-emoji-icons`, `icon-style-consistent` | `web/shared/time-of-day.ts:14-20`, `web/project-detail/conversations/turn-view.ts:8`, `web/project-detail/components/file-view.ts:25-26`, `web/dashboard/components/account-card.ts:74-75` | TB |
| A10 | **Dải 3 ô số bằng nhau** (Hôm nay / 7 ngày / 30 ngày: số to + nhãn nhỏ) = mẫu "stat strip" mặc định; thường 7 ngày = 30 ngày (184.0K / 184.0K) nên lặp số | `web/dashboard/components/token-usage.ts`; ảnh `all-states-laptop-1366.png` | TB |
| A11 | **Nhãn micro IN HOA giãn chữ + chấm màu** ("● ĐANG DÙNG CHO CẢ MÁY", "PHIÊN", "TUẦN", "HÔM NAY") và **pill khắp nơi** (PRO, Sẵn sàng, Mất kết nối, git, Claude, Agent, VS Code, Đã mở khóa) | ảnh `all-states-laptop-1366.png`, `detail-laptop-1366.png`, `home-laptop-1366.png` | Thấp |
| A12 | **Lời chào kiểu chatbot**: "Khuya rồi, nhớ nghỉ ngơi nhé" (giọng ấm, dặn dò: "house voice" của model) | `web/shared/time-of-day.ts:14` | Thấp |

Ghi chú: "Bàn điều khiển" ít "AI" hơn hẳn (vật liệu, font, đồng hồ kim có cá tính) nhưng rủi ro thành HUD (ốc vít, LED, cột VU ở mọi chỗ) như review 25/10 đã nói.

### B. Hệ thống thiết kế (một hệ thống: token, chữ, nút, icon, breakpoint)
| ID | Vấn đề | Evidence | Mức |
|---|---|---|---|
| B1 | **Token chưa đủ**: chỉ màu nền/chữ/accent/ok/warn + 2 radius + motion trong `theme.css`; `--danger`, `--accent-2`, `--radius-lg/sm`, glass ở `page-frame.css`; nhiều màu cứng (`#fff`, `#4f7fd6`, `#7c5cff`, `#2a9d8f`) trong CSS và TS. Roadmap tự ghi "Design system" chưa làm | `public/theme.css:2-38`, `dashboard/page-frame.css:4-14`, `token-usage.ts:10` | Cao |
| B2 | **Không có thang chữ**: 23 cỡ chữ (8, 9, 9.5, 10, 10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14, 15, 16, 17, 18, 19, 20, 22, 24, 26, 28, 30px); 77 khai báo < 12px, 138 khai báo ≤ 12px; body 14px; câu trả lời Claude 13px. ui-ux-pro-max: `font-scale`, `readable-font-size` (16px), không chữ < 12px | grep `font-size` trên 23 file CSS; `page-frame.css:18` (body 14px); `dashboard/project-conversations.css:55` (`.msg` 13px) | Cao |
| B3 | **Hai kiểu nút chính**: `theme.css:47` (accent phẳng, chữ `--accent-ink`) cho trang chủ / cổng passkey, `page-frame.css:81` (gradient, chữ `#fff`, bóng màu) cho trang quản lý → "Đăng ký" ở cổng chữ tối, "Mở Claude" chữ trắng. Vi phạm "một việc một cách" (luật 12) | `public/theme.css:47`, `dashboard/page-frame.css:81`; ảnh `home-gate-laptop-1366.png` vs `all-states-laptop-1366.png` | TB |
| B4 | **Quá nhiều biến thể nút**: primary, ghost, sm, sm primary, sm ghost, danger, danger-ghost, btn-switch, btn-activate, icon-btn, mini-refresh, more (link), p-run… trong một thẻ account có tới 3 kiểu | `web/dashboard/components/account-card.ts:47,74-76`, `account-hero.ts:101-102` | TB |
| B5 | **Không có bộ icon**: SVG viết tay inline (15 trong TS, 4–6 mỗi file HTML) + 25 loại ký tự Unicode/emoji | grep `<svg` trong `web/`, `public/home.html`, `dashboard/*.html`; A9 | TB |
| B6 | **Breakpoint tuỳ hứng**: 7 giá trị khác nhau (420, 480, 720, 760, 860, 900, 1100px) chỉ riêng CSS "Bầu trời" | grep `@media` trong `dashboard/*.css`, `public/*.css` | Thấp |
| B7 | **Hai giao diện, hai bộ CSS đầy đủ**: "Bầu trời" ~82 KB, "Bàn điều khiển" ~123 KB, cùng markup. Mọi thay đổi UI phải làm 2 lần + test 2 lần; đã sinh lỗi lệch (G1) và khác bố cục (lưới account 2 cột vs 3 cột) | `wc -c public/*.css dashboard/*.css` vs `public/console/*.css dashboard/console/*.css`; `docs/design-guidelines.md` §3 "Cùng markup, khác CSS" | Cao (cho plan enhance) |
| B8 | **CSS nén dòng để lọt luật < 200 dòng**: dòng dài tới 449 ký tự, 279 dòng > 160 ký tự; nhiều file sát trần (`console-accounts.css` 198, `page-frame.css` 181). Nguyên nhân: Prettier chỉ format `web/**/*.{ts,css}` mà `web/` không có CSS nào, còn test < 200 dòng lại đếm CSS → đúng chữ luật, sai tinh thần, khó đọc / review / diff | `package.json` (`format`, `format:check`), `test/unit/project/project-guardrails.test.ts:32`; ví dụ `dashboard/accounts-usage.css:13`, `page-frame.css:123` | TB |
| B9 | **Topbar chép tay vào 3 file HTML** ("item for item", giữ giống nhau bằng test toạ độ) thay vì một component | `dashboard/index.html`, `dashboard/projects/index.html`, `dashboard/projects/detail/index.html` (mỗi file đủ `home-link`, `quick-open`, `settings`, `lock`) | Thấp |
| B10 | **Animate width/height** (cột biểu đồ `transition: height 1.2s`, thanh đo đổi `width`). ui-ux-pro-max `transform-performance` | `accounts-usage.css:13`, `accounts-cards.css:60`, `accounts-usage.css:27` | Thấp |

### C. Accessibility (ui-ux-pro-max §1, ưu tiên cao nhất)
| ID | Vấn đề | Evidence | Mức |
|---|---|---|---|
| C1 | **Contrast nút chính không đạt AA**: chữ trắng trên `#e07a55` (tối) = **2.96:1**, trên `#c96442` (sáng) = **3.90:1** (cần 4.5:1 cho chữ 13–14px). Gradient còn sáng dần sang `#ffb36b` nên phần phải còn thấp hơn. Chữ accent trên nền trắng cũng 3.90:1; `--warn` trên trắng 4.20:1 | `page-frame.css:81` (`color: #fff` + gradient tới `--accent-2: #ffb36b`), `public/theme.css` tokens; tính theo công thức WCAG | Cao |
| C2 | **Focus bàn phím yếu / mất**: "Bầu trời" không có luật `:focus-visible` chung (chỉ `.app-tile`); 15 chỗ `outline: none/0` trong CSS, trong đó **7 chỗ** là dòng conversation / nút cây / gợi ý thư mục mà focus chỉ còn nền nhạt y như hover (ô tìm có `:focus-within` thay thế, ổn). "Bàn điều khiển" có luật chung ở `console-tokens.css:81` → hai giao diện khác nhau về a11y | Bầu trời: `dashboard/project-conversations.css:20`, `project-detail.css:56`, `projects.css:47`, `page-frame.css:70`; Bàn điều khiển: `console-project-conversations.css:29`, `console-project-detail.css:61`, `console-projects.css:73`, `console-project-and-settings-dialogs.css:45` | Cao |
| C3 | **Thông tin chỉ có khi rê chuột**: ⓘ là `<span title>` không focus được, không chạm được; giá trị mỗi cột biểu đồ 14 ngày chỉ hiện `.bar:hover .tip`; 51 chỗ dùng `title=` để giải thích. Trái checklist #9 của chính dự án (cảm ứng) và `tooltip-keyboard` | `token-usage-section.ts:30`, `project-memory-section.ts:66`, `accounts-usage.css:18-19` | TB |
| C4 | **Landmark / heading**: trang quản lý không có `<main>`, không skip link; trang Accounts / Projects không có `<h1>` (chỉ trang project có); `<title>` trang project luôn là "Project" (không đổi theo tên → nhiều tab giống nhau) | `dashboard/index.html`, `dashboard/projects/index.html`, `dashboard/projects/detail/index.html:6`; grep `document.title` = 0 | TB |
| C5 | **Chỉ dùng màu để phân biệt**: 6 ô màu project không có tên; trạng thái thẻ project / account chủ yếu bằng màu viền + pill | ảnh `projects-add-laptop-1366.png` (hàng "Màu") | Thấp |
| C6 | **Checkbox mặc định trình duyệt** (ô trắng) trên nền kính tối trong popup Thêm project: lệch hệ thống | ảnh `projects-add-laptop-1366.png` ("Ghim lên đầu") | Thấp |
| C7 | Ô nhập mã setup chỉ có **placeholder làm nhãn** ("Mã setup 6 số", chữ giãn rộng) | ảnh `home-gate-laptop-1366.png`; `input-labels` | Thấp |

Điểm tốt về a11y nên giữ: `<dialog>` native, popover API cho menu, `role="meter"` + `aria-valuenow` cho đồng hồ, `aria-label` cho icon button (45 chỗ), toast `role="status"`, ghost `role="status"`, tôn trọng `prefers-reduced-motion`.

### D. Chạm và tương tác (ui-ux-pro-max §2)
| ID | Vấn đề | Evidence | Mức |
|---|---|---|---|
| D1 | **Vùng bấm nhỏ**: ↻ làm mới (nút DUY NHẤT để lấy số mới, quyết định 25) chỉ **26×26px**; "Chi tiết" `padding: 4px 2px` (~20px cao); icon topbar 36px (34px khi hẹp); lọc ★ / ● trong ô tìm conversation là ký tự nhỏ | `accounts-cards.css:143`, `:85`; `page-frame.css:71,134`; `conversation-list.ts:107` | TB |
| D2 | **Bộ lọc ★ / ● không nhãn chữ**: chỉ ký tự + `title` | `web/project-detail/conversations/components/conversation-list.ts:107` | Thấp |
| D3 | **Thẻ project**: chỉ tên (và icon) bấm được để vào trang project; thân thẻ không phải link → tưởng bấm được mà không | ảnh `projects-laptop-1366.png`; `web/projects/components/project-card.ts` | Thấp |

### E. Kiến trúc thông tin + luồng theo trang
**E1. Trang chủ**
| ID | Vấn đề | Evidence | Mức |
|---|---|---|---|
| E1.1 | Tâm điểm là **đồng hồ** + chip Ngày % / Tuần / Năm x/365 + vạch giây chạy: không giúp thao tác gì (trái design-guidelines §1 "Chỉ hiện thứ chủ máy cần") | `public/home.html:48-54`; ảnh `home-laptop-1366.png` | TB |
| E1.2 | **Thêm một bước**: muốn quản lý phải Trang chủ → ô app → Windows Hello → trang; 2 ô app trùng đúng 2 mục nav | ảnh `home-laptop-1366.png` vs topbar | TB |
| E1.3 | **Quá nhiều chuyển động cùng lúc**: hạt trôi + đẩy theo chuột, aurora, spotlight, số đồng hồ trượt mỗi giây, vạch giây, ô app nghiêng/phát sáng, rise. ui-ux-pro-max `excessive-motion` (1–2 phần tử/màn) | `ambient-sky.ts`, `home.html`, `pointer-follow.ts` | Thấp |
| E1.4 | Ô app ghi "Claude Management" nhưng trang đó trong nav tên "Accounts", tab trình duyệt "Claude Accounts" | `public/home.html:64`, `dashboard/index.html` (`<title>`) | TB |

**E2. Accounts**
| ID | Vấn đề | Evidence | Mức |
|---|---|---|---|
| E2.1 | **Trang rất dài**: 1988px ở 1366 (đủ trạng thái), **3202px ở điện thoại**; 4 mối quan tâm xếp dọc | `all-states-laptop-1366.png` (1366×1988), `all-states-phone-390.png` (390×3202) | Cao |
| E2.2 | **Không có chỗ so sánh hạn mức mọi account** trong một cái nhìn (câu hỏi số 1 trước khi switch: "account nào còn nhiều, khi nào hồi"): phải quét từng thẻ, thanh đo nằm lẫn giữa nút và chi tiết | `all-states-laptop-1366.png` (lưới "Account khác") | Cao |
| E2.3 | **6 nút cam đặc** trên một màn (Mở Claude, + Kết nối account, 3 × Kết nối lại, Dùng account này): mỗi thẻ một nút chính → mắt không biết hành động chính của trang. ui-ux-pro-max `primary-action` | `account-card.ts:74,76`, `account-hero.ts:101`; ảnh `all-states-laptop-1366.png` | Cao |
| E2.4 | **"Đăng xuất" cạnh nút chính** "Mở Claude" trong hero (thao tác làm mất phiên đứng chung hàng với hành động hằng ngày); điện thoại: hàng nút rớt 2 dòng, "Đăng xuất" đứng một mình. ui-ux-pro-max `destructive-nav-separation` | `account-hero.ts:101-102`; `typical-phone-390.png` | TB |
| E2.5 | **Token usage** chiếm ~1/3 trang: 3 ô số bằng nhau (7d thường = 30d), biểu đồ 14 ngày phần lớn cột rỗng (khoảng trống lớn), không trục, giá trị chỉ khi rê chuột; số là token toàn máy (không theo account) mà đặt ngay dưới account đang dùng | `all-states-laptop-1366.png`, `typical-phone-390.png` (3 ô xếp 2 + 1, ô thứ ba lẻ); README "Độ chính xác dữ liệu" | TB |
| E2.6 | **Thẻ cùng hàng cao khác nhau** khi một thẻ mở "Chi tiết" (trái checklist #1 "thẻ cùng hàng cao bằng nhau") | `all-states-laptop-1366.png` (hàng 1: trái ~1363px, phải ~1430px), `light-laptop-1366.png` | Thấp |
| E2.7 | **Banner tương thích lộ chi tiết kỹ thuật**: đường dẫn đầy đủ tới `.credentials.json` + khoá JSON `claudeAiOauth` ngay trên trang (design-guidelines §6: "không lộ chi tiết kỹ thuật") | `all-states-laptop-1366.png` (banner trên cùng) | TB |
| E2.8 | **Giờ reset đã qua vẫn hiện như bình thường**: khi qua giờ reset, đếm ngược đổi thành "reset 13:50 hôm nay" (cùng dạng với giờ sắp tới), % cũ vẫn hiện màu cảnh báo → dễ hiểu nhầm hạn mức còn cao. Cần xác nhận lúc đó dashboard có tự đọc lại `/usage` không | `web/dashboard/components/reset-countdown.ts:24`; ảnh "reset 09:00 · 14/10" khi ngày test là 11/11 | TB (cần xác nhận) |
| E2.9 | Ô "Thư mục" trong hero rộng, trông như ô tìm kiếm, dễ nhầm vai trò | `account-hero.ts:73`; ảnh `all-states-laptop-1366.png` | Thấp |

**E3. Projects**
| ID | Vấn đề | Evidence | Mức |
|---|---|---|---|
| E3.1 | **Việc hằng ngày (tiếp tục một conversation) sâu 2 bước**: nút trên thẻ chỉ là "+ Mới"; muốn tiếp tục phải bấm tên → chọn trong danh sách. Đây là quyết định 53 (không đoán "mới nhất"); có thể **liệt kê** vài conversation gần đây trên thẻ mà không đoán, nhưng phải hỏi chủ dự án (luật 10) | `project-card.ts:51,60`; README §Projects | TB (cần quyết định) |
| E3.2 | **Nửa dưới màn hình trống** ở 1366 với 5 project; thẻ thấp, không cấp độ (ghim / đang chạy / chưa mở trông như nhau) | `projects-laptop-1366.png` | TB |
| E3.3 | **Hai kiểu cho cùng một việc** "conversation mới": thẻ chưa mở có "▶ Mở Claude" cam đặc, thẻ đã mở có "+ Mới" viền | `project-card.ts:60`; `projects-laptop-1366.png` | Thấp |
| E3.4 | Chỉ báo session đang chạy là "● 2" không nhãn; dòng đường dẫn mono lặp trên mọi thẻ chiếm chỗ | `projects-laptop-1366.png` | Thấp |

**E4. Trang project (Conversations / Source / Harness)**
| ID | Vấn đề | Evidence | Mức |
|---|---|---|---|
| E4.1 | **Mép khung rộng lệch topbar**: logo ở x≈165, khung làm việc bắt đầu x≈83 (lệch 82px); bên phải 1207 vs 1283 → hai lề khác nhau trên cùng màn (taste skill house rule 4 "equal edges") | `conv-laptop-1366.png`, `detail-laptop-1366.png`; quyết định 51 (`[data-wide]`) | TB |
| E4.2 | **Đọc câu trả lời khó**: chữ 13px, khối trả lời rộng tới 88% pane (~120+ ký tự/dòng ở 1366). ui-ux-pro-max `line-length` 65–75, `readable-font-size` | `project-conversations.css:55`; `conv-laptop-1366.png` | TB |
| E4.3 | **"⑂ Rẽ nhánh từ đây" dưới MỌI lượt** chiếm một hàng nút mỗi lượt → nhiễu khi đọc | `conversation-turns.ts:42`; `conv-laptop-1366.png` | Thấp |
| E4.4 | **Source hiện file Markdown dạng chữ thô** (đã có renderer Markdown cho conversation); không tô màu cú pháp (quyết định 44: cố ý) | `detail-laptop-1366.png` (README.md) | Thấp |
| E4.5 | **Hai kiểu danh sách** cho cùng loại dữ liệu (file): Harness mỗi dòng một hộp viền, Source dòng phẳng; "1 skills", "2 rules" sai số nhiều | `harness-laptop-1366.png` vs `detail-laptop-1366.png` | Thấp |
| E4.6 | **Điện thoại**: danh sách (cuộn riêng) xếp trên pane → cuộn lồng, chọn xong phải kéo xuống mới thấy nội dung; nên là list → màn chi tiết. ui-ux-pro-max `scroll-behavior` | `conv-phone-390.png` | TB |
| E4.7 | Tab "Conversations · Source · Harness" tiếng Anh; icon-only (thư mục, copy) ở đầu file view không chữ | `detail-laptop-1366.png` | Thấp |

**E5. Popup + điều hướng chung**
| ID | Vấn đề | Evidence | Mức |
|---|---|---|---|
| E5.1 | **Hai lối "cài đặt"**: icon thanh trượt (popup chỉ còn MỘT lựa chọn "Mở Claude Code bằng") + nút 🎨 "Giao diện" nổi riêng ở góc màn hình ngoài topbar → trông lạc, tách khỏi hàng nút | quyết định 62–63; `projects-laptop-1366.png` (nút góc phải ngoài cột) | TB |
| E5.2 | **3 icon không chữ ở topbar** (tìm, cài đặt, khoá); "Ctrl K" chỉ có trong `title` | `dashboard/projects/index.html` (topbar) | Thấp |
| E5.3 | Popup switch: 3 dòng "Tiến trình Claude Code / claude" giống hệt nhau (ở dữ liệu test); cần xem với dữ liệu thật có tên session / thư mục không | `dialog-switch-laptop-1366.png` | Thấp (cần xác nhận) |
| E5.4 | Popup kết nối: 2 nút cam ("Đăng nhập Claude" + "Lưu" bị khoá vẫn trông như nút chính); nhãn phụ dài trong ngoặc | `dialog-connect-laptop-1366.png` | Thấp |

### F. Chữ / ngôn ngữ (design-guidelines §6; taste skill copy tells)
| ID | Vấn đề | Evidence | Mức |
|---|---|---|---|
| F1 | **Chính tả dấu không thống nhất**: "Hủy" / "Huỷ", "Xóa" / "Xoá", "khóa" / "khoá" (~20 dòng kiểu cũ, ~28 dòng kiểu mới, đếm cả comment); thấy ngay trên màn: popup kết nối "Hủy" vs popup Thêm project "Huỷ"; ô app "Đã mở khóa" vs banner "bị khoá" | `connect-account-dialog.ts:175`, `delete-account-dialog.ts:87`, `running-dialog.ts:48`, `compatibility-banner.ts:23`; ảnh `dialog-connect-…` vs `projects-add-…` | TB |
| F2 | **Một trang nhiều tên**: "Claude Management" (ô app) / "Accounts" (nav) / "Claude Accounts" (title) | E1.4 | TB |
| F3 | **Tiếng Anh xen tiếng Việt** không theo quy tắc: Token usage, Account khác, session, reset, Kho token, memory, Projects, Conversations / Source / Harness, "1 skills". Cần một bảng thuật ngữ: giữ tiếng Anh cho từ của Claude Code, còn lại Việt hoá | ảnh các trang; grep chuỗi UI | Thấp |
| F4 | Dấu "—" trong câu UI tiếng Việt (vd "điền sẵn ở trang đăng nhập Claude)" có "—"; toast "Đã mở terminal — gõ /login…") | `account-commands.ts:66`, `connect-account-dialog.ts:69,152`, `passkey-gate.ts:9` | Thấp |

### G. Lỗi hiển thị cụ thể
| ID | Vấn đề | Evidence | Mức |
|---|---|---|---|
| G1 | **"Bàn điều khiển": giờ reset hiện 2 lần** khi đã qua giờ reset: LCD in `resetLabel` rồi `<reset-countdown>` cũng in "reset <giờ>" → "13:50 hôm nay / reset 13:50 hôm nay" | `web/dashboard/components/needle-gauge.ts:18` + `reset-countdown.ts:24`; ảnh `ui-console/all-states-laptop-1366.png` (dưới 2 đồng hồ kim) | TB |
| G2 | "Bàn điều khiển" lưới 3 cột: account thứ 4 đứng một mình một hàng | `ui-console/all-states-laptop-1366.png` | Thấp |
| G3 | Ghost loading của biểu đồ có cột cao thấp khác nhau (trông như dữ liệu); nên là hình dáng trung tính | `figures-loading-laptop-1366.png` | Thấp |

### H. Hiệu năng cảm nhận (cần đo, chưa đo)
| ID | Vấn đề | Evidence | Mức |
|---|---|---|---|
| H1 | Canvas hạt vẽ mỗi frame **phía sau** nhiều lớp `backdrop-filter: blur(16px)` → trình duyệt phải blur lại mọi khối kính mỗi frame; thêm 4 blob `blur(70px)`. Có thể tốn GPU / pin trên laptop (review 25/10 đã cảnh báo) | `ambient-sky.ts:136` (rAF loop), `page-frame.css:34`, `ambient-sky.css:21` | TB (cần đo) |
| H2 | Mỗi trang nạp 10–19 file CSS rời (không gộp); chạy local nên ảnh hưởng nhỏ | `dashboard/projects/detail/index.html` (19 `<link>`) | Thấp |

### I. Điểm tốt nên giữ khi enhance
| Điểm | Vì sao |
|---|---|
| Kỷ luật "chỉ số thật", loading = số cũ mờ / hình dáng mờ, không spinner trống | Đúng mục tiêu "đáng tin"; hiếm app làm được |
| Render từ `state` / `allowedActions` | Đổi giao diện không đổi luật |
| Test UI 4 khổ × 2 giao diện, luật layout (không tràn, không rớt dòng, topbar không nhảy) | Nền vững để làm lại "da" an toàn |
| Theme lưu server, không nháy màu, tab khác đổi theo | Kỹ thuật theme tốt |
| Tôn trọng reduced-motion, `<dialog>`, popover, `role="meter"` | A11y nền đã có |
| "Bàn điều khiển" có cá tính riêng (đồng hồ kim, cột VU, font tự host) | Ít generic hơn "Bầu trời" |
| Câu chữ UI ngắn, nói việc cần làm | Đúng guideline §6 |

## 4. Đầu vào cho plan enhance sau này (gợi ý hướng, chưa phải plan)
| Câu hỏi cần chốt trước | Vì sao |
|---|---|
| Giữ **2 giao diện** hay chọn 1 làm chính (hoặc 1 bộ markup + token, giao diện thứ 2 chỉ là bộ token) | B7: mọi enhance ×2; quyết định 61 là của chủ dự án nên phải hỏi |
| Bỏ hay giữ bộ trang trí "Bầu trời" (mạng hạt, aurora, tilt/glow, gradient) | A1–A8 là nguồn chính của cảm giác "AI" |
| Trang chủ: đồng hồ hay một "bảng tóm tắt" (hạn mức mọi account + project gần đây) | E1 |
| Accounts: thêm dải so sánh hạn mức mọi account; thu gọn Token usage | E2.2, E2.5 |
| Projects: hiện vài conversation gần đây trên thẻ (liệt kê, không đoán) | E3.1 vs quyết định 53 |

Thứ tự gợi ý: (1) design tokens + thang chữ + một kiểu nút + bộ icon SVG (B1–B5) → (2) a11y: contrast, focus, hover-only, vùng bấm (C1–C3, D1) → (3) gỡ trang trí AI (A) → (4) IA từng trang (E) → (5) chữ (F). Mỗi bước theo quy trình dự án: mockup mới `mockups/<tên>-v<N>.html`, chủ dự án duyệt, test UI 4 khổ × 2 giao diện.

## 5. Chưa kiểm / hạn chế
- Không chạy lại `npm run test:ui`: dùng ảnh 11–13/11 (bố cục đúng code hiện tại, dữ liệu mẫu cũ). Không chạy app thật (luật 8).
- Không đo hiệu năng GPU thật (H1), không thử trình đọc màn hình, không thử điều hướng bàn phím thật; C2 suy từ CSS.
- Contrast tính trên token, chưa đo trên nền kính trong suốt thật (nền kính đổi theo nền trời phía sau).
- E2.8, E5.3 cần xác nhận với dữ liệu / Claude Code thật.
- Taste skill nhắm website công ty; chỉ áp phần "một hệ thống", chuyển động, icon, màu, copy tells.

## 6. Câu hỏi mở cho chủ dự án
1. Giữ cả 2 giao diện khi enhance, hay chọn một làm chuẩn?
2. Mức "gỡ trang trí" mong muốn: giữ tinh thần trời theo giờ nhưng bỏ mạng hạt / tilt / gradient, hay làm lại hẳn?
3. Trang chủ có còn cần đồng hồ làm tâm điểm không (hướng "workspace" ở PDR vẫn ❓)?
4. Chuẩn chính tả: "hoà / xoá / huỷ / khoá" (kiểu mới, đang dùng trong docs) cho toàn UI?
5. Thuật ngữ tiếng Anh nào giữ nguyên (session, token, Harness…)?
6. Có muốn xem lại quyết định 53 theo hướng "liệt kê vài conversation gần đây trên thẻ project" (không đoán)?
