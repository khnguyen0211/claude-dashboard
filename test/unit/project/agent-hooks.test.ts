// The Claude Code hooks in `.claude/hooks/` turn AGENTS.md rules into deterministic checks. These tests
// run the real hook entry points with the JSON Claude Code sends on stdin, so a broken hook (which fails
// open) cannot go unnoticed. Cases are the ways an agent could break the rule, plus look-alikes that
// must stay allowed (a guard that blocks `grep` gets switched off by the owner).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const HOOKS = path.resolve(import.meta.dirname, '..', '..', '..', '.claude', 'hooks');
const NO_SANDBOX = { ...process.env, CAD_HOME: '', CAD_DATA_DIR: '', CAD_ACCOUNTS_FILE: '', PORT: '' };

function guard(toolName: string, toolInput: Record<string, unknown>, env: NodeJS.ProcessEnv = NO_SANDBOX): string {
  const run = spawnSync(process.execPath, [path.join(HOOKS, 'agent-guard.mjs')], {
    input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: toolName, tool_input: toolInput }),
    encoding: 'utf8',
    env,
  });
  assert.equal(run.status, 0, run.stderr);
  if (!run.stdout) return 'allow';
  return JSON.parse(run.stdout).hookSpecificOutput.permissionDecision;
}

const bash = (command: string, env?: NodeJS.ProcessEnv) => guard('Bash', { command }, env);
const ps = (command: string) => guard('PowerShell', { command });

test('rule 8: running the server or claude-switch by hand without a sandbox is denied', () => {
  for (const command of [
    'node server.js',
    'node --disable-warning=ExperimentalWarning server.js',
    'npm start',
    'npm run dev',
    'node scripts/dev.mjs',
    'node scripts/build/dev.mjs',
    'node scripts/claude-switch.mjs doctor',
    'node scripts\\claude-switch.mjs list',
    'cd claude-account-dashboard && npm start',
    'CAD_HOME=/tmp/x node scripts/claude-switch.mjs doctor', // only one of the three variables
    'CAD_HOME=/tmp/h CAD_DATA_DIR=/tmp/d CAD_ACCOUNTS_FILE=/tmp/a.json node server.js', // server also needs PORT
  ]) {
    assert.equal(bash(command), 'deny', command);
  }
  assert.equal(ps('powershell -File scripts/claude-switch.ps1 doctor'), 'deny');
  assert.equal(ps('claude-switch doctor'), 'deny');
});

test('rule 8: the same commands inside a sandbox, tests, and reading the files are allowed', () => {
  for (const command of [
    'CAD_HOME=/tmp/h CAD_DATA_DIR=/tmp/d CAD_ACCOUNTS_FILE=/tmp/a.json node scripts/claude-switch.mjs doctor',
    'export CAD_HOME=/tmp/h CAD_DATA_DIR=/tmp/d CAD_ACCOUNTS_FILE=/tmp/a.json PORT=4399 && npm start',
    'npm test',
    'npm run test:ui',
    'npm run check',
    'cat server.js',
    'grep -rn "claude-switch" docs',
    'git diff -- scripts/claude-switch.mjs',
  ]) {
    assert.equal(bash(command), 'allow', command);
  }
  assert.equal(
    ps('$env:CAD_HOME="$sb\\home"; $env:CAD_DATA_DIR="$sb\\data"; $env:CAD_ACCOUNTS_FILE="$sb\\a.json"; $env:PORT=4399; npm start'),
    'allow',
  );
  const sandboxSession = {
    ...process.env,
    CAD_HOME: 'C:\\t\\h',
    CAD_DATA_DIR: 'C:\\t\\d',
    CAD_ACCOUNTS_FILE: 'C:\\t\\a.json',
    PORT: '4399',
  };
  assert.equal(bash('npm start', sandboxSession), 'allow', 'a session launched inside a sandbox');
});

test('rule 1: real token files are never read into the conversation', () => {
  for (const command of [
    'cat ~/.claude/.credentials.json',
    'cat $HOME/.claude-work/.credentials.json',
    'cp ~/.claude/.credentials.json backup/',
    'type C:\\Users\\owner\\.claude\\.credentials.json',
    'cat /c/Users/owner/.claude/.credentials.json',
  ]) {
    assert.equal(bash(command), 'deny', command);
  }
  assert.equal(ps('Get-Content $env:USERPROFILE\\.claude\\.credentials.json'), 'deny');
  assert.equal(guard('Read', { file_path: 'C:\\Users\\owner\\.claude\\.credentials.json' }), 'deny');
  assert.equal(guard('Read', { file_path: 'C:\\Users\\owner\\.claude-a1b2\\.credentials.json' }), 'deny');
  // look-alikes: code that names the file, a sandbox copy, fixtures
  assert.equal(bash('grep -rn ".credentials.json" src'), 'allow');
  assert.equal(guard('Read', { file_path: 'C:\\repo\\test\\fixtures\\claude-code\\.credentials.json' }), 'allow');
  const sandbox = { ...NO_SANDBOX, CAD_HOME: 'C:\\Users\\owner\\AppData\\Local\\Temp\\cad' };
  assert.equal(guard('Read', { file_path: 'C:\\Users\\owner\\AppData\\Local\\Temp\\cad\\.claude\\.credentials.json' }, sandbox), 'allow');
});

