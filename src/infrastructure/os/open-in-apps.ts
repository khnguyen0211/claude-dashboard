// FileOpener on Windows, without a shell (a file name may contain `&` or `%`): VS Code through its documented
// `vscode://file/<path>` link handed to explorer.exe (which starts whatever app owns the link), Explorer with
// `/select,"<path>"` so the entry is highlighted in its folder. Windows paths cannot contain `"`.
import { spawn } from 'node:child_process';
import type { FileOpener } from '../../application/ports/project-files.ts';

/** "C:\a b\c#.ts" -> "vscode://file/C:/a%20b/c%23.ts" (the drive stays as is). */
export const vscodeLink = (abs: string): string =>
  'vscode://file/' +
  abs
    .replace(/\\/g, '/')
    .split('/')
    .map((s, i) => (i === 0 && /^[A-Za-z]:$/.test(s) ? s : encodeURIComponent(s)))
    .join('/');

function explorer(args: string): void {
  const child = spawn('explorer.exe', [args], { stdio: 'ignore', detached: true, windowsVerbatimArguments: true });
  child.on('error', (err) => console.warn(`[open] explorer.exe: ${err.message}`));
  child.unref();
}

export const windowsFileOpener: FileOpener = {
  open(path, app) {
    if (path.includes('"')) throw new Error('a Windows path cannot contain "');
    explorer(app === 'vscode' ? `"${vscodeLink(path)}"` : `/select,"${path}"`);
  },
};
