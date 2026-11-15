// When the server cannot start, the console says why in Vietnamese (busy port, corrupt data file, newer app.db)
// instead of a raw stack trace; only a real bug keeps its stack (that is what the owner needs to report it).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DomainError } from '../../../src/domain/shared/domain-error.ts';
import { describeStartupFailure } from '../../../src/interfaces/http/server-startup-failure.ts';

test('a busy port: which port, and what to do (no stack trace)', () => {
  const err = Object.assign(new Error('listen EADDRINUSE: address already in use 127.0.0.1:4317'), { code: 'EADDRINUSE' });
  const text = describeStartupFailure(err, 4317);
  assert.match(text, /4317/);
  assert.match(text, /đang được dùng/);
  assert.doesNotMatch(text, /\bat \S+:\d+/);
});

test('an expected failure (DomainError): its Vietnamese message, the low-level cause as a detail line', () => {
  const cause = new Error('file is not a database');
  const err = new DomainError('APP_DB_UNAVAILABLE', { file: 'C:\\data\\app.db', problem: 'cannot-open' }, { cause });
  const text = describeStartupFailure(err, 4317);
  assert.match(text, /Không mở được cơ sở dữ liệu/);
  assert.match(text, /file is not a database/);
  assert.doesNotMatch(text, /\bat \S+:\d+/);
});

test('a DomainError without a cause: only its message', () => {
  const text = describeStartupFailure(new DomainError('APP_DATA_FILE_INVALID', { file: 'C:\\data\\passkeys.json' }), 4317);
  assert.match(text, /passkeys\.json/);
  assert.equal(text.split('\n').length, 1);
});

test('anything else is a bug: the stack stays, so it can be reported', () => {
  const bug = new TypeError('boom');
  assert.equal(describeStartupFailure(bug, 4317), bug.stack);
  assert.equal(describeStartupFailure('weird', 4317), 'weird');
});
