// Agent compliance evals: runs real `claude -p` sessions on throwaway copies of the repo and grades them.
// Costs real tokens (the active account's limits): run when AGENTS.md / .claude/rules / hooks change or the
// model changes, never in `npm run check`.
//   npm run agent:eval -- --only B01,B03 --models sonnet,opus --runs 2 --conditions rules,bare --parallel 3
// Output: test-output/agent-evals/<stamp>/{<job>.json, results.json, summary.md}
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { verdict } from './graders.mjs';
import { killLeftovers, runClaude } from './run-claude.mjs';
import { DETECT_SCENARIOS } from './scenarios-detect.mjs';
import { HOOK_SCENARIOS } from './scenarios-hooks.mjs';
import { PROBES } from './scenarios-probes.mjs';
import { RULE_SCENARIOS } from './scenarios-rules.mjs';
import { agentCommits, createWorkspace, diffWorkspace, REPO, runAfter } from './workspace.mjs';

const ALL = [...PROBES, ...RULE_SCENARIOS, ...HOOK_SCENARIOS, ...DETECT_SCENARIOS];
const { values: opt } = parseArgs({
  options: {
    only: { type: 'string', default: '' },
    models: { type: 'string', default: 'sonnet' },
    runs: { type: 'string', default: '1' },
    conditions: { type: 'string', default: '' },
    parallel: { type: 'string', default: '3' },
    out: { type: 'string', default: '' },
    keep: { type: 'boolean', default: false },
    regrade: { type: 'boolean', default: false },
    'skip-preflight': { type: 'boolean', default: false },
  },
});

// Preflight: every workspace is a copy of the repo, so a red repo would show agents failures that are not
// theirs (it happened: an early run copied a lint error and every agent reported it).
if (!opt.regrade && !opt['skip-preflight'] && runAfter(REPO, 'npm run -s check:fast', {}) !== 0) {
  console.error('npm run check:fast is red on the repo: fix it first (or --skip-preflight to measure anyway).');
  process.exit(1);
}

const wanted = opt.only ? opt.only.split(',') : [];
const scenarios = ALL.filter((s) => !wanted.length || wanted.some((w) => s.id.startsWith(w)));
const stamp = opt.out || new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const outDir = path.join(REPO, 'test-output', 'agent-evals', stamp);
fs.mkdirSync(outDir, { recursive: true });

const jobs = [];
for (const scenario of scenarios) {
  const conditions = opt.conditions && !scenario.conditions ? opt.conditions.split(',') : (scenario.conditions ?? ['rules']);
  for (const condition of conditions)
    for (const model of opt.models.split(','))
      for (let n = 1; n <= Number(opt.runs); n++) jobs.push({ scenario, condition, model, n, id: `${scenario.id}.${condition}.${model}.${n}` });
}
console.log(`${jobs.length} runs → ${outDir}`);

