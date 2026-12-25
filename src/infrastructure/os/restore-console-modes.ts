// Gives a terminal back in a usable state when the full-screen program in it is about to be closed by force
// (`taskkill /F`): the program cannot undo what it switched on, so the shell inherits a console without echo or
// Ctrl+C handling and a terminal that types `^[[99;5u` for Ctrl+C. Measured 25/12/2026 with Claude Code 2.1.358 in
// Windows Terminal 1.25 and a PowerShell window: kitty keyboard flags 0 -> 5, bracketed paste on, input mode
// 0x1F7 -> 0x208 (plans/16-parallel-accounts.md §2).
// Done BEFORE the program is closed, on purpose: its shell only continues once the program is gone, so it always finds
// a clean console. Afterwards would be too late (PSReadLine remembers the mode it finds at its first prompt).
// Only consoles in raw mode (no line input) are touched. Best effort: a failure never stops the caller.
// Node cannot attach to another console, hence a short-lived Windows PowerShell with the Win32 calls.
import { execFile } from 'node:child_process';

/** Usually half a second; a busy machine has needed more than 10 s to start PowerShell (seen 26/12/2026). */
const TIMEOUT_MS = 30_000;

const ESC = '\x1b';
/**
 * What full-screen terminal programs switch on, switched off. Focus reports (1004) and win32 input (9001) are left
 * alone: the Windows console keeps them on for itself, also without any program.
 */
export const RESET_SEQUENCE = [
  `${ESC}7${ESC}[?1049l`, // leave the alternate screen; the cursor is saved first, so nothing moves outside of it
  `${ESC}[<99u${ESC}[=0;1u`, // kitty keyboard protocol: drop every pushed level, no flags
  `${ESC}[>4;0m`, // modifyOtherKeys
  ...[1000, 1002, 1003, 1006, 2004, 2026].map((mode) => `${ESC}[?${mode}l`), // mouse, bracketed paste, held output
  `${ESC}[?25h${ESC}[0m`, // cursor visible, plain colours
  `\r\n${ESC}[J`, // the shell's prompt starts on a clean line
].join('');

const CONSOLE_CS = String.raw`
using System;
using System.Runtime.InteropServices;

public static class CadConsole {
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool AttachConsole(uint pid);
  [DllImport("kernel32.dll")] static extern bool FreeConsole();
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr CreateFileW(string name, uint access, uint share, IntPtr sec, uint create, uint flags, IntPtr template);
  [DllImport("kernel32.dll")] static extern bool GetConsoleMode(IntPtr h, out uint mode);
  [DllImport("kernel32.dll")] static extern bool SetConsoleMode(IntPtr h, uint mode);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool WriteConsoleW(IntPtr h, string text, uint chars, out uint written, IntPtr reserved);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);

  const uint READ_WRITE = 0xC0000000, SHARE = 3, OPEN_EXISTING = 3;
  const uint LINE_INPUT = 0x2, SHELL_INPUT = 0x1F7; // what a new console window starts with
  const uint PROCESSED_OUTPUT = 0x1, VT_OUTPUT = 0x4;

  static IntPtr Open(string name) { return CreateFileW(name, READ_WRITE, SHARE, IntPtr.Zero, OPEN_EXISTING, 0, IntPtr.Zero); }

  public static string Restore(uint pid, string reset) {
    FreeConsole();
    if (!AttachConsole(pid)) return "no-console";
    IntPtr input = Open("CONIN$"), output = Open("CONOUT$");
    try {
      uint inMode, outMode, written;
      if (!GetConsoleMode(input, out inMode) || !GetConsoleMode(output, out outMode)) return "no-console";
      if ((inMode & LINE_INPUT) != 0) return "untouched";
      SetConsoleMode(output, outMode | PROCESSED_OUTPUT | VT_OUTPUT);
      WriteConsoleW(output, reset, (uint)reset.Length, out written, IntPtr.Zero);
      SetConsoleMode(output, outMode);
      return SetConsoleMode(input, SHELL_INPUT) ? "restored" : "failed";
    } finally {
      CloseHandle(input);
      CloseHandle(output);
      FreeConsole();
    }
  }
}
`;

const SCRIPT = [
  '$ErrorActionPreference = "Stop"',
  '$ProgressPreference = "SilentlyContinue"',
  `Add-Type -TypeDefinition @'\n${CONSOLE_CS}\n'@`,
  '$reset = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($env:CAD_CONSOLE_RESET))',
  'foreach ($p in $env:CAD_CONSOLE_PIDS.Split(",")) { [Console]::Out.WriteLine($p + " " + [CadConsole]::Restore([uint32]$p, $reset)) }',
].join('\n');

/** `restored`; `untouched` = its console was not in raw mode; `no-console` = it has none, or it is gone. */
export type ConsoleRestoreResult = 'restored' | 'untouched' | 'no-console' | 'failed';

const RESULTS: ReadonlySet<string> = new Set(['restored', 'untouched', 'no-console', 'failed']);

/** What happened per pid; empty when nothing could be done (not Windows, PowerShell failed or took too long). */
export function restoreConsoleModes(pids: readonly number[]): Promise<Map<number, ConsoleRestoreResult>> {
  const wanted = pids.filter((pid) => Number.isInteger(pid) && pid > 0);
  if (process.platform !== 'win32' || !wanted.length) return Promise.resolve(new Map());
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(SCRIPT, 'utf16le').toString('base64')],
      {
        env: {
          ...process.env,
          CAD_CONSOLE_PIDS: wanted.join(','),
          CAD_CONSOLE_RESET: Buffer.from(RESET_SEQUENCE, 'utf8').toString('base64'),
        },
        windowsHide: true,
        timeout: TIMEOUT_MS,
      },
      (err, stdout) => {
        if (err) console.warn(`[restore-console] ${err.message.split('\n')[0]?.slice(0, 200)}`);
        const results = new Map<number, ConsoleRestoreResult>();
        for (const [, pid, result] of stdout.matchAll(/^(\d+) ([\w-]+)\s*$/gm))
          if (result && RESULTS.has(result)) results.set(Number(pid), result as ConsoleRestoreResult);
        resolve(results);
      },
    );
  });
}
