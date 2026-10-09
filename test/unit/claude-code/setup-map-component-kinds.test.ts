import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { COMPONENT_KINDS } from '../../../src/infrastructure/claude-code/setup-map/component-kinds.ts';
import { inspectScopeDir, scopeHasConfig } from '../../../src/infrastructure/claude-code/setup-map/scope-dir-inspector.ts';

const write = (file: string, text: string) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};

/** One file that makes each kind present. */
const SAMPLES: Record<string, [string, string]> = {
  skills: ['skills/x/SKILL.md', '---\nname: x\n---'],
  agents: ['agents/a.md', '# a'],
  commands: ['commands/c.md', '# c'],
  outputStyles: ['output-styles/o.md', '# o'],
  rules: ['rules/r.md', 'rule'],
  settings: ['settings.json', '{}'],
  settingsLocal: ['settings.local.json', '{}'],
};

test('the registry drives the scope JSON keys (the dashboard reads these names)', () => {
  assert.deepEqual(
    COMPONENT_KINDS.map((k) => k.key),
    ['skills', 'ignoredSkillDirs', 'agents', 'commands', 'outputStyles', 'rules', 'settings', 'settingsLocal'],
  );
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-kinds-'));
  try {
    assert.deepEqual(Object.keys(inspectScopeDir(dir)), ['claudeDir', ...COMPONENT_KINDS.map((k) => k.key)]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('each configuration kind alone makes a scope "have its own config"; ignored skill folders do not', () => {
  for (const [kind, [rel, text]] of Object.entries(SAMPLES)) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-kinds-'));
    try {
      assert.equal(scopeHasConfig(inspectScopeDir(dir)), false, 'empty');
      write(path.join(dir, rel), text);
      assert.equal(scopeHasConfig(inspectScopeDir(dir)), true, kind);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-kinds-'));
  try {
    write(path.join(dir, 'skills', 'leftover', 'notes.txt'), 'no SKILL.md');
    const scope = inspectScopeDir(dir);
    assert.deepEqual(scope.ignoredSkillDirs, ['leftover']);
    assert.equal(scopeHasConfig(scope), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
