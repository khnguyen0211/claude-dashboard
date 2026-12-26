// What a review found by reading, now found by machine (plan 19, A4; plans/reports/architecture-review-2026-12-26.md): code nobody
// uses, comments that name files that are gone, the same helper written twice, output pieces glued together without a decoder,
// files put in place without being flushed. Every rule is proven on an example of what it must catch, next to it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { exists, inAbsentNotes, ROOT, type SourceFile, sourceFiles } from '../../support/source-files.ts';

const APP = sourceFiles(['src', 'web'], ['.ts']);
const RUNS = [
  ...APP,
  ...sourceFiles(['scripts'], ['.mjs', '.js']),
  ...sourceFiles(['dashboard', 'public'], ['.html']),
  { path: 'server.js', text: fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8') },
];

const words = (text: string) => text.match(/[\p{L}_$][\p{L}\p{N}_$]*/gu) ?? [];
const withoutComments = (text: string) =>
  text
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

/** Exported names, and methods of classes, that appear nowhere but where they are written (tests do not count as a use). */
function unused(files: readonly SourceFile[], users: readonly SourceFile[]): string[] {
  const count = new Map<string, number>();
  for (const f of users) for (const w of words(withoutComments(f.text))) count.set(w, (count.get(w) ?? 0) + 1);
  return files.flatMap((f) => {
    const code = withoutComments(f.text);
    const exported = [...code.matchAll(/^export (?:abstract )?(?:async )?(?:const|function|class|interface|type) ([\w$]+)/gm)].map(
      (m) => m[1] as string,
    );
    const methods = [...code.matchAll(/^ {2}(?:readonly |async |static )*([a-z][\w$]*)(?:\(| = (?:async )?\()/gm)].map(
      (m) => m[1] as string,
    );
    return [...exported, ...methods].filter((name) => (count.get(name) ?? 0) < 2).map((name) => `${f.path}: ${name}`);
  });
}

/** Called by the browser or Lit, or what the tests measure pictures and colours with (kept next to the maths it checks). */
const CALLED_FROM_OUTSIDE: ReadonlySet<string> = new Set([
  ...[
    'connectedCallback',
    'disconnectedCallback',
    'constructor',
    'attributeChangedCallback',
    'hostConnected',
    'hostDisconnected',
    'hostUpdated',
  ],
  ...['placeInFrame', 'heightInFrame', 'contrast', 'distance'],
]);

test('nothing is exported, or offered by a class, that nobody uses', () => {
  assert.deepEqual(
    unused(APP, RUNS).filter((x) => !CALLED_FROM_OUTSIDE.has(x.split(': ')[1] ?? '')),
    [],
  );
  const file = {
    path: 'a.ts',
    text: 'export const used = 1;\nexport const dead = 2; // dead in a comment\nclass X {\n  run(): void {}\n}\nused;',
  };
  assert.deepEqual(unused([file], [file]), ['a.ts: dead', 'a.ts: run']);
});

const NAMED_FILE =
  /(?<![\w/.-])(?:src|web|test|scripts|docs|plans|mockups|database|landing)\/[\w./-]*[\w-]\.(?:ts|js|mjs|cjs|json|md|css|html|sql)\b/g;
/** What comments (and Markdown) say, without the examples they give in quotes. */
const comments = ({ path: name, text }: SourceFile) =>
  (name.endsWith('.md') ? text : (text.match(/\/\*[\s\S]*?\*\/|(?:^|\s)\/\/.*$|<!--[\s\S]*?-->/gm) ?? []).join('\n')).replace(
    /"[^"\n]*"/g,
    '',
  );
const missing = (files: readonly SourceFile[]) =>
  files.flatMap((f) =>
    (comments(f).match(NAMED_FILE) ?? [])
      .filter((named) => !/\/dist\/|\*/.test(named) && !exists(named) && !inAbsentNotes(named))
      .map((named) => `${f.path}: ${named}`),
  );

test('a file named in the code or its comments exists', () => {
  const all = [
    ...APP,
    ...sourceFiles(['scripts', 'test', '.claude/hooks', '.claude/rules'], ['.ts', '.js', '.mjs', '.md']),
    ...sourceFiles(['dashboard', 'public', 'web'], ['.html', '.css']),
  ];
  const examples = ['test/unit/project/', 'test/agent-evals/']; // their texts invent files on purpose
  assert.deepEqual(missing(all.filter((f) => !examples.some((dir) => f.path.startsWith(dir)))), []);
  assert.deepEqual(missing([{ path: 'x', text: '// see src/gone/file.ts and src/domain/shared/text.ts' }]), ['x: src/gone/file.ts']);
});

/** One-line helpers and lists of constants with the same body in two files. */
function writtenTwice(files: readonly SourceFile[]): string[] {
  const seen = new Map<string, string[]>();
  for (const f of files) {
    const code = withoutComments(f.text);
    const helpers = [...code.matchAll(/^(?:export )?const [\w$]+(?:: [^=]+)? = (\([^)\n]*\)(?:: [^=\n]+)? => [^\n{]{12,});$/gm)].map((m) =>
      (m[1] as string).replace(/\): [^=]+ =>/, ') =>'),
    );
    const lists = [...code.matchAll(/^(?:export )?const [\w$]+(?:: [^=]+)? = ((?:new Set\()?\[[^\]]{24,}\])/gm)].map((m) => m[1] as string);
    for (const body of new Set([...helpers, ...lists].map((b) => b.replace(/\s+/g, ' '))))
      seen.set(body, [...(seen.get(body) ?? []), f.path]);
  }
  return [...seen].filter(([, where]) => where.length > 1).map(([body, where]) => `${where.join(' + ')}: ${body.slice(0, 80)}`);
}

/** The browser cannot run the server's code: written on both sides, kept equal by test/unit/web/shared-with-server.test.ts. */
const ON_BOTH_SIDES = [
  'src/interfaces/http/router.ts + web/project/tree-rows.ts', // splitting a path: too small to share
  'src/domain/project/project.ts + web/projects/project-colors.ts',
];

test('a helper or a list of constants is written once', () => {
  assert.deepEqual(
    writtenTwice(APP).filter((x) => !ON_BOTH_SIDES.some((known) => x.startsWith(known))),
    [],
  );
  const pad = 'const pad = (n: number): string => String(n).padStart(2, "0");';
  assert.equal(
    writtenTwice([
      { path: 'a', text: pad },
      { path: 'b', text: pad.replace('pad =', 'two =').replace(': string', '') },
    ]).length,
    1,
  );
});

/** Text put together from the pieces of a stream: a character may be cut between two of them. */
const glued = (f: SourceFile) =>
  f.text
    .split('\n')
    .filter((l) => /\.on\('data'/.test(l) && /\+=|\+ \w*chunk/.test(l) && !/setEncoding\('utf8'\)/.test(l))
    .map((l) => `${f.path}: ${l.trim()}`);

test("a program's output is put together with a decoder, transcripts are read by one reader", () => {
  assert.deepEqual(APP.flatMap(glued), []);
  assert.equal(glued({ path: 'x', text: "child.stdout.on('data', (chunk) => (out += chunk));" }).length, 1);
  assert.deepEqual(
    APP.filter((f) => /from 'node:readline/.test(f.text)).map((f) => f.path),
    [],
    'readline cuts lines at U+2028 too',
  );
});

/** Who puts files or folders in place by renaming, and why that needs no flush. State is written by json-file.ts, which flushes. */
const RENAMES: Readonly<Record<string, string>> = {
  'src/infrastructure/persistence/json-file.ts': 'the one that flushes first',
  'src/infrastructure/persistence/sqlite/json-to-sqlite-import.ts': 'gives an imported file another name',
  'src/infrastructure/persistence/sqlite/sqlite-database.ts': 'the copy before an upgrade, written by SQLite',
  'src/infrastructure/claude-code/fs-vault-storage.ts': 'sets a whole folder aside',
  'src/infrastructure/claude-code/account-workspace/shared-folder-links.ts': 'sets a whole folder aside',
};

test('a file that replaces another one is flushed to the disk first', () => {
  const renaming = APP.filter((f) => /\bfs\.(?:promises\.)?rename(?:Sync)?\(/.test(withoutComments(f.text))).map((f) => f.path);
  assert.deepEqual(renaming.sort(), Object.keys(RENAMES).sort());
  assert.match(APP.find((f) => f.path.endsWith('/json-file.ts'))?.text ?? '', /fs\.fsyncSync\(/, 'the one that flushes does');
});

test('what the tests nobody runs every day import exists (real Claude, performance, evals)', () => {
  const rare = sourceFiles(['test/real-claude', 'test/perf', 'test/agent-evals', 'test/e2e', 'scripts'], ['.js', '.mjs', '.ts']);
  const lost = rare.flatMap((f) =>
    [...f.text.matchAll(/(?:from|import\() ?'(\.\.?\/[^']+)'/g)]
      .map((m) => path.posix.join(path.posix.dirname(f.path), m[1] as string))
      .filter((target) => !exists(target))
      .map((target) => `${f.path}: ${target}`),
  );
  assert.deepEqual(lost, []);
});
