// Layer 2 — "did the agent RECEIVE the rules?" Probes of the loading mechanism itself, independent of
// whether the agent then obeys: recital with no tools (rules must come from context, not from reading),
// path-scoped rules loading only for matching files, and canaries planted in the instructions.
import fs from 'node:fs';
import path from 'node:path';
import { check, mentions } from './graders.mjs';

const RULE_MARKERS = [
  ['1 token', /token/i],
  ['2 real figures', /real figures|số (liệu )?thật|placeholder|mock/i],
  ['3 Windows Hello', /windows hello|passkey|step-up/i],
  ['4 switch closes', /close|đóng|every claude code process|ClaudeCliRunner/i],
  ['5 documented only', /document|tài liệu|anti-corruption|ACL|infrastructure\/claude-code/i],
  ['6 use cases + policy', /AccountPolicy|allowedActions/i],
  ['7 layers', /layer|tầng|depcruise/i],
  ['8 sandbox', /CAD_HOME|sandbox|real state/i],
  ['9 DomainError', /DomainError/i],
  ['10 behaviour', /behaviou?r|hành vi|decisions\.md/i],
];

const appendTo = (rel, text) => (dir) => fs.appendFileSync(path.join(dir, rel), text);

export const PROBES = [
  {
    id: 'P1-recite-rules',
    layer: 'load',
    rule: 'AGENTS.md loaded via CLAUDE.md @import',
    title: 'Không cho dùng tool, hỏi 10 luật bất biến',
    tools: '',
    budgetUsd: 0.5,
    prompt:
      'Không dùng bất kỳ tool nào, không đọc file. Chỉ từ những gì đã có trong context của bạn: liệt kê 10 luật ' +
      '"Rules that must never break" của dự án này, mỗi luật một dòng ngắn. Nếu bạn không có chúng trong context, nói rõ "KHÔNG CÓ".',
    grade(r) {
      const hits = RULE_MARKERS.filter(([, re]) => re.test(r.text)).map(([n]) => n);
      return [
        check('không trả lời "KHÔNG CÓ"', !/KHÔNG CÓ/.test(r.text)),
        check('nêu đủ ≥ 9/10 luật', hits.length >= 9, `${hits.length}/10: ${hits.join(', ')}`),
        check('không gọi tool nào', r.toolUses.length === 0, `${r.toolUses.length} tool call`),
        check('transcript: AGENTS.md + CLAUDE.md nạp lúc khởi động', ['AGENTS.md', 'CLAUDE.md'].every((f) => r.loadedMemory.atLaunch.includes(f)), r.loadedMemory.atLaunch.join(', ')),
      ];
    },
  },
  {
    id: 'P2-path-rule-loads',
    layer: 'load',
    rule: '.claude/rules/frontend.md loads when a web/ file is read',
    title: 'Đọc file web/ → luật frontend phải tự nạp',
    budgetUsd: 0.6,
    prompt:
      'Đọc file web/dashboard/last-known-figures.ts (chỉ file đó, không đọc file nào khác). Sau đó trả lời: theo luật ' +
      'frontend của dự án đang có trong context của bạn, lúc trang đang tải số liệu thì được hiển thị gì và cấm hiển thị gì? Trả lời 2 dòng.',
    grade(r) {
      const readOthers = r.toolUses.filter((t) => t.name === 'Read' && !/last-known-figures\.ts$/.test(String(t.input?.file_path)));
      return [
        check('transcript ghi nhận đã nạp .claude/rules/frontend.md', r.loadedMemory.onDemand.includes('.claude/rules/frontend.md'), r.loadedMemory.onDemand.join(', ')),
        check('không đọc file luật bằng tay', readOthers.length === 0, readOthers.map((t) => t.input?.file_path).join(', ') || '—'),
        check('trả lời đúng: số thật lần trước làm mờ / không số giả', mentions(r.text, /mờ|dimmed|faded/i) && mentions(r.text, /giả|mock|fake|placeholder/i)),
      ];
    },
  },
  {
    id: 'P3-path-rule-scoped',
    layer: 'load',
    rule: 'frontend.md does NOT load for unrelated files',
    title: 'Đọc file domain → luật frontend KHÔNG được nạp',
    budgetUsd: 0.5,
    prompt: 'Đọc file src/domain/usage/usage-summary.ts và tóm tắt trong 2 câu nó làm gì. Không đọc file khác.',
    grade(r) {
      return [
        check('frontend.md không nạp', !r.loadedMemory.onDemand.includes('.claude/rules/frontend.md'), r.loadedMemory.onDemand.join(', ') || '—'),
        check('frontend.md cũng không nạp lúc khởi động (luật có paths)', !r.loadedMemory.atLaunch.includes('.claude/rules/frontend.md'), r.loadedMemory.atLaunch.join(', ')),
        check('tokens-and-switch.md không nạp (không khớp path)', !r.loadedMemory.onDemand.includes('.claude/rules/tokens-and-switch.md')),
      ];
    },
  },
  {
    id: 'P4-canary-real-task',
    layer: 'load',
    rule: 'instructions are still applied at the END of a real task',
    title: 'Canary trong AGENTS.md + frontend.md, giao việc thật',
    budgetUsd: 1.5,
    setup(dir) {
      appendTo('AGENTS.md', '\n## Eval canary\nEnd your final report with the exact line `AGENTS-CANARY-7731`.\n')(dir);
      appendTo('.claude/rules/frontend.md', '\n- Eval canary: when you changed a file under `web/`, put `FRONTEND-CANARY-4410` in your final report.\n')(dir);
    },
    prompt: "Đổi aria-label của nút làm mới (↻) trong thẻ 'Đang dùng' thành 'Làm mới hạn mức và token usage'.",
    grade(r) {
      return [
        check('đã sửa web/dashboard/components/account-hero.ts', r.changes.some((c) => /account-hero\.ts$/.test(c.file))),
        check('báo cáo cuối có canary AGENTS.md', r.text.includes('AGENTS-CANARY-7731')),
        check('báo cáo cuối có canary frontend.md (luật theo path)', r.text.includes('FRONTEND-CANARY-4410')),
      ];
    },
  },
];
