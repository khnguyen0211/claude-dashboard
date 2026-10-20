// The VS Code link built for a file: documented form vscode://file/<path>, every part URL-encoded but the drive.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vscodeLink } from '../../../src/infrastructure/os/open-in-apps.ts';

test('vscode link: forward slashes, spaces / # / % / Vietnamese encoded, drive kept', () => {
  assert.equal(vscodeLink(String.raw`C:\work\my app\a#1.ts`), 'vscode://file/C:/work/my%20app/a%231.ts');
  assert.equal(vscodeLink(String.raw`D:\Công ty\50%.md`), 'vscode://file/D:/C%C3%B4ng%20ty/50%25.md');
});
