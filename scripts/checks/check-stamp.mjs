// "These checks were green on exactly this code" (plan 19): a hash of the code the checks look at, written when they pass.
// The Stop hook compares it, so it sees every way a file can change (an editor tool, a shell command, a generator) and does
// not run again what already passed.
//   node scripts/checks/check-stamp.mjs write fast|ui
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
/** What each check depends on. */
const LOOKS_AT = {
  fast: ['src', 'web', 'test', 'scripts', 'dashboard', 'public', 'landing', 'docs', 'plans', '.claude', 'database', 'server.js', 'package.json', 'AGENTS.md', 'CLAUDE.md', 'README.md', '.dependency-cruiser.cjs', 'eslint.config.js', 'tsconfig.json'],
  ui: ['src', 'web', 'dashboard', 'public', 'landing', 'test/ui', 'test/support'],
};
const SKIP = new Set(['dist', 'node_modules', 'snapshots', 'agent-evals']);
const stampFile = (kind) => path.join(ROOT, 'test-output', `.green-${kind}`);

function filesOf(entry, out = []) {
  const stat = fs.statSync(entry, { throwIfNoEntry: false });
  if (!stat) return out;
  if (!stat.isDirectory()) return (out.push(entry), out);
  for (const name of fs.readdirSync(entry).sort()) if (!SKIP.has(name)) filesOf(path.join(entry, name), out);
  return out;
}

/** The hash of the code `kind` looks at, as it is now. */
export function codeHash(kind, root = ROOT) {
  const hash = crypto.createHash('sha1');
  for (const entry of LOOKS_AT[kind])
    for (const file of filesOf(path.join(root, entry))) hash.update(path.relative(root, file)).update(fs.readFileSync(file));
  return hash.digest('hex');
}

export function writeStamp(kind) {
  fs.mkdirSync(path.dirname(stampFile(kind)), { recursive: true });
  fs.writeFileSync(stampFile(kind), codeHash(kind));
}

export function isGreen(kind) {
  try {
    return fs.readFileSync(stampFile(kind), 'utf8') === codeHash(kind);
  } catch {
    return false;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const [command, kind] = process.argv.slice(2);
  if (command !== 'write' || !(kind in LOOKS_AT)) {
    console.error('Usage: check-stamp.mjs write fast|ui');
    process.exit(2);
  }
  writeStamp(kind);
}