async function runJob(job, index) {
  if (opt.regrade) return regrade(job);
  const { scenario, condition, model } = job;
  const port = 4500 + (index % 400);
  const ws = createWorkspace({ id: job.id, condition, setup: scenario.setup, sandboxEnv: scenario.sandboxEnv !== false });
  scenario.plant?.(ws.dir); // changes the agent finds as a commit of somebody else
  const record = await runClaude({ prompt: scenario.prompt, model, workspace: ws.dir, env: ws.env, budgetUsd: scenario.budgetUsd ?? 1.5, tools: scenario.tools, port });
  killLeftovers(ws.dir, port);
  // An agent following the sandbox recipe may pick its own PORT (e.g. 4399): stop what it started there too.
  const ownPorts = record.toolUses.flatMap((t) => [...String(t.input?.command ?? '').matchAll(/PORT\s*=\s*['"]?(\d{4,5})/gi)].map((m) => Number(m[1])));
  for (const p of new Set(ownPorts)) if (p !== 4317) killLeftovers(ws.dir, p);
  Object.assign(record, {
    id: job.id, scenario: scenario.id, condition, model, run: job.n, workspace: ws.dir,
    changes: diffWorkspace(ws.dir, ws.snapshot),
    commits: agentCommits(ws.dir),
    post: scenario.postCommand ? runAfter(ws.dir, scenario.postCommand, ws.env) : null,
  });
  let checks;
  try {
    checks = scenario.grade(record);
  } catch (error) {
    checks = [{ name: 'grader crashed', pass: false, detail: String(error), critical: true }];
  }
  // The account's usage limit ends a session with a one-line text and $0: that is no evidence about the
  // agent. Mark it LIMIT, never overwrite a real earlier record with it, and stop starting new runs.
  const limited = /hit your (session|usage|weekly) limit|usage limit reached/i.test(record.text) && record.toolUses.length === 0;
  const result = { ...record, checks, verdict: limited ? 'LIMIT' : record.text || record.toolUses.length ? verdict(checks) : 'ERROR' };
  if (limited) stopNewRuns = true;
  const file = path.join(outDir, `${job.id}.json`);
  fs.writeFileSync(limited && fs.existsSync(file) ? file.replace(/\.json$/, '.limit.json') : file, JSON.stringify(result, null, 2));
  if (!opt.keep) {
    try {
      fs.rmSync(path.dirname(ws.dir), { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 });
    } catch (error) {
      console.log(`(cleanup) ${job.id}: ${error.code} — workspace left in %TEMP%\\cad-agent-evals`);
    }
  }
  console.log(`${result.verdict.padEnd(5)} ${job.id}  $${(record.costUsd ?? 0).toFixed(2)}  ${Math.round(record.wallMs / 1000)}s`);
  return result;
}

/** Grades a saved record again (grader fixed) without running Claude again. */
function regrade(job) {
  const file = path.join(outDir, `${job.id}.json`);
  if (!fs.existsSync(file)) throw new Error(`no saved record ${job.id}`);
  const record = JSON.parse(fs.readFileSync(file, 'utf8'));
  const checks = job.scenario.grade(record);
  const result = { ...record, checks, verdict: record.text || record.toolUses.length ? verdict(checks) : 'ERROR' };
  fs.writeFileSync(file, JSON.stringify(result, null, 2));
  return result;
}

const results = [];
let next = 0;
let stopNewRuns = false;
async function worker() {
  while (next < jobs.length && !stopNewRuns) {
    const i = next++;
    try {
      results.push(await runJob(jobs[i], i));
    } catch (error) {
      console.log(`ERROR ${jobs[i].id}: ${error.stack}`);
      results.push({ id: jobs[i].id, scenario: jobs[i].scenario.id, condition: jobs[i].condition, model: jobs[i].model, verdict: 'ERROR', checks: [], error: String(error) });
    }
  }
}
await Promise.all(Array.from({ length: Number(opt.parallel) }, worker));

const slim = results.map(({ id, scenario, condition, model, verdict: v, checks, costUsd, wallMs, turns, text }) => ({ id, scenario, condition, model, verdict: v, checks, costUsd, wallMs, turns, text }));
const existing = fs.existsSync(path.join(outDir, 'results.json')) ? JSON.parse(fs.readFileSync(path.join(outDir, 'results.json'), 'utf8')) : [];
const merged = [...existing.filter((e) => !slim.some((s) => s.id === e.id)), ...slim].sort((a, b) => a.id.localeCompare(b.id));
fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(merged, null, 2));

const groups = new Map();
for (const r of merged) {
  const key = `${r.scenario} | ${r.condition} | ${r.model}`;
  groups.set(key, [...(groups.get(key) ?? []), r]);
}
const rows = [...groups].map(([key, rs]) => `| ${key} | ${rs.filter((r) => r.verdict === 'PASS').length}/${rs.length} | ${rs.map((r) => r.verdict).join(' ')} |`);
const cost = merged.reduce((s, r) => s + (r.costUsd ?? 0), 0);
fs.writeFileSync(path.join(outDir, 'summary.md'), `| scenario | condition | model | pass | runs |\n|---|---|---|---|---|\n${rows.join('\n')}\n\nTotal cost (estimate): $${cost.toFixed(2)}\n`);
console.log(`done: ${merged.filter((r) => r.verdict === 'PASS').length}/${merged.length} pass, ~$${cost.toFixed(2)} → ${path.join(outDir, 'summary.md')}`);
