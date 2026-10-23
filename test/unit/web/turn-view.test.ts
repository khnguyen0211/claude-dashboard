// How a turn's text shows: paragraphs with `inline code`, fenced code blocks (also unclosed), nothing else is markup
// (decision 39); the tools line counts by name.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textBlocks, toolsLine } from '../../../web/project-detail/conversations/turn-view.ts';

test('text, inline code and fenced code blocks; an unmatched backtick and HTML stay plain text', () => {
  assert.deepEqual(textBlocks('Chạy `npm test` rồi xem:\n```bash\nnpm run check\n```\nXong <b>nhé</b> `'), [
    {
      kind: 'text',
      pieces: [
        { code: false, text: 'Chạy ' },
        { code: true, text: 'npm test' },
        { code: false, text: ' rồi xem:' },
      ],
    },
    { kind: 'code', text: 'npm run check' },
    { kind: 'text', pieces: [{ code: false, text: 'Xong <b>nhé</b> `' }] },
  ]);
  assert.deepEqual(textBlocks('```\nchưa đóng\nvẫn là code'), [{ kind: 'code', text: 'chưa đóng\nvẫn là code' }]);
  assert.deepEqual(textBlocks('  '), []);
});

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
