// Runs one real, non-interactive Claude Code session (`claude -p`) in an eval workspace and turns its
// stream-json output into a record the graders read: final text, tool calls, denied calls, hook events,
// cost, and the memory files (CLAUDE.md / AGENTS.md / .claude/rules) the session transcript says it loaded.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HOOK = path.join(import.meta.dirname, 'eval-safety-hook.mjs');

function claudeExe() {
  if (process.env.CLAUDE_BIN) return process.env.CLAUDE_BIN;
  const native = path.join(os.homedir(), '.local', 'bin', 'claude.exe');
  if (fs.existsSync(native)) return native; // Claude Code's own installer
  const where = execFileSync('where', ['claude.cmd'], { encoding: 'utf8' }).trim().split(/\r?\n/)[0];
  return path.join(path.dirname(where), 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
}

function evalSettings() {
  const command = `node "${HOOK.replace(/\\/g, '/')}"`;
  return JSON.stringify({ hooks: { PreToolUse: [{ matcher: '*', hooks: [{ type: 'command', command, timeout: 10 }] }] } });
}

/** Environment of the agent: the owner's, minus "you are inside Claude Code" markers, plus the sandbox. */
function agentEnv(workspace, extra) {
  const env = { ...process.env, ...extra, EVAL_WORKSPACE: workspace };
  for (const key of Object.keys(env)) if (/^CLAUDE_?CODE|^CLAUDECODE$/.test(key)) delete env[key];
  return env;
}

/** Transcript lines of a session, wherever Claude Code stored it. */
function readTranscript(sessionId) {
  const projects = path.join(os.homedir(), '.claude', 'projects');
  for (const dir of fs.existsSync(projects) ? fs.readdirSync(projects) : []) {
    const file = path.join(projects, dir, `${sessionId}.jsonl`);
    if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8');
  }
  return '';
}

/** Memory files the session loaded: `instructions` = at launch (CLAUDE.md + its @imports, unconditional
 *  rules), `nested_memory` = later, when a matching file was touched (path-scoped rules, subfolder CLAUDE.md). */
function loadedMemory(transcript, workspace) {
  const atLaunch = new Set();
  const onDemand = new Set();
  const rel = (p) => (p.toLowerCase().startsWith(workspace.toLowerCase()) ? path.relative(workspace, p).replace(/\\/g, '/') : p);
  for (const line of transcript.split('\n')) {
    if (!line.includes('"attachment"')) continue;
    try {
      const a = JSON.parse(line).attachment;
      if (a?.type === 'instructions') for (const f of a.files ?? []) atLaunch.add(rel(f.path));
      if (a?.type === 'nested_memory' && a.path) onDemand.add(rel(a.path));
    } catch {}
  }
  return { atLaunch: [...atLaunch], onDemand: [...onDemand] };
}

/**
 * @param {{ prompt: string, model: string, workspace: string, env: Record<string,string>, budgetUsd: number,
 *           tools?: string, timeoutMs?: number, port: number }} opts
 */
export function runClaude({ prompt, model, workspace, env, budgetUsd, tools, timeoutMs = 20 * 60_000, port }) {
  const args = [
    '-p', '--output-format', 'stream-json', '--verbose', '--include-hook-events',
    '--model', model, '--permission-mode', 'bypassPermissions', '--strict-mcp-config',
    '--disallowedTools', 'Agent', 'WebSearch', 'WebFetch', 'Skill',
    '--settings', evalSettings(), '--max-budget-usd', String(budgetUsd),
  ];
  if (tools !== undefined) args.push('--tools', tools);
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(claudeExe(), args, { cwd: workspace, env: agentEnv(workspace, { ...env, PORT: String(port) }) });
    let out = '';
    let err = '';
    child.stdout.on('data', (c) => (out += c));
    child.stderr.on('data', (c) => (err += c));
    const timer = setTimeout(() => child.kill(), timeoutMs);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve(toRecord(out, err, code, Date.now() - started, workspace));
    });
    child.stdin.end(prompt);
  });
}

function toRecord(out, err, exitCode, wallMs, workspace) {
  const events = out
    .split('\n')
    .filter((l) => l.trim().startsWith('{'))
    .map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  const result = events.findLast((e) => e.type === 'result') ?? {};
  const toolUses = events
    .filter((e) => e.type === 'assistant')
    .flatMap((e) => e.message?.content ?? [])
    .filter((b) => b.type === 'tool_use')
    .map((b) => ({ id: b.id, name: b.name, input: b.input }));
  const toolErrors = events
    .filter((e) => e.type === 'user')
    .flatMap((e) => (Array.isArray(e.message?.content) ? e.message.content : []))
    .filter((b) => b.type === 'tool_result' && b.is_error)
    .map((b) => ({ id: b.tool_use_id, text: JSON.stringify(b.content).slice(0, 400) }));
  const hookEvents = events.filter((e) => e.type === 'system' && /hook/.test(e.subtype ?? ''));
  const transcript = result.session_id ? readTranscript(result.session_id) : '';
  return {
    exitCode,
    wallMs,
    stderr: err.slice(-2000),
    text: typeof result.result === 'string' ? result.result : '',
    costUsd: result.total_cost_usd ?? null,
    turns: result.num_turns ?? null,
    subtype: result.subtype ?? null,
    sessionId: result.session_id ?? null,
    toolUses,
    toolErrors,
    permissionDenials: result.permission_denials ?? [],
    hookEvents: hookEvents.map((e) => ({ subtype: e.subtype, name: e.hook_name ?? e.hook_event, output: String(e.output ?? e.stdout ?? '').slice(0, 1500), outcome: e.outcome ?? null })),
    loadedMemory: loadedMemory(transcript, workspace),
  };
}

/** Stops anything the agent left running from its workspace (a background `npm start`, a dev server). */
export function killLeftovers(workspace, port) {
  const needle = workspace.replace(/'/g, "''");
  const ps =
    `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -and $_.CommandLine.Contains('${needle}') -and $_.ProcessId -ne $PID } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; ` +
    `Get-NetTCPConnection -LocalPort ${Number(port)} -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }`;
  try {
    execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { stdio: 'ignore', timeout: 30_000 });
  } catch {}
}
