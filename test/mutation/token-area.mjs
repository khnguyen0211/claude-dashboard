// Are the tests of the token area able to fail? Every check and every action of the files below is broken, one at a time, in the
// memory of the test process; the tests named next to it must turn red. What survives is a line nobody would miss: a test to
// write, or code to take out.
//   node test/mutation/token-area.mjs [part of a file name]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PRELOAD = new URL('./mutate-in-memory.mjs', import.meta.url).href; // for the process of each test file too
const UNIT = 'test/unit/application';
const TARGETS = {
  'src/infrastructure/system/machine-lock.ts': ['test/unit/system/machine-lock.test.js'],
  'src/infrastructure/persistence/half-written-files.ts': ['test/unit/persistence/half-written-files.test.ts'],
  'src/application/accounts/switch/switch-account.ts': [`${UNIT}/switch-account.test.ts`],
  'src/application/accounts/switch/recover-pending-switch.ts': [`${UNIT}/recover-pending-switch.test.ts`],
  'src/application/accounts/remove-account.ts': [`${UNIT}/connect-and-remove-account.test.ts`, 'test/characterization/faults.test.js'],
  'src/application/accounts/running-accounts.ts': [`${UNIT}/running-accounts.test.ts`],
  'src/application/accounts/account-session-actions.ts': [`${UNIT}/running-accounts.test.ts`, 'test/characterization/accounts-actions.test.js', 'test/characterization/route-kinds.test.js', 'test/characterization/accounts-list-and-draft.test.js'],
  'src/application/projects/terminal-opening.ts': [`${UNIT}/launch-account.test.ts`],
  'src/application/projects/launch-account.ts': [`${UNIT}/launch-account.test.ts`, 'test/characterization/parallel-accounts.test.js', 'test/characterization/projects.test.js'],
  'src/infrastructure/claude-code/file-token-vault.ts': [`${UNIT}/token-move.test.ts`, 'test/unit/claude-code/fs-vault-storage.test.ts', 'test/characterization/accounts-actions.test.js'],
  'src/infrastructure/claude-code/fs-vault-storage.ts': ['test/unit/claude-code/fs-vault-storage.test.ts'],
};
const LIMIT_MS = 40_000; // a mutant that hangs is caught too

/** Broken versions of one line of code; none for comments, types, imports and plain declarations. */
function mutantsOf(line) {
  const code = line.trim();
  if (!code || /^(\/\/|\*|\/\*|import|export (interface|type)|readonly|interface|type|\}|\)|\]|constructor)/.test(code)) return [];
  const out = [];
  const swap = (from, to, what) => line.includes(from) && out.push([line.replace(from, to), what]);
  const condition = /^(\s*(?:\} else )?if \()(.*)(\)(?: \{| return.*| throw.*| continue.*|.*;)?)$/.exec(line);
  if (condition && !/\)\s*$/.test(condition[1])) {
    const [, open, , ] = condition;
    let depth = 0, end = open.length - 1;
    for (; end < line.length; end++) if (line[end] === '(') depth++; else if (line[end] === ')' && --depth === 0) break;
    if (depth === 0) {
      const inner = line.slice(open.length, end);
      out.push([`${open}false && (${inner})${line.slice(end)}`, 'never'], [`${open}true || (${inner})${line.slice(end)}`, 'always']);
    }
  }
  swap(' === ', ' !== ', '=== → !==');
  if (!line.includes(' === ')) swap(' !== ', ' === ', '!== → ===');
  swap(' && ', ' || ', '&& → ||');
  swap(' > ', ' <= ', '> → <=');
  swap(' < ', ' >= ', '< → >=');
  if (/^(await |void )?(this|[a-z][\w.#]*)[\w.#?]*\(.*\);$/.test(code)) out.push([line.replace(code, ';'), 'call left out']);
  if (/^throw .*;$/.test(code)) out.push([line.replace(code, ';'), 'throw left out']);
  return out;
}

function survives({ file, tests, at, to }) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ['--test', ...tests], {
      cwd: ROOT, stdio: 'ignore', env: { ...process.env, NODE_OPTIONS: `--import ${PRELOAD}`, MUTATE_FILE: file, MUTATE_LINE: String(at), MUTATE_TO: to },
    });
    const limit = setTimeout(() => child.kill('SIGKILL'), LIMIT_MS);
    child.on('close', (code) => (clearTimeout(limit), resolve(code === 0)));
  });
}

const wanted = process.argv[2] ?? '';
const queue = Object.entries(TARGETS)
  .filter(([file]) => file.includes(wanted))
  .flatMap(([file, tests]) => {
    const lines = fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n');
    return [{ file, tests, at: 1, to: lines[0], what: 'unchanged', line: '' }, ...lines.flatMap((line, i) => mutantsOf(line).map(([to, what]) => ({ file, tests, at: i + 1, to, what, line: line.trim() })))];
  });
const total = queue.length;
const survivors = [];
const broken = [];
const started = Date.now();
await Promise.all(Array.from({ length: Math.max(2, Math.floor(os.availableParallelism() / 3)) }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) {
    const alive = await survives(job);
    if (job.what === 'unchanged') { if (!alive) broken.push(job.file); } else if (alive) survivors.push(job);
  }
}));
if (broken.length) throw new Error(`the tests are red without any change: ${broken.join(', ')}`);
const mutants = total - Object.keys(TARGETS).filter((f) => f.includes(wanted)).length;
for (const s of survivors.sort((a, b) => a.file.localeCompare(b.file) || a.at - b.at)) console.log(`${s.file}:${s.at}  ${s.what}\n    ${s.line}`);
console.log(`\n${mutants - survivors.length} of ${mutants} caught (${Math.round(((mutants - survivors.length) / mutants) * 100)}%), ${survivors.length} survived, ${Math.round((Date.now() - started) / 1000)} s`);
