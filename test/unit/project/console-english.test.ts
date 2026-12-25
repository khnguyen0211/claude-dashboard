// Decision 91: what the console, the scripts, the CLI and the cache guard print is English, and so are code comments. The
// pages keep both languages (`tr(en, vi)`, `{{en|vi}}`: ui-languages.test.ts); their Vietnamese half lives in web/ and in
// src/i18n/*-vi.ts only. Also catches Vietnamese typed without accents ("Dang build va chay server").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const ACCENTED = /[ăâđêôơưáàảãạắằẳẵặấầẩẫậéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/i;
/** Word pairs no English text has. */
const UNACCENTED =
  /\b(khong (co|the|con)|dang (chay|nhap|build|mo|dung)|da (cai|go|tat|dung|xoa|chuyen)|chay (lai|ngay|ngam)|thu muc|tiep tuc|chua (co|the))\b/i;
/** [file, part of the line, why] */
const ALLOWED: ReadonlyArray<readonly [string, string, string]> = [
  ['src/application/conversations/conversation-queries.ts', 'HIDDEN_PREFIX', 'the search word the Vietnamese page shows'],
  ['src/domain/shared/text.ts', '.replace(/', 'the letter without a decomposition'],
  ['src/domain/shared/text.ts', 'Café', 'an accented example'],
  ['src/infrastructure/claude-code/claude-session-opener.ts', 'Café', 'an accented example'],
  ['src/i18n/format-error.ts', '  vi: ', 'the Vietnamese half of a message for the pages'],
];

export const isVietnamese = (line: string): boolean => ACCENTED.test(line) || UNACCENTED.test(line);

test('the server, the scripts, the CLI and the hooks are written in English only', () => {
  const tracked = execFileSync('git', ['ls-files', '-co', '--exclude-standard', 'src', 'scripts', 'server.js', '*.bat', '.claude/hooks'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  const files = tracked
    .split('\n')
    .filter((f) => /\.(ts|m?js|ps1|bat)$/.test(f) && !f.endsWith('-vi.ts') && fs.existsSync(path.join(ROOT, f)));
  assert.ok(files.length > 150, 'found the files');
  const left = files.flatMap((f) =>
    fs
      .readFileSync(path.join(ROOT, f), 'utf8')
      .split('\n')
      .flatMap((line, i) =>
        isVietnamese(line) && !ALLOWED.some(([file, part]) => file === f && line.includes(part))
          ? [`${f}:${i + 1}: ${line.trim().slice(0, 100)}`]
          : [],
      ),
  );
  assert.deepEqual(left, []);
});

test('the check itself: with and without accents, not on English', () => {
  for (const vi of ['Đã chuyển', 'echo Dang build va chay server', 'Khong co server nao', 'Da tat server'])
    assert.equal(isVietnamese(vi), true, vi);
  for (const en of ['Building and starting the server', 'No server is running', 'data moved to C:/da/tat'])
    assert.equal(isVietnamese(en), false, en);
});
