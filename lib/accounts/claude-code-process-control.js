// OS side of "close every Claude Code process before an account switch" (owner's decision D6:
// a switch closes ALL of them, no exception; only the process doing the switch survives).
// Claude Code processes keep the old token in memory and would write it back over the new one.
// Out of scope and never touched: the Claude desktop app (WindowsApps), which signs in separately.
import { execFile } from 'node:child_process';
import { ProcessTree } from '../system/process-tree.js';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

const norm = (s) => String(s || '').toLowerCase().replace(/\//g, '\\');

/** Pure filter over one process record { ProcessId, Name, ExecutablePath, CommandLine }. */
export function isClaudeCodeProcess(p) {
  const name = String(p.Name || '').toLowerCase();
  const exe = norm(p.ExecutablePath);
  const cmd = norm(p.CommandLine);
  if (exe.includes('\\windowsapps\\')) return false; // Claude desktop app (Electron)
  if (name === 'claude.exe' || name === 'claude') {
    // npm (@anthropic-ai\claude-code), VS Code extension (anthropic.claude-code-*), native installer
    return exe.includes('claude-code') || exe.endsWith('\\.local\\bin\\claude.exe') || cmd.includes('claude-code');
  }
  if (name === 'node.exe' || name === 'node') return /@anthropic-ai\\claude-code\\cli\.(m?js)/.test(cmd);
  return false;
}

/** The Claude in Chrome bridge (`claude --chrome-native-host`): Chrome starts it again on demand. */
export const isChromeBridge = (p) => norm(p.CommandLine).includes('--chrome-native-host');

/** PIDs of `pid` and all its ancestors (validated links, see ProcessTree). */
export const ancestorPids = (processes, pid) => new ProcessTree(processes).ancestorsOf(pid);

function run(file, args) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true, maxBuffer: 32 * 1024 * 1024 }, (err, stdout) => (err ? reject(err) : resolve(stdout)));
  });
}

/** Every process as { ProcessId, ParentProcessId, Name, ExecutablePath, CommandLine, CreatedMs } (CreatedMs: Windows only). */
export async function listAllProcesses() {
  if (process.platform === 'win32') {
    const ps = '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-CimInstance Win32_Process | '
      + 'Select-Object ProcessId,ParentProcessId,Name,ExecutablePath,CommandLine,'
      + '@{n="CreatedMs";e={ if ($_.CreationDate) { [DateTimeOffset]::new($_.CreationDate).ToUnixTimeMilliseconds() } else { 0 } }} '
      + '| ConvertTo-Json -Compress';
    return JSON.parse(await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps]) || '[]');
  }
  const out = await run('ps', ['-eo', 'pid=,ppid=,comm=,args=']);
  return out.split('\n').filter(Boolean).map((line) => {
    const [pid, ppid, comm, ...args] = line.trim().split(/\s+/);
    return { ProcessId: Number(pid), ParentProcessId: Number(ppid), Name: comm.split('/').pop(), ExecutablePath: comm, CommandLine: args.join(' ') };
  });
}

const isAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

/**
 * Executes a termination plan (see claude-process-termination-plan.js) and waits until every
 * planned process is gone. `tree: false` stops only that process (an ancestor of this one).
 */
export async function terminateProcesses(steps, { timeoutMs = 8000 } = {}) {
  for (const { pid, tree } of steps) {
    try {
      if (process.platform === 'win32') await run('taskkill', ['/PID', String(pid), ...(tree ? ['/T'] : []), '/F']);
      else process.kill(pid, 'SIGTERM');
    } catch { /* already exited, or killed with an earlier tree */ }
  }
  const deadline = Date.now() + timeoutMs;
  while (steps.some((s) => isAlive(s.pid))) {
    if (Date.now() > deadline) throw new DomainError('SESSIONS_NOT_STOPPED');
    await new Promise((r) => setTimeout(r, 200));
  }
}
