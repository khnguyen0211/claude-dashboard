import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isClaudeCodeCliProcess, ancestorPids } from '../lib/accounts/claude-code-process-control.js';

const p = (Name, ExecutablePath, CommandLine = `"${ExecutablePath}"`) => ({ Name, ExecutablePath, CommandLine });

test('detects Claude Code CLI sessions (npm, VS Code extension, native installer, legacy node)', () => {
  assert.equal(isClaudeCodeCliProcess(p('claude.exe', 'C:\\nvm4w\\nodejs\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe')), true);
  assert.equal(isClaudeCodeCliProcess(p('claude.exe', 'C:\\Users\\u\\.vscode\\extensions\\anthropic.claude-code-2.1.0\\resources\\native-binary\\claude.exe')), true);
  assert.equal(isClaudeCodeCliProcess(p('claude.exe', 'C:\\Users\\u\\.local\\bin\\claude.exe')), true);
  assert.equal(isClaudeCodeCliProcess(p('node.exe', 'C:\\node\\node.exe', 'node C:\\npm\\node_modules\\@anthropic-ai\\claude-code\\cli.js')), true);
});

test('leaves the desktop app, the Chrome native host and unrelated processes alone', () => {
  assert.equal(isClaudeCodeCliProcess(p('claude.exe', 'C:\\Program Files\\WindowsApps\\Claude_2.1_x64__abc\\app\\claude.exe')), false);
  const host = 'C:\\ProgramData\\nvm\\v24\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe';
  assert.equal(isClaudeCodeCliProcess(p('claude.exe', host, `"${host}" "--chrome-native-host"`)), false);
  assert.equal(isClaudeCodeCliProcess(p('node.exe', 'C:\\node\\node.exe', 'node server.js')), false);
  assert.equal(isClaudeCodeCliProcess(p('chrome.exe', 'C:\\chrome.exe', 'chrome --claude-code')), false);
});

test('ancestor chain protects the process running the switch', () => {
  const procs = [{ ProcessId: 1, ParentProcessId: 0 }, { ProcessId: 5, ParentProcessId: 1 }, { ProcessId: 9, ParentProcessId: 5 }, { ProcessId: 7, ParentProcessId: 1 }];
  assert.deepEqual([...ancestorPids(procs, 9)].sort(), [1, 5, 9]);
});
