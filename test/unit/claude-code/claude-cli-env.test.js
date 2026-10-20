import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { claudeEnvFor, pathWithoutNodeModulesBin } from '../../../src/infrastructure/claude-code/claude-cli-env.ts';

const join = (...dirs) => dirs.join(path.delimiter);

test('drops the node_modules\\.bin entries npm run puts on PATH, keeps the rest in order', () => {
  const npmPath = join(
    'C:\\Users\\u\\dash\\node_modules\\.bin',
    'C:\\Users\\u\\node_modules\\.bin', // the stray old Claude Code lived here
    'C:\\nvm4w\\nodejs',
    'C:\\Windows\\System32',
  );
  assert.equal(pathWithoutNodeModulesBin(npmPath), join('C:\\nvm4w\\nodejs', 'C:\\Windows\\System32'));
  assert.equal(pathWithoutNodeModulesBin(join('/home/u/p/node_modules/.bin/', '/usr/bin')), '/usr/bin');
  assert.equal(pathWithoutNodeModulesBin(join('C:\\tools\\node_modules_backup', 'C:\\bin')), join('C:\\tools\\node_modules_backup', 'C:\\bin'));
});

test('claudeEnvFor: a `claude` started from inside a Claude Code session is not bound to that session (2.1.304)', () => {
  // What Claude Code 2.1.304 sets for the processes it starts. Inherited, they made the launched interactive
  // `claude` write NO transcript at all (seen 20/10/2026 while generating transcript fixtures).
  const fromInsideClaude = {
    CLAUDECODE: '1',
    CLAUDE_CODE_ENTRYPOINT: 'cli',
    CLAUDE_CODE_CHILD_SESSION: '1',
    CLAUDE_CODE_SESSION_ID: '30349640-6910-4fa0-ac8a-3c36b3dececa',
    CLAUDE_CODE_SESSION_ATTENDED: '1',
    CLAUDE_CODE_MESSAGING_SOCKET: 'x',
    CLAUDE_CODE_MESSAGING_TOKEN: 'x',
    CLAUDE_CODE_EXECPATH: 'C:\\claude.exe',
    CLAUDE_PID: '123',
    CLAUDE_EFFORT: 'high',
    CLAUDE_CODE_USE_BEDROCK: '1', // the owner's own configuration: kept
  };
  const env = claudeEnvFor({ envConfigDir: null }, fromInsideClaude);
  assert.deepEqual(Object.keys(env), ['CLAUDE_CODE_USE_BEDROCK']);
});

test('claudeEnvFor: live config for the active account, vault otherwise; nested-Claude vars and npm bins removed', () => {
  const base = { Path: join('C:\\Users\\u\\node_modules\\.bin', 'C:\\nvm4w\\nodejs'), CLAUDECODE: '1', CLAUDE_CODE_ENTRYPOINT: 'cli', CLAUDE_CONFIG_DIR: 'X', KEEP: 'y' };
  const active = claudeEnvFor({ envConfigDir: null }, base);
  assert.equal(active.Path, 'C:\\nvm4w\\nodejs'); // Windows spelling of PATH is handled too
  assert.equal('CLAUDECODE' in active || 'CLAUDE_CODE_ENTRYPOINT' in active || 'CLAUDE_CONFIG_DIR' in active, false);
  assert.equal(active.KEEP, 'y');
  assert.equal(claudeEnvFor({ envConfigDir: 'C:\\Users\\u\\.claude-acc-1' }, base).CLAUDE_CONFIG_DIR, 'C:\\Users\\u\\.claude-acc-1');
  assert.equal(base.Path.includes('node_modules'), true, 'the caller env is not modified');
});

test('claudeEnvFor: a sandboxed run (CAD_HOME) makes Claude Code resolve ~ inside the sandbox', () => {
  const env = claudeEnvFor({ envConfigDir: null }, { CAD_HOME: '/tmp/sandbox', USERPROFILE: '/home/u', HOME: '/home/u' });
  assert.equal(env.USERPROFILE, '/tmp/sandbox');
  assert.equal(env.HOME, '/tmp/sandbox');
  assert.equal(claudeEnvFor({ envConfigDir: null }, { USERPROFILE: '/home/u' }).USERPROFILE, '/home/u', 'unchanged otherwise');
});
