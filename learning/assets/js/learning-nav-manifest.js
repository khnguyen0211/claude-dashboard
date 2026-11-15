// The ONE registry of the learning site: tabs -> sidebar groups -> pages (in reading order).
// Adding a lesson = copy `_template.html`, then add one entry below. Header, sidebar, search,
// prev/next and "On this page" are all generated from this list, so nothing else needs editing.
// `path` is relative to the learning/ folder. `keywords` only feeds the Ctrl K search.
window.LEARNING_NAV = {
  title: 'Claude Learning',
  officialDocs: 'https://code.claude.com/docs/en/overview',
  tabs: [
    {
      label: 'Bắt đầu',
      groups: [
        {
          label: 'Bắt đầu',
          pages: [
            { path: 'index.html', title: 'Tổng quan', summary: 'Bản đồ bài học và cách chúng nối với nhau', keywords: 'overview map home' },
            { path: 'journal.html', title: 'Nhật ký học', summary: 'Mỗi sự cố thật theo ngày, dẫn tới bài học', keywords: 'changelog journal nhat ky' },
          ],
        },
      ],
    },
    {
      label: 'Khái niệm cốt lõi',
      groups: [
        {
          label: 'Conversation',
          pages: [
            {
              path: 'concepts/conversation-lifecycle.html',
              title: 'Vòng đời một conversation',
              summary: 'Từ lúc gõ claude tới compact, thoát, resume',
              keywords: 'lifecycle session turn request agentic loop resume continue clear',
            },
            {
              path: 'concepts/context-window.html',
              title: 'Context window',
              summary: 'Cái gì nằm trong context, nó lớn lên thế nào',
              keywords: 'context window compaction autocompact 1m subagent',
            },
            {
              path: 'concepts/prompt-caching.html',
              title: 'Prompt caching',
              summary: 'Prefix, TTL, cache read và cache write',
              keywords: 'cache ttl prefix write read miss warm cold',
            },
          ],
        },
        {
          label: 'Chi phí',
          pages: [
            {
              path: 'concepts/usage-and-hidden-costs.html',
              title: 'Usage và các khoản ngầm',
              summary: 'Ngoài cache ra, cái gì âm thầm ăn hạn mức',
              keywords: 'usage limit 5h weekly cost subagent switch account model',
            },
          ],
        },
      ],
    },
    {
      label: 'Thực chiến',
      groups: [
        {
          label: 'Case study',
          pages: [
            {
              path: 'case-studies/2026-10-25-sample-app-continue.html',
              title: '“continue” ăn 14% hạn mức',
              summary: 'sample-app, 25/10/2026: mổ xẻ từng request',
              keywords: 'sample app continue 14% case study cache miss',
            },
          ],
        },
      ],
    },
    {
      label: 'Cẩm nang',
      groups: [
        {
          label: 'Thói quen làm việc',
          pages: [
            {
              path: 'playbook/session-hygiene.html',
              title: 'Giữ session gọn',
              summary: 'Khi nào clear, compact, continue, handoff',
              keywords: 'playbook clear compact handoff checklist settings',
            },
          ],
        },
      ],
    },
    {
      label: 'Tra cứu',
      groups: [
        {
          label: 'Tra cứu',
          pages: [
            { path: 'reference/glossary.html', title: 'Thuật ngữ', summary: 'Request, turn, TTL, cache write…', keywords: 'glossary thuat ngu' },
            {
              path: 'reference/reading-transcripts.html',
              title: 'Đọc transcript JSONL',
              summary: 'Tự điều tra usage của một session',
              keywords: 'jsonl transcript usage script report',
            },
          ],
        },
      ],
    },
  ],
};
