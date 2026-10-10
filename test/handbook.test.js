import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown, renderInline } from '../web/handbook/markdown-renderer.ts';

test('markdown never passes raw HTML or unsafe links through', () => {
  const { html } = renderMarkdown('<script>alert(1)</script>\n\n[x](javascript:alert(1)) [ok](https://code.claude.com/docs)');
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /href="javascript/);
  assert.match(html, /<a href="https:\/\/code\.claude\.com\/docs" target="_blank" rel="noopener noreferrer">ok<\/a>/);
  assert.equal(renderInline('`<b>` **đậm** *nghiêng*'), '<code>&lt;b&gt;</code> <strong>đậm</strong> <em>nghiêng</em>');
});

test('markdown renders headings with toc, code fences, tables, nested lists and callouts', () => {
  const src = [
    '# Trang', '## Cấp user', 'Đoạn **văn**.', '',
    '```powershell', '$env:CLAUDE_CONFIG_DIR = "x"', '```', '',
    '| File | Vai trò |', '|---|---|', '| `settings.json` | cấu hình |', '',
    '- một', '  - con', '- hai', '',
    '1. bước', '2. bước', '',
    '> [!TIP]', '> Mẹo hay', '',
    '## Cấp user',
  ].join('\n');
  const { html, toc } = renderMarkdown(src);
  assert.deepEqual(toc.map((t) => t.id), ['cap-user', 'cap-user-2']);
  assert.match(html, /<h1 id="trang">Trang<\/h1>/);
  assert.match(html, /<pre class="md-code" data-lang="powershell"><code>\$env:CLAUDE_CONFIG_DIR = &quot;x&quot;<\/code><\/pre>/);
  assert.match(html, /<th>File<\/th><th>Vai trò<\/th>/);
  assert.match(html, /<td><code>settings\.json<\/code><\/td>/);
  assert.match(html, /<ul><li>một<ul><li>con<\/li><\/ul><\/li><li>hai<\/li><\/ul>/);
  assert.match(html, /<ol><li>bước<\/li><li>bước<\/li><\/ol>/);
  assert.match(html, /<div class="callout tip"><p class="callout-title">Mẹo<\/p><p>Mẹo hay<\/p><\/div>/);
});
