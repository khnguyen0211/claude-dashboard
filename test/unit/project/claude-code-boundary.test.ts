// Rule 11 / docs/claude-code-integration.md, checked by machine: Claude Code's own vocabulary (file names, JSON keys,
// transcript line types and values, CLI flags, env variables) appears in CODE only inside the anti-corruption layer
// (src/infrastructure/claude-code/). Everywhere else speaks the dashboard's own words, so a Claude Code change is fixed
// in one place. Comments and Vietnamese messages (src/i18n/) may name them; string literals and identifiers may not.
// A new piece of Claude Code vocabulary the app starts to depend on goes into CLAUDE_CODE_VOCABULARY too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..');
const ACL = 'src/infrastructure/claude-code/';
/** Folders allowed to name Claude Code things in code: the ACL, and user-facing wording. */
const ALLOWED = [ACL, 'src/i18n/'];

/** Words that only mean something to Claude Code (checked with 2.1.304). */
export const CLAUDE_CODE_VOCABULARY = [
  // config files and keys
  '.credentials.json',
  'claudeAiOauth',
  'oauthAccount',
  'hasTrustDialogAccepted',
  'hasCompletedOnboarding',
  'autoMemoryDirectory',
  'CLAUDE_CONFIG_DIR',
  // what it reads in a project folder (texts for the owner may name them)
  `'claude.md'`,
  `'claude.local.md'`,
  `'.claude'`,
  `'.mcp.json'`,
  `'agents.md'`,
  `'settings.json'`,
  'settings(\\.local)',
  // transcripts
  'sdk-cli',
  'claude-vscode',
  'claude-desktop',
  'compact_boundary',
  'ai-title',
  'custom-title',
  'isSidechain',
  'isCompactSummary',
  'toolUseResult',
  'logicalParentUuid',
  // command line
  '--resume',
  '--continue',
  '--fork-session',
  '--session-id',
  '--dangerously-skip-permissions',
  'agents --json',
  // Agent SDK (turn branches, plans/09; checked with 0.3.321)
  '@anthropic-ai/claude-agent-sdk',
  'forkSession',
  'upToMessageId',
  'getSessionMessages',
];

/** Reviewed exceptions: [file, word, why]. Each one is a deliberate choice, never a way to get green. */
const EXCEPTIONS: ReadonlyArray<readonly [string, string, string]> = [
  ['web/accounts/components/switch-account-dialog.ts', '--continue', 'tells the owner the documented command that reopens a conversation'],
];

function walk(dir: string): string[] {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

/**
 * The code of a file without its comments: block comments, line comments (not the `//` of a URL), and SQL comments
 * (` -- text`, the column notes of migrations; a flag like `--resume` has no space after the dashes).
 */
function withoutComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => line.replace(/(^|[^:])\/\/.*$/, '$1').replace(/\s--\s.*$/, ''))
    .join('\n');
}

test('Claude Code vocabulary appears in code only in the anti-corruption layer (rule 11)', () => {
  const files = [...walk(path.join(ROOT, 'src')), ...walk(path.join(ROOT, 'web'))]
    .map((f) => path.relative(ROOT, f).replace(/\\/g, '/'))
    .filter((f) => /\.ts$/.test(f) && !ALLOWED.some((dir) => f.startsWith(dir)));
  assert.ok(files.length > 50, 'found the modules');
  const leaks = files.flatMap((f) => {
    const code = withoutComments(fs.readFileSync(path.join(ROOT, f), 'utf8'));
    return CLAUDE_CODE_VOCABULARY.filter((word) => code.includes(word) && !EXCEPTIONS.some(([x, w]) => x === f && w === word)).map(
      (word) => `${f}: ${word}`,
    );
  });
  assert.deepEqual(leaks, []);
});

test('an exception that is no longer needed is taken out', () => {
  const idle = EXCEPTIONS.filter(
    ([file, word]) => !fs.existsSync(path.join(ROOT, file)) || !fs.readFileSync(path.join(ROOT, file), 'utf8').includes(word),
  );
  assert.deepEqual(idle, []);
});

test('the guard is red on a leak, and comments / SQL notes do not count', () => {
  const source = [
    `/* claudeAiOauth in a block comment */`,
    `const hidden = (s: { origin: string }) => s.origin === 'sdk-cli'; // claude-vscode in a comment`,
    '  started_from TEXT, -- cli / sdk-cli: a column note',
  ].join('\n');
  const code = withoutComments(source);
  assert.deepEqual(
    CLAUDE_CODE_VOCABULARY.filter((w) => code.includes(w)),
    ['sdk-cli'],
  );
});
