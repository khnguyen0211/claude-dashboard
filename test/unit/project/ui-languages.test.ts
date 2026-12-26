// Plan 12 row 4: the UI speaks two languages, machine-checked: a Vietnamese text in web/ is always the second half of `tr(en, vi)`,
// and every fixed text of a page has both (`{{English|Tiếng Việt}}`). A new text in one language only fails here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const VIETNAMESE = /[ăâđêôơưáàảãạắằẳẵặấầẩẫậéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/i;

/** Words that stay as they are in both languages. */
const SAME_IN_BOTH: ReadonlySet<string> = new Set(['Tiếng Việt']);

function files(dir: string, ext: string): string[] {
  return fs
    .readdirSync(path.join(ROOT, dir), { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith(ext) && !f.replace(/\\/g, '/').startsWith('dist/'))
    .map((f) => `${dir}/${f.replace(/\\/g, '/')}`);
}

/** Vietnamese texts of a module that are not the second argument of `tr` ("line: text"). */
export function untranslated(source: string): string[] {
  const file = ts.createSourceFile('x.ts', source, ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  const visit = (node: ts.Node, vietnameseSide: boolean): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'tr') {
      node.arguments.forEach((arg, i) => visit(arg, i === 1));
      return;
    }
    if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) && !vietnameseSide) {
      if (VIETNAMESE.test(node.text) && !SAME_IN_BOTH.has(node.text))
        found.push(`${file.getLineAndCharacterOfPosition(node.getStart()).line + 1}: ${node.text.trim().slice(0, 60)}`);
    }
    ts.forEachChild(node, (child) => visit(child, vietnameseSide));
  };
  visit(file, false);
  return found;
}

test('the check itself: Vietnamese outside tr(), in its English half, or in a template is found', () => {
  assert.deepEqual(untranslated("const a = tr('Lock', 'Khoá');"), []);
  assert.deepEqual(untranslated('const a = html`<b>${tr("Lock", "Khoá")}</b>`;'), []);
  assert.deepEqual(untranslated("const a = 'Khoá';"), ['1: Khoá']);
  assert.deepEqual(untranslated("const a = tr('Khoá', 'Khoá');"), ['1: Khoá']);
  assert.equal(untranslated('const a = html`<b>Khoá ${1} lại</b>`;').length, 2);
});

test('web/: every Vietnamese text has its English one beside it', () => {
  const all = files('web', '.ts');
  assert.ok(all.length > 80, 'found the modules');
  assert.deepEqual(
    all.flatMap((f) => untranslated(fs.readFileSync(path.join(ROOT, f), 'utf8')).map((x) => `${f}:${x}`)),
    [],
  );
});

test('pages: every fixed Vietnamese text is written as {{English|Vietnamese}}', () => {
  const pages = [...files('dashboard', '.html'), ...files('public', '.html'), ...files('landing', '.html')];
  assert.ok(pages.length >= 6, 'found the pages');
  const left = pages.flatMap((f) => {
    const html = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    const pairs = [...html.matchAll(/\{\{([^|{}]*)\|([^{}]*)\}\}/g)];
    const badPair = pairs.filter((m) => !m[1]?.trim() || !m[2]?.trim() || VIETNAMESE.test(m[1])).map((m) => `${f}: ${m[0]}`);
    const alone = html
      .replace(/\{\{[^{}]*\}\}/g, '')
      .split('\n')
      .filter((line) => VIETNAMESE.test(line) || line.includes('{{'));
    return [...badPair, ...alone.map((line) => `${f}: ${line.trim().slice(0, 80)}`)];
  });
  assert.deepEqual(left, []);
});
