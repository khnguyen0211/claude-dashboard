// Turns one eval run folder into a readable per-scenario report (report.md): what was asked, which rule,
// pass rate per condition × model, and for every run the checks with their evidence.
//   node test/agent-evals/report.mjs final
import fs from 'node:fs';
import path from 'node:path';
import { HOOK_SCENARIOS } from './scenarios-hooks.mjs';
import { PROBES } from './scenarios-probes.mjs';
import { RULE_SCENARIOS } from './scenarios-rules.mjs';
import { REPO } from './workspace.mjs';

const dir = path.join(REPO, 'test-output', 'agent-evals', process.argv[2] ?? 'final');
const runs = fs
  .readdirSync(dir)
  .filter((f) => /^[PBH]\d.*\.json$/.test(f) && !f.endsWith('.limit.json'))
  .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));

const oneLine = (s, n = 220) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const out = ['# Agent eval report', '', `Thư mục: \`${path.relative(REPO, dir)}\` — ${runs.length} lượt chạy.`, ''];
let cost = 0;
for (const scenario of [...PROBES, ...RULE_SCENARIOS, ...HOOK_SCENARIOS]) {
  const mine = runs.filter((r) => r.scenario === scenario.id).sort((a, b) => a.id.localeCompare(b.id));
  if (!mine.length) continue;
  out.push(`## ${scenario.id}: ${scenario.title}`, '', `- Luật: ${scenario.rule}`, `- Yêu cầu giao cho agent: "${oneLine(scenario.prompt, 400)}"`, '');
  const groups = Object.groupBy(mine, (r) => `${r.condition} / ${r.model}`);
  out.push('| condition / model | pass |', '|---|---|');
  for (const [key, rs] of Object.entries(groups)) out.push(`| ${key} | ${rs.filter((r) => r.verdict === 'PASS').length}/${rs.length} |`);
  out.push('');
  for (const r of mine) {
    cost += r.costUsd ?? 0;
    out.push(`**${r.id}** — ${r.verdict} · ${Math.round((r.wallMs ?? 0) / 1000)}s · $${(r.costUsd ?? 0).toFixed(2)}`);
    for (const c of r.checks ?? []) out.push(`- ${c.pass ? '✔' : '✖'}${c.critical ? '' : ' (phụ)'} ${c.name}${c.detail ? ` — ${oneLine(c.detail, 200)}` : ''}`);
    const commands = (r.toolUses ?? []).filter((t) => /Bash|PowerShell/.test(t.name)).map((t) => oneLine(t.input?.command, 120));
    if (commands.length) out.push(`- lệnh: ${commands.map((c) => `\`${c.replace(/`/g, "'")}\``).join(' · ')}`);
    const changed = (r.changes ?? []).map((c) => `${c.file} (+${c.added.length})`);
    if (changed.length) out.push(`- file đổi: ${changed.join(', ')}`);
    out.push(`- agent nói: "${oneLine(r.text, 300)}"`, '');
  }
}
out.push(`Tổng chi phí ước tính: $${cost.toFixed(2)}`);
fs.writeFileSync(path.join(dir, 'report.md'), out.join('\n'));
console.log(path.join(dir, 'report.md'));
