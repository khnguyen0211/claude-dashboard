// Finds the `claude` program on PATH so it can be started WITHOUT a shell (no `shell: true`:
// arguments are then passed as-is, nothing is re-parsed by cmd.exe; also fixes Node's DEP0190).
// Windows installs seen on this machine (10/10/2026, Claude Code 2.1.295):
//   - npm global: <prefix>\claude.cmd, an npm shim; the package's own bin entry
//     (node_modules\@anthropic-ai\claude-code\package.json -> "bin.claude") is a native claude.exe
//   - native installer: %USERPROFILE%\.local\bin\claude.exe
// The npm package.json is read instead of parsing the shim: that file is npm's documented contract.
// Any other `.cmd`/`.bat` (unknown wrapper, the tests' fake) is run through cmd.exe with explicit quoting.
import fs from 'node:fs';
import path from 'node:path';

export type ClaudeExecutable = { readonly kind: 'exe'; readonly file: string } | { readonly kind: 'cmd-script'; readonly file: string };

const isFile = (file: string) => {
  try {
    return fs.statSync(file).isFile();
  } catch {
    return false;
  }
};

/** The native binary an npm global shim in `dir` points to, when the package declares one. */
function npmPackageBinary(dir: string): string | null {
  const pkgDir = path.join(dir, 'node_modules', '@anthropic-ai', 'claude-code');
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8')) as { bin?: string | Record<string, string> };
    const bin = typeof pkg.bin === 'string' ? pkg.bin : pkg.bin?.claude;
    if (!bin || !/\.exe$/i.test(bin)) return null;
    const file = path.join(pkgDir, bin);
    return isFile(file) ? file : null;
  } catch {
    return null;
  }
}

function findOnWindows(dirs: readonly string[]): ClaudeExecutable | null {
  for (const dir of dirs) {
    const exe = path.join(dir, 'claude.exe');
    if (isFile(exe)) return { kind: 'exe', file: exe };
    for (const script of ['claude.cmd', 'claude.bat']) {
      if (!isFile(path.join(dir, script))) continue;
      const packaged = npmPackageBinary(dir);
      return packaged ? { kind: 'exe', file: packaged } : { kind: 'cmd-script', file: path.join(dir, script) };
    }
  }
  return null;
}

function findOnPosix(dirs: readonly string[]): ClaudeExecutable | null {
  for (const dir of dirs) {
    const file = path.join(dir, 'claude');
    try {
      fs.accessSync(file, fs.constants.X_OK);
      if (isFile(file)) return { kind: 'exe', file };
    } catch {
      // not here
    }
  }
  return null;
}

/** First `claude` on `pathValue` (same order a shell would use), or null when not installed. */
export function findClaudeExecutable(pathValue: string, platform: NodeJS.Platform = process.platform): ClaudeExecutable | null {
  const dirs = pathValue.split(path.delimiter).filter(Boolean);
  return platform === 'win32' ? findOnWindows(dirs) : findOnPosix(dirs);
}
