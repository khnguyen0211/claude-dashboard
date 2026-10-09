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
