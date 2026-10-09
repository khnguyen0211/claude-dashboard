// Opens a NEW console window running a PowerShell command (Windows), via `cmd /c start`.
// Why not spawn(..., { detached: true })? Verified 07/10/2026: the PowerShell window it starts is gone
// within 5s. Why build the command line by hand? `start` only takes its first argument as the window
// title when it is in double quotes; Node quotes an argument only when it contains a space, so a
// title without a space was run as a program (error dialog, hung cmd). Here the quoting is explicit.
import { spawn } from 'node:child_process';

export interface ConsoleWindowRequest {
  /** Window title; must not contain `"` or `%`. */
  readonly title: string;
  /** PowerShell command; must not contain `"` or `%` (cmd expands % even inside quotes). */
  readonly command: string;
  readonly cwd: string;
  readonly env?: NodeJS.ProcessEnv;
  readonly noProfile?: boolean;
}

export function openConsoleWindow({ title, command, cwd, env = process.env, noProfile = false }: ConsoleWindowRequest): void {
  for (const [name, value] of [
    ['title', title],
    ['command', command],
  ] as const) {
    if (/["%]/.test(value)) throw new Error(`openConsoleWindow: ${name} must not contain " or %`);
  }
  const ps = `powershell.exe -NoExit${noProfile ? ' -NoProfile' : ''} -Command "${command}"`;
  // Same shape Node uses for shell:true: cmd /d /s /c "<line>", passed verbatim
  const child = spawn('cmd.exe', ['/d', '/s', '/c', `"start "${title}" ${ps}"`], {
    cwd,
    env,
    stdio: 'ignore',
    windowsHide: true,
    windowsVerbatimArguments: true,
  });
  child.unref();
}
