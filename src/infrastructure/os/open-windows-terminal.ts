// Opens a NEW TAB in Windows Terminal (`wt.exe`, the most recent window, or a new one) running a
// PowerShell command. No shell: arguments go to wt.exe as an array. wt treats `;` as its own command
// separator, so every `;` of the PowerShell command is escaped as `\;` (documented `wt` syntax).
// Returns false when wt.exe cannot be started (not installed): the caller falls back to a console window.
import { spawn } from 'node:child_process';

export interface TerminalTabRequest {
  /** Tab title; `"`-free (sanitized by the caller). */
  readonly title: string;
  /** PowerShell command. */
  readonly command: string;
  readonly cwd: string;
  readonly env?: NodeJS.ProcessEnv;
}

/** wt reads `;` as "next command" in ANY argument (folder and title too): escape it everywhere. */
const wtEscape = (value: string) => value.replace(/;/g, '\\;');

/** wt.exe arguments: new tab in the last window, given folder and title, PowerShell running `command`. */
export function windowsTerminalArgs({ title, command, cwd }: TerminalTabRequest): string[] {
  return [
    '-w',
    '0',
    'new-tab',
    '--title',
    wtEscape(title),
    '-d',
    wtEscape(cwd),
    'powershell.exe',
    '-NoExit',
    '-Command',
    wtEscape(command),
  ];
}

export function openWindowsTerminalTab(request: TerminalTabRequest): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const child = spawn('wt.exe', windowsTerminalArgs(request), {
        cwd: request.cwd,
        env: request.env ?? process.env,
        stdio: 'ignore',
        detached: true,
        windowsHide: false,
      });
      child.once('error', () => resolve(false)); // ENOENT: Windows Terminal not installed
      child.once('spawn', () => {
        child.unref();
        resolve(true);
      });
    } catch {
      resolve(false);
    }
  });
}
