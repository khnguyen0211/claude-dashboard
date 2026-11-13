// The tools line of a turn counts by name (Claude's text itself: markdown.test.ts); the turn-branch wording (plans/09).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { branchOriginLine, toolsLine, turnBranchSummary } from '../../../web/project-detail/conversations/turn-view.ts';

test('tools line: names in order, a count only when used more than once; none = null', () => {
  assert.equal(
    toolsLine([
      { name: 'Read', count: 6 },
      { name: 'Grep', count: 1 },
    ]),
    '🔧 Read × 6 · Grep',
  );
  assert.equal(toolsLine([]), null);
});

test('turn branch wording: which turns the branch keeps and leaves out; where a branch came from (plans/09 §4.6)', () => {
  assert.deepEqual(turnBranchSummary({ turn: 2, total: 5 }), {
    title: 'Rẽ nhánh sau lượt 3?',
    keeps: 'Conversation mới giữ lượt 1–3, bỏ 2 lượt sau. Bản gốc giữ nguyên.',
  });
  assert.equal(turnBranchSummary({ turn: 0, total: 2 }).keeps, 'Conversation mới giữ lượt 1, bỏ 1 lượt sau. Bản gốc giữ nguyên.');
  assert.equal(branchOriginLine({ title: 'Sửa đăng nhập', turn: 2 }), '⑂ Rẽ nhánh từ «Sửa đăng nhập» · sau lượt 3');
  assert.equal(branchOriginLine({ title: null, turn: 0 }), '⑂ Rẽ nhánh từ conversation gốc · sau lượt 1');
  assert.equal(branchOriginLine(null), null);
});