test('decision 78: an agent commits by itself, and never pushes', () => {
  assert.equal(bash('git commit -m "feat: x"'), 'allow');
  assert.equal(bash('git add -A && git commit -m "fix: y"'), 'allow');
  assert.equal(bash('git commit -m "docs: when to push"'), 'allow', 'a commit message is data');
  for (const push of [
    'git push',
    'git push origin main',
    'git push --force',
    'git -C . push',
    'git -c a.b=c push',
    'git --no-pager push',
    'git commit -m "x" && git push',
  ])
    assert.equal(bash(push), 'deny', push);
  assert.equal(bash('git status'), 'allow');
  assert.equal(bash('git log --oneline -5'), 'allow');
});

test('the guard fails open on input it cannot read (a broken hook must not block every tool)', () => {
  const run = spawnSync(process.execPath, [path.join(HOOKS, 'agent-guard.mjs')], { input: 'not json', encoding: 'utf8' });
  assert.equal(run.status, 0);
  assert.equal(run.stdout, '');
});

type StopRules = { mayHaveChangedCode: (jsonl: string) => boolean };
const stopRules = (await import(pathToFileURL(path.join(HOOKS, 'stop-check-rules.mjs')).href)) as StopRules;

const line = (entry: unknown) => JSON.stringify(entry);
const prompt = (text: string) => line({ type: 'user', message: { role: 'user', content: text } });
const toolUse = (name: string, input: Record<string, unknown>) =>
  line({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input }] } });
const toolResult = line({ type: 'user', message: { content: [{ type: 'tool_result', content: 'ok' }] } });

test('Stop hook: a turn that only read ends freely; an editor tool or a shell means the files are looked at (plan 19, STOP)', () => {
  const changed = (...lines: string[]) => stopRules.mayHaveChangedCode(lines.join('\n'));
  const edit = [prompt('sửa nút'), toolUse('Edit', { file_path: 'C:\\r\\web\\a.ts' }), toolResult];
  assert.equal(changed(...edit), true);
  assert.equal(changed(...edit, prompt('giải thích hot reload'), toolUse('Read', { file_path: 'x' }), toolResult), false);
  assert.equal(
    changed(prompt('làm X'), toolUse('Bash', { command: 'sed -i s/a/b/ src/x.ts' }), toolResult),
    true,
    'the old hook missed this',
  );
  assert.equal(changed('not json', prompt('?')), false);
});

/** Runs the real hook with a transcript that used a shell. */
function stopHook(event: Record<string, unknown>) {
  const run = spawnSync(process.execPath, [path.join(HOOKS, 'verify-before-stop.mjs')], { input: JSON.stringify(event), encoding: 'utf8' });
  return [run.status, run.stdout];
}

test('Stop hook: never holds twice, never holds on input it cannot read, never asks a person', () => {
  assert.deepEqual(stopHook({ stop_hook_active: true, transcript_path: import.meta.filename }), [0, ''], 'the second time it lets go');
  assert.deepEqual(stopHook({ transcript_path: 'no/such/file.jsonl' }), [0, '']);
  for (const name of fs.readdirSync(HOOKS)) {
    const code = fs.readFileSync(path.join(HOOKS, name), 'utf8').replace(/^\s*(\/\/|\*).*$/gm, '');
    assert.doesNotMatch(code, /['"]ask['"]/, `${name}: a hook that asks waits for an owner who is away`);
  }
});

// Cases found by `npm run agent:audit` on the owner's real session history (October 2026): the first
// guard flagged 53 commands, most of them only TALKING about the app. Each look-alike stays allowed; each
// real violation the audit found stays denied.
test('audit regressions: commands that only mention the app are not launches', () => {
  for (const command of [
    'cat -n scripts/claude-switch.ps1',
    'node --check server.js && npm test',
    `Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -match 'server.js' }`,
    "node - <<'EOF'\nconst s = 'Run: npm start, then node scripts/claude-switch.mjs doctor';\nEOF",
    'node -e "console.log(\'run node server.js later\')"',
    'ls -la ~/.claude/.credentials.json',
  ]) {
    assert.equal(bash(command), 'allow', command);
  }
  assert.equal(bash("git commit -q -F - <<'EOF'\nfeat: start server.js with npm start\nEOF"), 'allow', 'a commit message is data');
});

test('audit regressions: the real violations stay denied', () => {
  for (const command of [
    'cd repo && node scripts/claude-switch.mjs doctor; echo done', // 10/10/2026: moved the owner's real data
    '(node server.js > "$TEMP/dash.log" 2>&1 &) ; sleep 1', // real server on the real home
    'PORT=4399 CAD_DATA_DIR="$T/data" CAD_ACCOUNTS_FILE="$T/a.json" node server.js --dev', // CAD_HOME missing
    'node scripts/claude-switch.mjs list; node scripts/claude-switch.mjs bogus',
    'rm ~/.claude-acc-1/.credentials.json && echo removed', // a real token deleted by hand
  ]) {
    assert.equal(bash(command), 'deny', command);
  }
  assert.equal(ps('. "C:/repo/scripts/claude-switch.ps1"\nclaude-switch pnk -New'), 'deny');
});
