// Giving a terminal back before the program in it is closed by force (plans/16 §4, row 14), on real Windows consoles
// without Claude: a raw console becomes usable, an ordinary one is not touched, and nothing here can stop a switch.
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RESET_SEQUENCE, restoreConsoleModes } from '../../../src/infrastructure/os/restore-console-modes.ts';

const FIXTURE = path.resolve(import.meta.dirname, '..', '..', 'fixtures', 'console-program.mjs');
const skip = process.platform !== 'win32' && 'Windows only';

async function consoleProgram(t: TestContext, mode: 'raw' | 'cooked'): Promise<number> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'console-'));
  const out = path.join(dir, 'ready');
  const child = spawn(process.execPath, [FIXTURE, mode, out], { windowsHide: true, stdio: 'ignore' });
  t.after(() => {
    child.kill();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  for (let i = 0; !fs.existsSync(out); i++) {
    if (i > 100) throw new Error('the console program did not start');
    await new Promise((r) => setTimeout(r, 50));
  }
  return child.pid as number;
}

test('a raw console is given back (line input on again); an ordinary one and a missing process are left alone', { skip }, async (t) => {
  const raw = await consoleProgram(t, 'raw');
  const cooked = await consoleProgram(t, 'cooked');
  const gone = 999_999_996;
  const first = await restoreConsoleModes([raw, cooked, gone]);
  assert.deepEqual(Object.fromEntries(first), { [raw]: 'restored', [cooked]: 'untouched', [gone]: 'no-console' });
  assert.equal((await restoreConsoleModes([raw])).get(raw), 'untouched', 'it reads lines again');
});

test('nothing to restore: no process is started; odd pids never reach the script', async () => {
  assert.equal((await restoreConsoleModes([])).size, 0);
  assert.equal((await restoreConsoleModes([-1, 1.5, Number.NaN])).size, 0);
});

test('the reset switches off what was measured on after a kill: keyboard protocol, bracketed paste, mouse, alternate screen', () => {
  for (const off of ['\x1b[=0;1u', '\x1b[?2004l', '\x1b[?1003l', '\x1b[?1006l', '\x1b[?1049l', '\x1b[?25h'])
    assert.ok(RESET_SEQUENCE.includes(off), JSON.stringify(off));
});
