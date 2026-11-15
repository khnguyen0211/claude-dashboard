// Key facts that several pages show prominently, defined ONCE here so a Claude Code change (e.g. a new
// cache TTL) is fixed in one place. A page opts in with a placeholder whose fallback is a plain link:
//   <div class="keyfact" data-keyfact="cache-ttl"><a href="…/prompt-caching.html">Cache ấm trong bao lâu?</a></div>
// Verified against code.claude.com/docs/en/prompt-caching (Claude Code v2.1.310).
(function () {
  const docs = window.LearningDocs;
  if (!docs) return;

  const FACTS = {
    'cache-ttl': () => `
      <p class="keyfact__title">Cache ấm trong bao lâu?</p>
      <div class="keyfact__figures">
        <div class="keyfact__figure"><strong>1 giờ</strong><span>conversation chính, gói subscription (trường hợp của tôi)</span></div>
        <div class="keyfact__figure"><strong>5 phút</strong><span>API key, usage credits (đã vượt hạn mức), và mọi subagent</span></div>
        <div class="keyfact__figure"><strong>≤ 50 phút</strong><span>khoảng lý tưởng để gõ tiếp, tính từ câu trả lời cuối của Claude</span></div>
      </div>
      <ul>
        <li>Đồng hồ tính từ <strong>hoạt động cuối</strong> (Claude trả lời xong, hoặc request cuối được gửi), không phải từ lúc bạn gõ. Mỗi request trúng cache đặt lại đồng hồ.</li>
        <li>Cache ấm <strong>vẫn gửi lại toàn bộ conversation</strong>, chỉ là đọc từ cache với giá bằng 1/40 giá ghi. Ở 700K token: khoảng $0.14 khi ấm, khoảng $5.30 khi nguội.</li>
        <li>Session từ 200K token trở lên có thể bị idle compaction ở khoảng phút 54. Quá 60 phút thì lượt kế tiếp ghi lại toàn bộ.</li>
        <li>Kiểm tra chắc chắn: <code>/usage</code>, dòng <code>Prompt cache (main)</code> ghi <code>warm (1h TTL, last activity …)</code> hoặc cold.</li>
      </ul>
      <p style="margin:10px 0 0;font-size:14px"><a href="${docs.href('concepts/prompt-caching.html')}#ttl-cache-song-bao-lau">Chi tiết TTL</a> · <a href="${docs.href('case-studies/2026-10-25-sample-app-continue.html')}">Nghỉ 65 phút đã mất cache: case study</a></p>`,
  };

  document.querySelectorAll('[data-keyfact]').forEach((el) => {
    const render = FACTS[el.dataset.keyfact];
    if (render) el.innerHTML = render();
  });
})();
