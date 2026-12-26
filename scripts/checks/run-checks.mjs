// `npm run check:fast`: every check that needs no browser, at the same time instead of one after the other. All of them run to
// the end, so one look shows everything that is red. All green = a stamp for the Stop hook (check-stamp.mjs).
import { spawn } from 'node:child_process';
import path from 'node:path';
import { writeStamp } from './check-stamp.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const CHECKS = ['typecheck', 'lint', 'format:check', 'depcruise', 'test'];
const TAIL_LINES = 60;

function run(name) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(`npm run -s ${name}`, { cwd: ROOT, shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.setEncoding('utf8').on('data', (c) => (out += c));
    child.stderr.setEncoding('utf8').on('data', (c) => (out += c));
    child.on('close', (code) => {
      console.log(`${code === 0 ? '✔' : '✖'} ${name} (${Math.round((Date.now() - started) / 1000)} s)`);
      resolve({ name, ok: code === 0, out });
    });
  });
}

/** What matters of a red check: node:test prints its failures last, the others are short. */
function reason({ name, out }) {
  const failures = name === 'test' ? out.slice(Math.max(0, out.indexOf('failing tests:'))) : out;
  return failures.trim().split('\n').slice(0, TAIL_LINES).join('\n');
}

const results = await Promise.all(CHECKS.map(run));
const red = results.filter((r) => !r.ok);
const passed = /^ℹ pass (\d+)/m.exec(results.find((r) => r.name === 'test')?.out ?? '')?.[1];
for (const r of red) console.log(`\n── ${r.name} ──\n${reason(r)}`);
console.log(red.length ? `\nRed: ${red.map((r) => r.name).join(', ')}` : `\nAll green (${passed} tests)`);
if (!red.length) writeStamp('fast');
process.exitCode = red.length ? 1 : 0;
