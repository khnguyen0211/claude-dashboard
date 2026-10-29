// Project rules that used to live only in prose (AGENTS.md, docs/code-standards.md), checked on every
// `npm test` so no agent can drift from them silently:
//   - modules stay under 200 lines
//   - the UI never renders API data as raw HTML (no `unsafeHTML`)
//   - the agent instructions stay short and every doc points to files that really exist
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'test-output', '.tmp-real-claude']);
const MAX_LINES = 200;

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const rel = (file: string) => path.relative(ROOT, file).replace(/\\/g, '/');
const lineCount = (file: string) => fs.readFileSync(file, 'utf8').split('\n').length;
const ALL = walk(ROOT).map(rel);

test(`code modules and stylesheets stay under ${MAX_LINES} lines (split by responsibility, docs/code-standards.md)`, () => {
  const modules = ALL.filter(
    // stylesheets: the pages' own and each UI's (dashboard/console/, public/console/: plan 08)
    (f) => /^(src|web|scripts)\/.*\.(ts|js|mjs)$/.test(f) || /^(dashboard|public)\/(console\/)?[^/]+\.css$/.test(f) || f === 'server.js',
  );
  assert.ok(modules.length > 50, 'found the modules');
  const tooLong = modules.filter((f) => lineCount(path.join(ROOT, f)) > MAX_LINES).map((f) => `${f} (${lineCount(path.join(ROOT, f))})`);
  assert.deepEqual(tooLong, []);
});

test('the UI never renders data as raw HTML: no unsafeHTML anywhere in web/', () => {
  const offenders = ALL.filter(
    (f) => f.startsWith('web/') && /unsafeHTML\s*\(|lit\/directives\/unsafe-html/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')),
  );
  assert.deepEqual(offenders, []);
});

const AGENT_DOCS = ['AGENTS.md', 'CLAUDE.md', 'README.md', ...ALL.filter((f) => /^(docs|\.claude\/rules)\/[^/]+\.md$/.test(f))];

test('agent instructions stay short (they load into every session) and CLAUDE.md imports AGENTS.md', () => {
  assert.ok(lineCount(path.join(ROOT, 'AGENTS.md')) < MAX_LINES, 'AGENTS.md under 200 lines');
  assert.match(fs.readFileSync(path.join(ROOT, 'CLAUDE.md'), 'utf8'), /^@AGENTS\.md$/m, 'CLAUDE.md imports AGENTS.md (one source)');
  for (const rule of AGENT_DOCS.filter((f) => f.startsWith('.claude/rules/'))) {
    assert.match(fs.readFileSync(path.join(ROOT, rule), 'utf8'), /^---\npaths:\n/, `${rule} is path-scoped`);
  }
});

/**
 * `path/like/this.ts` or `dir/` written in backticks. Placeholders, globs, URLs and home paths are not repo
 * paths; `.claude/…` other than `.claude/rules` means a folder of the OWNER'S projects (project memory).
 */
function repoPathsIn(text: string): string[] {
  const refs = [...text.matchAll(/`([^`\s]+)`/g)].map((m) => m[1] as string);
  return refs.filter(
    (r) =>
      /^(\.claude\/rules|src|web|test|docs|dashboard|public|scripts|plans|mockups)\/[\w./-]*$/.test(r) ||
      /^[\w-]+\.(md|mjs|cjs)$/.test(r) ||
      /^[\w-]+\.ts$/.test(r),
  );
}

test('every repo path the docs mention exists (docs follow the code: Definition of Done)', () => {
  const existing = new Set(ALL);
  const dirs = new Set(
    ALL.flatMap((f) =>
      f
        .split('/')
        .slice(0, -1)
        .map((_, i, parts) => `${parts.slice(0, i + 1).join('/')}/`),
    ),
  );
  const basenames = new Set(ALL.map((f) => f.split('/').pop()));
  const generated = /^(dashboard|public)\/dist\/|^test-output\//; // build / test output, not in the repo
  const missing: string[] = [];
  for (const doc of AGENT_DOCS) {
    for (const ref of repoPathsIn(fs.readFileSync(path.join(ROOT, doc), 'utf8'))) {
      if (generated.test(ref)) continue;
      const found = ref.includes('/') ? existing.has(ref) || dirs.has(ref.endsWith('/') ? ref : `${ref}/`) : basenames.has(ref);
      if (!found) missing.push(`${doc}: ${ref}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('rule 9: no Vietnamese text thrown as a plain Error in src/ (people get DomainError + src/i18n)', () => {
  const vietnamese = /[ăâđêôơưàáạảãằắặẳẵầấậẩẫèéẹẻẽềếệểễìíịỉĩòóọỏõồốộổỗờớợởỡùúụủũừứựửữỳýỵỷỹ]/i;
  const offenders = ALL.filter((f) => f.startsWith('src/') && f.endsWith('.ts')).flatMap((f) =>
    [...fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/throw new Error\(([^;]*)/g)]
      .filter((m) => vietnamese.test(m[1] as string))
      .map((m) => `${f}: ${m[0]}`),
  );
  assert.deepEqual(offenders, []);
});

test('stack: runtime dependencies are the approved few (AGENTS.md: ask before adding one)', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { dependencies: Record<string, string> };
  // Adding a name here is the owner's decision: say which and why in the report.
  assert.deepEqual(Object.keys(pkg.dependencies).sort(), ['@simplewebauthn/browser', '@simplewebauthn/server', 'lit']);
});
