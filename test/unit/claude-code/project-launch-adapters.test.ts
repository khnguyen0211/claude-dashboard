// Adapters behind projects (plan 04 T1.4-T1.6): the claude command line (only fixed flags + a checked
// UUID), safe window titles, Windows Terminal arguments, git branch from files, last conversation time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ClaudeConfigLayout } from '../../../src/infrastructure/claude-code/claude-config-layout.ts';
import { projectSlug } from '../../../src/infrastructure/claude-code/claude-project-dirs.ts';
import { claudeCommand, safeTitle, sessionScript } from '../../../src/infrastructure/claude-code/claude-session-opener.ts';
import { FsProjectFolders } from '../../../src/infrastructure/claude-code/fs-project-folders.ts';
import { windowsTerminalArgs } from '../../../src/infrastructure/os/open-windows-terminal.ts';
import { readGitHead } from '../../../src/infrastructure/system/git-head.ts';
import { homeDir } from '../../../src/infrastructure/system/home-dir.ts';

const UUID = '0405fe3d-fe27-4853-b2f0-47146a55d90f';

function tempDir(t: { after: (fn: () => void) => void }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-projects-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('claude command: fixed flags + checked UUIDs, always skipping permission prompts; a copy is made under a known id', () => {
  const COPY = '0405fe3d-fe27-4853-b2f0-47146a55d9ff';
  assert.equal(claudeCommand({ kind: 'new', sessionId: UUID }), `claude --dangerously-skip-permissions --session-id ${UUID}`);
  assert.equal(claudeCommand({ kind: 'resume', sessionId: UUID }), `claude --dangerously-skip-permissions --resume ${UUID}`);
  assert.equal(
    claudeCommand({ kind: 'fork', sessionId: UUID, copyId: COPY }),
    `claude --dangerously-skip-permissions --resume ${UUID} --fork-session --session-id ${COPY}`,
  );
  assert.equal(claudeCommand({ kind: 'choose' }), 'claude --dangerously-skip-permissions --resume', "Claude Code's own list");
  for (const bad of ['', 'x; calc', `${UUID} --evil`, UUID.toUpperCase().replace(/-/g, '')]) {
    assert.throws(() => claudeCommand({ kind: 'new', sessionId: bad }), { code: 'SESSION_ID_INVALID' }, bad);
    assert.throws(() => claudeCommand({ kind: 'fork', sessionId: UUID, copyId: bad }), { code: 'SESSION_ID_INVALID' }, bad);
  }
});

test('the account is chosen in the command: its own config folder, or none (also when the terminal had one set)', () => {
  const session = { kind: 'new', sessionId: UUID } as const;
  const claude = claudeCommand(session);
  assert.equal(sessionScript(session, 'C:\\Users\\o\\.claude-b'), `$env:CLAUDE_CONFIG_DIR = 'C:\\Users\\o\\.claude-b'; ${claude}`);
  assert.equal(
    sessionScript(session, "C:\\Users\\O'Neil\\.claude-b"),
    `$env:CLAUDE_CONFIG_DIR = 'C:\\Users\\O''Neil\\.claude-b'; ${claude}`,
  );
  assert.equal(sessionScript(session, null), `Remove-Item Env:CLAUDE_CONFIG_DIR -ErrorAction SilentlyContinue; ${claude}`);
});

test('window title: ASCII, nothing a shell would interpret, bounded', () => {
  assert.equal(safeTitle('Dự án · CRM'), 'Claude - Du an - CRM');
  assert.equal(safeTitle(`it's "x"; $(calc) & del %TEMP% | \`y\` \\z`), 'Claude - its x (calc) del TEMP y z');
  assert.ok(safeTitle('x'.repeat(200)).length <= 60);
});

test('Windows Terminal: new tab in the last window, folder + title, PowerShell command with ; escaped for wt', () => {
  const args = windowsTerminalArgs({
    title: 'Claude - CRM',
    command: "$Host.UI.RawUI.WindowTitle = 'x'; claude --resume a",
    cwd: 'C:\\work\\my app',
  });
  assert.deepEqual(args, [
    '-w',
    '0',
    'new-tab',
    '--title',
    'Claude - CRM',
    '-d',
    'C:\\work\\my app',
    'powershell.exe',
    '-NoExit',
    '-Command',
    "$Host.UI.RawUI.WindowTitle = 'x'\\; claude --resume a",
  ]);
});

test('Windows Terminal: a ; in the folder or the title is escaped too (wt splits commands on it; caught by a real run)', () => {
  const args = windowsTerminalArgs({ title: 'Claude - a;b', command: 'claude', cwd: 'C:/work/x; y' });
  assert.deepEqual([args[4], args[6]], ['Claude - a\\;b', 'C:/work/x\\; y']);
});

test('git branch read from files: repository, sub-folder, worktree, detached head, no repository', (t) => {
  const dir = tempDir(t);
  const repo = path.join(dir, 'repo');
  fs.mkdirSync(path.join(repo, '.git'), { recursive: true });
  fs.mkdirSync(path.join(repo, 'apps', 'web'), { recursive: true });
  fs.writeFileSync(path.join(repo, '.git', 'HEAD'), 'ref: refs/heads/feat/invoice\n');
  assert.deepEqual(readGitHead(repo), { root: repo, branch: 'feat/invoice' });
  assert.deepEqual(readGitHead(path.join(repo, 'apps', 'web')), { root: repo, branch: 'feat/invoice' });

  const worktree = path.join(dir, 'wt');
  fs.mkdirSync(path.join(repo, '.git', 'worktrees', 'wt'), { recursive: true });
  fs.writeFileSync(path.join(repo, '.git', 'worktrees', 'wt', 'HEAD'), 'ref: refs/heads/hotfix\n');
  fs.mkdirSync(worktree);
  fs.writeFileSync(path.join(worktree, '.git'), `gitdir: ${path.join(repo, '.git', 'worktrees', 'wt')}\n`);
  assert.deepEqual(readGitHead(worktree), { root: worktree, branch: 'hotfix' });

  fs.writeFileSync(path.join(repo, '.git', 'HEAD'), '4f2a9c1e0b\n');
  assert.deepEqual(readGitHead(repo), { root: repo, branch: null }, 'detached');
  const plain = path.join(dir, 'plain');
  fs.mkdirSync(plain);
  assert.equal(readGitHead(plain).branch, null);
});

test('project folders: usable folder check, last conversation time of exactly that folder', async (t) => {
  const home = tempDir(t);
  const layout = new ClaudeConfigLayout(home);
  const folders = new FsProjectFolders(() => layout);
  const project = path.join(home, 'work', 'crm');
  fs.mkdirSync(project, { recursive: true });
  assert.equal(folders.inspect(`"${project}"`).path, project, 'a path pasted quoted from Explorer');
  assert.throws(() => folders.inspect(homeDir()), { code: 'PROJECT_DIR_IS_HOME' });
  assert.throws(() => folders.inspect(path.dirname(homeDir())), { code: 'PROJECT_DIR_IS_HOME' }, 'a folder that contains the home folder');
  assert.throws(() => folders.inspect(path.parse(homeDir()).root), { code: 'PROJECT_DIR_IS_DRIVE_ROOT' });
  assert.equal(await folders.lastConversationAt(project), null);

  const slugDir = path.join(home, '.claude', 'projects', projectSlug(project));
  fs.mkdirSync(slugDir, { recursive: true });
  const empty = path.join(slugDir, 'aaaaaaaa-0000-4000-8000-000000000001.jsonl');
  const real = path.join(slugDir, 'aaaaaaaa-0000-4000-8000-000000000002.jsonl');
  fs.writeFileSync(real, '{"type":"user"}\n{"type":"assistant"}\n');
  fs.writeFileSync(empty, '{"type":"user"}\n');
  fs.utimesSync(real, new Date('2026-10-19T01:00:00Z'), new Date('2026-10-19T01:00:00Z'));
  fs.utimesSync(empty, new Date('2026-10-19T02:00:00Z'), new Date('2026-10-19T02:00:00Z'));
  assert.equal(await folders.lastConversationAt(project), '2026-10-19T02:00:00.000Z');
});
