// Plans from 18 on (three files: requirements.md, design.md, tasks.md): every behaviour in design.md answers the five questions of
// rule 13 (it fails / not known / twice at once / cut off / session over) or says why one does not apply ("KAD: …"), and its tests
// exist. A plan written before the work, checked again after it: a test that was renamed or never written turns this red.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, exists } from '../../support/source-files.ts';

const QUESTIONS = ['Lỗi', 'Không biết', 'Hai lần cùng lúc', 'Đứt giữa chừng', 'Hết phiên'];
const NOT_APPLICABLE = /^KAD(?!:\s*\S.{3})/;

const cells = (row: string) =>
  row
    .split(/(?<!\\)\|/)
    .slice(1, -1)
    .map((c) => c.trim());

/** What is missing in the matrix of one design.md; `isThere`: does a test file exist? */
function gaps(design: string, isThere: (file: string) => boolean): string[] {
  const lines = design.split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith('|') && QUESTIONS.every((q) => cells(l).includes(q)));
  if (start < 0) return [`no matrix with the columns ${QUESTIONS.join(', ')}`];
  const head = cells(lines[start] as string);
  const rows: string[][] = [];
  for (const line of lines.slice(start + 2)) {
    if (!line.startsWith('|')) break;
    rows.push(cells(line));
  }
  if (!rows.length) return ['the matrix is empty'];
  return rows.flatMap((row) => {
    const name = row[0] ?? '?';
    const unanswered = QUESTIONS.filter((q) => {
      const answer = row[head.indexOf(q)] ?? '';
      return answer.length < 3 || NOT_APPLICABLE.test(answer);
    });
    const tests = [...(row[head.indexOf('Test')] ?? '').matchAll(/`([^`]+)`/g)].map((m) => m[1] as string);
    return [
      ...unanswered.map((q) => `${name}: "${q}" is not answered`),
      ...(tests.length ? [] : [`${name}: no test`]),
      ...tests.filter((file) => !isThere(file)).map((file) => `${name}: ${file} does not exist`),
    ];
  });
}

const plans = (exists('plans') ? fs.readdirSync(path.join(ROOT, 'plans'), { withFileTypes: true }) : [])
  .filter((e) => e.isDirectory() && Number(/^(\d+)-/.exec(e.name)?.[1]) >= 18)
  .map((e) => e.name);

test(
  'every plan has its three files, and its matrix answers the five questions with tests that exist',
  { skip: !exists('plans') && 'the plans are on the owner’s machine only (decision 102)' },
  () => {
    assert.ok(plans.length >= 2);
    const problems = plans.flatMap((plan) => {
      const missing = ['requirements.md', 'design.md', 'tasks.md'].filter((f) => !exists(`plans/${plan}/${f}`));
      if (missing.length) return missing.map((f) => `${plan}: ${f} is missing`);
      return gaps(fs.readFileSync(path.join(ROOT, 'plans', plan, 'design.md'), 'utf8'), exists).map((gap) => `${plan}: ${gap}`);
    });
    assert.deepEqual(problems, []);
  },
);

test('what it must catch: no matrix, an empty answer, "KAD" without a reason, a test that is not there', () => {
  const head = `| Mã | ${QUESTIONS.join(' | ')} | Test |\n|---|---|---|---|---|---|---|\n`;
  const good = '| OK | báo lỗi | từ chối | khoá chặn | làm lại được | KAD: không qua web | `a.test.ts` |\n';
  assert.deepEqual(
    gaps(head + good, (f) => f === 'a.test.ts'),
    [],
  );
  assert.equal(gaps('# only words', () => true).length, 1);
  assert.deepEqual(
    gaps(
      `${head}| X | báo lỗi | | khoá chặn | KAD | KAD: | \`gone.test.ts\` |\n| Y | aaa | bbb | ccc | ddd | eee | later |\n`,
      () => false,
    ),
    [
      'X: "Không biết" is not answered',
      'X: "Đứt giữa chừng" is not answered',
      'X: "Hết phiên" is not answered',
      'X: gone.test.ts does not exist',
      'Y: no test',
    ],
  );
});
