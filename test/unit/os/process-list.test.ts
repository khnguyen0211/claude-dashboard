import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePsOutput } from '../../../src/infrastructure/os/process-list.ts';

test('ps output: pid, parent, command name and arguments', () => {
  const out = '    1     0 /sbin/init splash\n  812     1 /usr/bin/node node /opt/claude-code/cli.js --resume\n\n';
  assert.deepEqual(parsePsOutput(out), [
    { ProcessId: 1, ParentProcessId: 0, Name: 'init', ExecutablePath: '/sbin/init', CommandLine: 'splash' },
    {
      ProcessId: 812,
      ParentProcessId: 1,
      Name: 'node',
      ExecutablePath: '/usr/bin/node',
      CommandLine: 'node /opt/claude-code/cli.js --resume',
    },
  ]);
});
