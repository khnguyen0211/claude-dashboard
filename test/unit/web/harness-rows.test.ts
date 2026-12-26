// The Harness tab's rows: built only from what the tree API already returned (ClaudeSetup + folder listings).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ClaudeSetup, ProjectEntryView } from '../../../web/shared/api-types.ts';
import { harnessRows } from '../../../web/project-detail/harness/harness-rows.ts';
import type { DirLoad } from '../../../web/project-detail/tree-rows.ts';

const file = (name: string, size: number) => ({ name, kind: 'file', size }) as unknown as ProjectEntryView;
const dir = (name: string) =>
  ({ name, kind: 'dir', ai: name.toLowerCase() === '.claude' ? 'claude' : null }) as unknown as ProjectEntryView;
const ok = (...entries: ProjectEntryView[]): DirLoad => ({ status: 'ok', entries, truncated: 0 });

const SETUP: ClaudeSetup = {
  files: ['CLAUDE.md', 'AGENTS.md'],
  folder: { rules: 2, skills: 0, agents: 0, commands: 0, settings: 1 },
  settingsFiles: ['settings.json'],
};

test('guides first, then .claude parts with their counts (empty ones faded), then the settings files', () => {
  const dirs = new Map<string, DirLoad>([
    ['', ok(dir('.claude'), file('AGENTS.md', 7400), file('CLAUDE.md', 1100))],
    ['.claude', ok(dir('rules'), file('settings.json', 980))],
  ]);
  const rows = harnessRows(SETUP, dirs, new Set());
  assert.deepEqual(
    rows.map((r) => (r.kind === 'item' ? `${r.name}|${r.meta}|${r.path ?? '-'}` : `${r.kind}:${'label' in r ? r.label : ''}`)),
    [
      'group:Hướng dẫn',
      'CLAUDE.md|1,1 KB|CLAUDE.md',
      'AGENTS.md|7,2 KB|AGENTS.md',
      'group:Thư mục .claude',
      'rules|2 rules|.claude/rules',
      'skills|chưa có|-',
      'agents|chưa có|-',
      'commands|chưa có|-',
      'settings.json|980 B|.claude/settings.json',
    ],
  );
});

test('an opened .claude part lists its files below it (the Source tree has it open too)', () => {
  const dirs = new Map<string, DirLoad>([
    ['', ok(dir('.Claude'), file('CLAUDE.md', 10))],
    ['.Claude', ok(dir('rules'))],
    ['.Claude/rules', ok(file('tests.md', 2048), file('ui.md', 10))],
  ]);
  const rows = harnessRows(SETUP, dirs, new Set(['.Claude/rules']));
  const items = rows.filter((r) => r.kind === 'item').map((r) => (r.kind === 'item' ? `${r.depth}:${r.path}` : ''));
  assert.deepEqual(items.slice(2, 5), ['0:.Claude/rules', '1:.Claude/rules/tests.md', '1:.Claude/rules/ui.md']);
});

test('nothing for Claude Code in the project: one note; not listed yet: no rows', () => {
  const rows = harnessRows({ files: [], folder: null, settingsFiles: [] }, new Map([['', ok(file('README.md', 1))]]), new Set());
  assert.deepEqual(
    rows.map((r) => r.kind),
    ['note'],
  );
  assert.deepEqual(harnessRows(null, new Map(), new Set()), []);
});
