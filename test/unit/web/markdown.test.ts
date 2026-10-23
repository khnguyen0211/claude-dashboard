// Markdown of Claude's replies (decision 55): every construct Claude writes (measured on real replies), nesting,
// broken syntax staying text, HTML staying text, only safe links; the cache returns the same tree and stays bounded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBlocks } from '../../../web/project-detail/conversations/markdown/markdown-blocks.ts';
import { MarkdownCache } from '../../../web/project-detail/conversations/markdown/markdown-cache.ts';
import { parseInline } from '../../../web/project-detail/conversations/markdown/markdown-inline.ts';

const t = (text: string) => ({ kind: 'text', text });

test('inline: code, strong, em, del, nested; snake_case and a lone * stay text; \\ escapes', () => {
  assert.deepEqual(parseInline('Chạy `npm test` **xong *rồi*** ~~cũ~~'), [
    t('Chạy '),
    { kind: 'code', text: 'npm test' },
    t(' '),
    { kind: 'strong', children: [t('xong '), { kind: 'em', children: [t('rồi')] }] },
    t(' '),
    { kind: 'del', children: [t('cũ')] },
  ]);
  assert.deepEqual(parseInline('file_name_x và 2 * 3 = 6, \\*không nghiêng\\*'), [t('file_name_x và 2 * 3 = 6, *không nghiêng*')]);
  assert.deepEqual(parseInline('``a ` b``'), [{ kind: 'code', text: 'a ` b' }]);
  assert.deepEqual(parseInline('**chưa đóng và `chưa đóng'), [t('**chưa đóng và `chưa đóng')]);
  assert.deepEqual(parseInline('_nghiêng_'), [{ kind: 'em', children: [t('nghiêng')] }]);
});

test('inline: links only to http(s) / mailto; bare URLs without the sentence punctuation; HTML stays text', () => {
  assert.deepEqual(parseInline('[docs](https://code.claude.com/docs) và https://x.dev/a.'), [
    { kind: 'link', href: 'https://code.claude.com/docs', children: [t('docs')] },
    t(' và '),
    { kind: 'link', href: 'https://x.dev/a', children: [t('https://x.dev/a')] },
    t('.'),
  ]);
  assert.deepEqual(parseInline('[x](javascript:alert(1))'), [t('[x](javascript:alert(1))')]);
  assert.deepEqual(parseInline('<div onclick="x">'), [t('<div onclick="x">')]);
});

test('blocks: headings, paragraphs with line breaks, rules, quotes, fenced code with its language (unclosed runs to the end)', () => {
  assert.deepEqual(parseBlocks('## Cấu trúc\ndòng một\ndòng hai\n\n---\n> trích **dẫn**\n```ts\nconst a = 1;\n\n```\n```\nchưa đóng'), [
    { kind: 'heading', level: 2, children: [t('Cấu trúc')] },
    { kind: 'paragraph', children: [t('dòng một\ndòng hai')] },
    { kind: 'rule' },
    { kind: 'quote', blocks: [{ kind: 'paragraph', children: [t('trích '), { kind: 'strong', children: [t('dẫn')] }] }] },
    { kind: 'code', lang: 'ts', text: 'const a = 1;\n' },
    { kind: 'code', lang: null, text: 'chưa đóng' },
  ]);
});

test('blocks: tables (outer pipes optional, alignment, missing cells, escaped pipe) — what Claude writes most after lists', () => {
  const [table] = parseBlocks('| Sheet | Nội dung |\n|:---|---:|\n| **A** | x \\| y |\n| B |\n\nsau bảng');
  assert.deepEqual(table, {
    kind: 'table',
    align: ['left', 'right'],
    head: [[t('Sheet')], [t('Nội dung')]],
    rows: [
      [[{ kind: 'strong', children: [t('A')] }], [t('x | y')]],
      [[t('B')], []],
    ],
  });
  assert.equal(parseBlocks('a | b\n--- | ---\n1 | 2')[0]?.kind, 'table');
  assert.equal(parseBlocks('a | b không phải bảng')[0]?.kind, 'paragraph');
});

test('blocks: bullet / numbered / task lists, nested by indentation, a paragraph after a blank line ends the list', () => {
  const blocks = parseBlocks('- một\n  - con\n- [x] xong\n- [ ] chưa\n\n3. ba\n4. bốn\n   tiếp dòng\n\nhết');
  assert.deepEqual(blocks, [
    {
      kind: 'list',
      ordered: false,
      start: 1,
      items: [
        {
          checked: null,
          blocks: [
            { kind: 'paragraph', children: [t('một')] },
            { kind: 'list', ordered: false, start: 1, items: [{ checked: null, blocks: [{ kind: 'paragraph', children: [t('con')] }] }] },
          ],
        },
        { checked: true, blocks: [{ kind: 'paragraph', children: [t('xong')] }] },
        { checked: false, blocks: [{ kind: 'paragraph', children: [t('chưa')] }] },
      ],
    },
    {
      kind: 'list',
      ordered: true,
      start: 3,
      items: [
        { checked: null, blocks: [{ kind: 'paragraph', children: [t('ba')] }] },
        { checked: null, blocks: [{ kind: 'paragraph', children: [t('bốn\ntiếp dòng')] }] },
      ],
    },
    { kind: 'paragraph', children: [t('hết')] },
  ]);
});

test("the reply of the owner's screenshot: heading, table, list with bold + code, in order; the cache gives the same tree", () => {
  const reply =
    'File mới: `docs/a.xlsx`\n\n## Cấu trúc\n| Sheet | Nội dung |\n|---|---|\n| **Hướng dẫn** | Data |\n\n## Lưu ý\n- Hai file `format-rule` vẫn giữ.\n- **Q-01:** câu hỏi';
  assert.deepEqual(
    parseBlocks(reply).map((b) => b.kind),
    ['paragraph', 'heading', 'table', 'heading', 'list'],
  );
  const md = new MarkdownCache(2);
  const parsed = md.blocks(reply);
  assert.equal(md.blocks(reply), parsed, 'parsed once');
  md.blocks('a');
  md.blocks(reply); // used again: now the most recent
  md.blocks('b'); // over the size: the least recently used ("a") goes
  assert.equal(md.blocks(reply), parsed, 'still cached');
});
