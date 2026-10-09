import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findClaudeExecutable } from '../../../src/infrastructure/claude-code/claude-executable.ts';

const SKIP = process.platform !== 'win32' && 'Windows layouts';

function tempDirs() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-exe-'));
  const dir = (name: string) => {
    const d = path.join(root, name);
    fs.mkdirSync(d, { recursive: true });
    return d;
  };
  const touch = (file: string, content = '') => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  };
  return { root, dir, touch, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}

test("npm global install: the shim resolves to the package's native claude.exe (no shell needed)", { skip: SKIP }, () => {
  const t = tempDirs();
  try {
    const npm = t.dir('nodejs');
    t.touch(path.join(npm, 'claude.cmd'), '@ECHO off');
    const pkg = path.join(npm, 'node_modules', '@anthropic-ai', 'claude-code');
    t.touch(path.join(pkg, 'package.json'), JSON.stringify({ bin: { claude: 'bin/claude.exe' } }));
    t.touch(path.join(pkg, 'bin', 'claude.exe'));
    assert.deepEqual(findClaudeExecutable(npm, 'win32'), { kind: 'exe', file: path.join(pkg, 'bin', 'claude.exe') });
  } finally {
    t.cleanup();
  }
});

test('native installer exe, unknown wrappers via cmd, PATH order, nothing found', { skip: SKIP }, () => {
  const t = tempDirs();
  try {
    const native = t.dir('local-bin');
    const wrapper = t.dir('wrapper');
    const empty = t.dir('empty');
    t.touch(path.join(native, 'claude.exe'));
    t.touch(path.join(wrapper, 'claude.cmd'), '@node fake.mjs %*');
    const join = (...dirs: string[]) => dirs.join(path.delimiter);
    assert.deepEqual(findClaudeExecutable(join(empty, native, wrapper), 'win32'), { kind: 'exe', file: path.join(native, 'claude.exe') });
    assert.deepEqual(findClaudeExecutable(join(wrapper, native), 'win32'), { kind: 'cmd-script', file: path.join(wrapper, 'claude.cmd') });
    assert.equal(findClaudeExecutable(join(empty), 'win32'), null);
    assert.equal(findClaudeExecutable('', 'win32'), null);
  } finally {
    t.cleanup();
  }
});

test('a package.json without a native binary keeps the shim (run through cmd)', { skip: SKIP }, () => {
  const t = tempDirs();
  try {
    const npm = t.dir('nodejs');
    t.touch(path.join(npm, 'claude.cmd'));
    t.touch(path.join(npm, 'node_modules', '@anthropic-ai', 'claude-code', 'package.json'), JSON.stringify({ bin: { claude: 'cli.js' } }));
    assert.deepEqual(findClaudeExecutable(npm, 'win32'), { kind: 'cmd-script', file: path.join(npm, 'claude.cmd') });
  } finally {
    t.cleanup();
  }
});
