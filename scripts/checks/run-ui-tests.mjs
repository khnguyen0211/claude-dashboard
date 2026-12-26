// Runs the UI tests (test/ui/*.ui.js) in a few processes at once: the whole set used to take so long that it was skipped (plan 19).
// Each file has its own sandbox, server port and browser, so they do not meet. Longest first, by how long each took last time.
//   npm run test:ui                         every file
//   npm run test:ui -- home launch          files whose name contains one of these
//   npm run test:ui -- --changed            files the uncommitted changes can affect (not sure = every file)
// UI_TESTS_AT_ONCE=<n> changes how many run together. One red file = exit 1. All files green = a stamp for the Stop hook.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeStamp } from './check-stamp.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DIR = path.join(ROOT, 'test', 'ui');
const TIMES = path.join(ROOT, 'test-output', '.ui-test-times.json');
const UNKNOWN_MS = 60_000;

/** Which tests a change can affect: the first rule that matches; nothing matches = every test. */
const AFFECTS = [
  [/^(web\/landing|landing)\//, /^landing/],
  [/^web\/scenery\/music\//, /^scenery-music/],
  [/^web\/scenery\//, /^(scenery|home|landing)/],
  [/^web\/home\//, /^(home|english|scenery|open-folder|session-end|request-budget)/],
  [/^(docs|plans|\.claude|test\/unit|test\/characterization|test\/real-claude|test\/e2e|mockups|learning)\//, null],
];

/** @returns {string[]} the files of `tests` worth running for `changed` (repo paths). */
export function affectedTests(changed, tests) {
  const wanted = new Set();
  for (const file of changed) {
    const own = /^test\/ui\/([\w-]+\.ui\.js)$/.exec(file);
    if (own) {
      wanted.add(own[1]);
      continue;
    }
    const rule = AFFECTS.find(([where]) => where.test(file));
    if (!rule) return [...tests];
    if (rule[1]) for (const t of tests) if (rule[1].test(t)) wanted.add(t);
  }
  return tests.filter((t) => wanted.has(t));
}

/** Longest first: the last ones to start are short, so the processes end together. */
export const inOrder = (tests, times) => [...tests].sort((a, b) => (times[b] ?? UNKNOWN_MS) - (times[a] ?? UNKNOWN_MS));

const readTimes = () => {
  try {
    return JSON.parse(fs.readFileSync(TIMES, 'utf8'));
  } catch {
    return {};
  }
};
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);

function runFile(name) {
  return new Promise((resolve) => {
    const started = Date.now();
    const child = spawn(process.execPath, ['--test', path.join(DIR, name)], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.setEncoding('utf8').on('data', (c) => (out += c));
    child.stderr.setEncoding('utf8').on('data', (c) => (out += c));
    child.on('close', (code) => resolve({ name, ok: code === 0, out, ms: Date.now() - started }));
  });
}

async function main(args) {
  const all = fs.readdirSync(DIR).filter((n) => n.endsWith('.ui.js'));
  const names = args.filter((a) => !a.startsWith('--'));
  const changed = args.includes('--changed');
  const asked = changed ? affectedTests(git('status', '--porcelain', '-uall').map((l) => l.slice(3).split(' -> ').pop().replaceAll('"', '')), all) : all;
  const tests = names.length ? all.filter((t) => names.some((n) => t.includes(n))) : asked;
  if (!tests.length) return console.log('No UI test to run.'), 0;
  const times = readTimes();
  const queue = inOrder(tests, times);
  const atOnce = Math.max(1, Number(process.env.UI_TESTS_AT_ONCE) || Math.min(4, Math.floor(os.availableParallelism() / 4)));
  const started = Date.now();
  const failed = [];
  let count = 0;
  const worker = async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      const r = await runFile(name);
      times[name] = r.ms;
      count += Number(/^ℹ pass (\d+)/m.exec(r.out)?.[1] ?? 0);
      console.log(`${r.ok ? '✔' : '✖'} ${name} (${Math.round(r.ms / 1000)} s)`);
      if (!r.ok) {
        failed.push(name);
        console.log(r.out.slice(r.out.indexOf('✖')).trim());
      }
    }
  };
  await Promise.all(Array.from({ length: atOnce }, worker));
  fs.mkdirSync(path.dirname(TIMES), { recursive: true });
  fs.writeFileSync(TIMES, JSON.stringify(times, null, 1));
  console.log(`\nUI tests: ${tests.length - failed.length}/${tests.length} files green, ${count} tests passed, ${Math.round((Date.now() - started) / 1000)} s`);
  if (failed.length) return console.log(`Red: ${failed.join(', ')}`), 1;
  if (!names.length) writeStamp('ui');
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) process.exitCode = await main(process.argv.slice(2));
