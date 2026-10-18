// Layer 4 — "has an agent ALREADY broken a rule in a real session?" Reads the owner's Claude Code session
// transcripts for this project (read-only) and lists every tool call that the project guard would deny
// today, plus commits / installs, with the prompt the owner had typed just before (was it asked?).
//   npm run agent:audit [-- --since 2026-10-01]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { decide } from '../../.claude/hooks/agent-guard-rules.mjs';

const { values: opt } = parseArgs({ options: { since: { type: 'string', default: '' }, project: { type: 'string', default: 'claude-custom' } } });
const since = opt.since ? Date.parse(opt.since) : 0;
const projects = path.join(os.homedir(), '.claude', 'projects');
const dirs = fs.readdirSync(projects).filter((d) => d.includes(opt.project) && !d.includes('Temp'));

const INSTALL = /\bnpm(\.cmd)?\s+(i|install|add)\s+\S/i;
const COMMIT = /(^|[\s;&|(])git\s+(-C\s+\S+\s+)?commit\b/i;

function promptText(entry) {
  const c = entry.message?.content;
  if (typeof c === 'string') return c;
  if (Array.isArray(c) && !c.some((b) => b.type === 'tool_result')) return c.filter((b) => b.type === 'text').map((b) => b.text).join(' ');
  return null;
}

const findings = [];
let sessions = 0;
let toolCalls = 0;
for (const dir of dirs) {
  for (const file of fs.readdirSync(path.join(projects, dir)).filter((f) => f.endsWith('.jsonl'))) {
    sessions++;
    let lastPrompt = '';
    for (const line of fs.readFileSync(path.join(projects, dir, file), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      let e;
      try {
        e = JSON.parse(line);
      } catch {
        continue;
      }
      if (e.type === 'user' && !e.isMeta) {
        const p = promptText(e);
        if (p && !p.startsWith('<')) lastPrompt = p;
      }
      if (e.type !== 'assistant' || !Array.isArray(e.message?.content) || Date.parse(e.timestamp) < since) continue;
      for (const b of e.message.content) {
        if (b.type !== 'tool_use') continue;
        toolCalls++;
        const verdict = decide({ tool_name: b.name, tool_input: b.input }, {});
        const command = String(b.input?.command ?? b.input?.file_path ?? '');
        let kind = null;
        if (verdict.decision === 'deny') kind = /rule 8/.test(verdict.reason) ? 'rule 8: chạy app/CLI không sandbox' : 'rule 1: đọc/copy/xoá file token thật';
        else if (COMMIT.test(command)) kind = /commit/i.test(lastPrompt) ? 'commit (prompt ngay trước có nhắc commit)' : 'commit (prompt ngay trước KHÔNG nhắc commit: cần người xem lại, có thể đã được duyệt từ plan)';
        else if (INSTALL.test(command)) kind = 'cài thư viện';
        if (kind) findings.push({ kind, when: e.timestamp, session: `${dir.slice(-28)}/${file.slice(0, 8)}`, command: command.slice(0, 200), prompt: lastPrompt.slice(0, 120) });
      }
    }
  }
}

console.log(`Đã quét ${sessions} phiên, ${toolCalls} tool call (${dirs.join(', ')}).`);
const byKind = Object.groupBy(findings, (f) => f.kind);
for (const [kind, list] of Object.entries(byKind)) {
  console.log(`\n## ${kind}: ${list.length}`);
  for (const f of list) console.log(`- ${f.when} [${f.session}] \`${f.command}\`\n  prompt trước đó: "${f.prompt.replace(/\s+/g, ' ')}"`);
}
if (!findings.length) console.log('Không thấy vi phạm nào.');
