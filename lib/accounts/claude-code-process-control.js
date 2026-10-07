// Finds and stops running Claude Code CLI sessions before an account switch: they keep the old
// token in memory and would write it back over the new one. Owner's decision: switching simply
// closes them (transcripts are append-only, `claude --continue` picks the conversation back up).
// Never touches: the Claude desktop app (WindowsApps), the Claude-in-Chrome native host, or any
// ancestor of the current process (e.g. the Claude session that runs this code).
import { execFile } from 'node:child_process';

/** Pure filter over one process record { ProcessId, Name, ExecutablePath, CommandLine }. */
export function isClaudeCodeCliProcess(p) {
  const name = String(p.Name || '').toLowerCase();
  const exe = String(p.ExecutablePath || '').toLowerCase().replace(/\//g, '\\');
  const cmd = String(p.CommandLine || '').toLowerCase().replace(/\//g, '\\');
  if (cmd.includes('--chrome-native-host')) return false;
  if (exe.includes('\\windowsapps\\')) return false; // Claude desktop app (Electron)
  if (name === 'claude.exe' || name === 'claude') {
    // npm (@anthropic-ai\claude-code), VS Code extension (anthropic.claude-code-*), native installer
    return exe.includes('claude-code') || exe.endsWith('\\.local\\bin\\claude.exe') || cmd.includes('claude-code');
  }
  if (name === 'node.exe' || name === 'node') return /@anthropic-ai\\claude-code\\cli\.(m?js)/.test(cmd);
  return false;
}

/** PIDs of `pid` and all its ancestors. */
export function ancestorPids(processes, pid) {
  const byPid = new Map(processes.map((p) => [p.ProcessId, p]));
  const out = new Set();
  for (let cur = pid; cur && !out.has(cur); cur = byPid.get(cur)?.ParentProcessId) out.add(cur);
  return out;
}

function run(file, args) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true, maxBuffer: 32 * 1024 * 1024 }, (err, stdout) => (err ? reject(err) : resolve(stdout)));
  });
}

async function listAllProcesses() {
  if (process.platform === 'win32') {
    const ps = '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-CimInstance Win32_Process | '
      + 'Select-Object ProcessId,ParentProcessId,Name,ExecutablePath,CommandLine | ConvertTo-Json -Compress';
    return JSON.parse(await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps]) || '[]');
  }
  const out = await run('ps', ['-eo', 'pid=,ppid=,comm=,args=']);
  return out.split('\n').filter(Boolean).map((line) => {
    const [pid, ppid, comm, ...args] = line.trim().split(/\s+/);
    return { ProcessId: Number(pid), ParentProcessId: Number(ppid), Name: comm.split('/').pop(), ExecutablePath: comm, CommandLine: args.join(' ') };
  });
}

/** Running Claude Code sessions, excluding this process and its ancestors. */
export async function listClaudeCodeProcesses() {
  const all = await listAllProcesses();
  const mine = ancestorPids(all, process.pid);
  return all
    .filter((p) => isClaudeCodeCliProcess(p) && !mine.has(p.ProcessId))
    .map((p) => ({ pid: p.ProcessId, commandLine: String(p.CommandLine || p.ExecutablePath || p.Name) }));
}

/** Force-stops the given sessions (whole process tree) and waits until they are gone. */
export async function stopClaudeCodeProcesses(procs, { timeoutMs = 8000 } = {}) {
  for (const { pid } of procs) {
    try {
      if (process.platform === 'win32') await run('taskkill', ['/PID', String(pid), '/T', '/F']);
      else process.kill(pid, 'SIGTERM');
    } catch { /* already exited */ }
  }
  const deadline = Date.now() + timeoutMs;
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
  while (procs.some((p) => alive(p.pid))) {
    if (Date.now() > deadline) throw new Error('Không đóng được hết session Claude đang chạy. Thoát chúng bằng tay rồi thử lại.');
    await new Promise((r) => setTimeout(r, 200));
  }
}
