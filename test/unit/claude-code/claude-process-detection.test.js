import { test } from 'node:test';
import assert from 'node:assert/strict';
import { claudeCodeProcess, isChromeBridge, ancestorPids } from '../../../src/infrastructure/claude-code/claude-process-detection.ts';

const p = (Name, ExecutablePath, CommandLine = `"${ExecutablePath}"`) => ({ Name, ExecutablePath, CommandLine });
const isClaudeCodeProcess = (process) => claudeCodeProcess(process) === 'yes';
const HOST = 'C:\\ProgramData\\nvm\\v24\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe';

test('detects every Claude Code process (npm, VS Code extension, native installer, legacy node, Chrome bridge)', () => {
  assert.equal(isClaudeCodeProcess(p('claude.exe', 'C:\\nvm4w\\nodejs\\node_modules\\@anthropic-ai\\claude-code\\bin\\claude.exe')), true);
  assert.equal(isClaudeCodeProcess(p('claude.exe', 'C:\\Users\\u\\.vscode\\extensions\\anthropic.claude-code-2.1.0\\resources\\native-binary\\claude.exe')), true);
  assert.equal(isClaudeCodeProcess(p('claude.exe', 'C:\\Users\\u\\.local\\bin\\claude.exe')), true);
  assert.equal(isClaudeCodeProcess(p('node.exe', 'C:\\node\\node.exe', 'node C:\\npm\\node_modules\\@anthropic-ai\\claude-code\\cli.js')), true);
  // Owner's decision D6: the Chrome bridge is Claude Code too, a switch closes it
  assert.equal(isClaudeCodeProcess(p('claude.exe', HOST, `"${HOST}" "--chrome-native-host"`)), true);
});

test('leaves the desktop app and unrelated processes alone', () => {
  assert.equal(isClaudeCodeProcess(p('claude.exe', 'C:\\Program Files\\WindowsApps\\Claude_2.1_x64__abc\\app\\claude.exe')), false);
  assert.equal(isClaudeCodeProcess(p('node.exe', 'C:\\node\\node.exe', 'node server.js')), false);
  assert.equal(isClaudeCodeProcess(p('chrome.exe', 'C:\\chrome.exe', 'chrome --claude-code')), false);
});

test('T1: installed with WinGet it is Claude Code too; a claude in no known place is "unknown", the desktop app never is', () => {
  const local = 'C:\\Users\\u\\AppData\\Local';
  const places = {
    [`${local}\\Microsoft\\WinGet\\Packages\\Anthropic.ClaudeCode_Microsoft.Winget.Source_8wekyb3d8bbwe\\claude.exe`]: 'yes',
    [`${local}\\Microsoft\\WinGet\\Links\\claude.exe`]: 'yes',
    'D:\\tools\\claude.exe': 'unknown',
    [`${local}\\AnthropicClaude\\app-1.2.3\\claude.exe`]: 'no',
    'C:\\Program Files\\WindowsApps\\Claude_2.1_x64__abc\\app\\Claude.exe': 'no',
  };
  for (const [exe, expected] of Object.entries(places)) assert.equal(claudeCodeProcess(p('claude.exe', exe, 'claude')), expected, exe);
});

test('recognises the Chrome bridge by its flag', () => {
  assert.equal(isChromeBridge(p('claude.exe', HOST, `"${HOST}" "--chrome-native-host"`)), true);
  assert.equal(isChromeBridge(p('claude.exe', HOST, `"${HOST}" --dangerously-skip-permissions`)), false);
});

test('ancestor chain of a process includes itself', () => {
  const procs = [{ ProcessId: 1, ParentProcessId: 0 }, { ProcessId: 5, ParentProcessId: 1 }, { ProcessId: 9, ParentProcessId: 5 }, { ProcessId: 7, ParentProcessId: 1 }];
  assert.deepEqual([...ancestorPids(procs, 9)].sort(), [1, 5, 9]);
});
