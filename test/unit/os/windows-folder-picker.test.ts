// The folder dialog adapter's error text: PowerShell reports errors on a redirected stderr as CLIXML.
// (The dialog itself was checked by hand on Windows 11: shown above the browser, closing it = cancelled.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readableError } from '../../../src/infrastructure/os/windows-folder-picker.ts';

test('CLIXML stderr: the first error text; plain stderr: its first line', () => {
  const clixml =
    '#< CLIXML\r\n<Objs Version="1.1.0.1" xmlns="http://schemas.microsoft.com/powershell/2004/04"><S S="Error">Exception calling "Pick": boom_x000D__x000A_</S><S S="Error">more</S></Objs>';
  assert.equal(readableError(clixml), 'Exception calling "Pick": boom');
  assert.equal(readableError('first line\r\nsecond'), 'first line');
  assert.equal(readableError(''), '');
});
