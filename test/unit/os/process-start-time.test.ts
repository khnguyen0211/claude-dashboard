// When a process started, asked of the real Windows: what tells a pid that is used again from the one that had it (plan 18 T3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { processStartedAt } from '../../../src/infrastructure/os/process-start-time.ts';

test('this process started when Node says it did; no such process = not known', { skip: process.platform !== 'win32' }, () => {
  const started = processStartedAt(process.pid);
  assert.ok(started !== null && Math.abs(started - performance.timeOrigin) < 5000, String(started));
  assert.equal(processStartedAt(4_000_004), null);
  assert.equal(processStartedAt(-1), null);
});
