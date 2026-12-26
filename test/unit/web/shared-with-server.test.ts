// The browser cannot import the server's code (only its types), so a few rules are written on both sides: they must stay equal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROJECT_COLORS } from '../../../src/domain/project/project.ts';
import { stripDiacritics } from '../../../src/domain/shared/text.ts';
import * as form from '../../../web/projects/project-colors.ts';
import { plainLetters } from '../../../web/shared/project-format.ts';

test('the colours a project can have are the ones the server accepts, in its order', () => {
  assert.deepEqual([...form.PROJECT_COLORS], [...PROJECT_COLORS]);
});

test('letters without diacritics: the search on the page and the one on the server agree', () => {
  for (const text of ['Café Noir', 'Dự án Đăng nhập', 'đường', 'ÀÉÎÕÜ ñ', 'plain', '🏮 lễ hội'])
    assert.equal(plainLetters(text), stripDiacritics(text));
});
