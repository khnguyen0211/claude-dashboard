// The tools line of a turn counts by name (Claude's text itself: markdown.test.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toolsLine } from '../../../web/project-detail/conversations/turn-view.ts';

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
