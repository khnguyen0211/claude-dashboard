import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DomainError } from '../../../src/domain/shared/domain-error.ts';
import { ERROR_MESSAGES_VI } from '../../../src/i18n/error-messages-vi.ts';
import { formatError, formatErrorAscii, formatErrorForConsole } from '../../../src/i18n/format-error.ts';
import { stripDiacritics } from '../../../src/domain/shared/text.ts';
import { HTTP_STATUS, toErrorResponse } from '../../../src/interfaces/http/http-error-mapper.ts';

test('DomainError carries code, params and details; the message is the code', () => {
  const err = new DomainError('DUPLICATE_ACCOUNT', { email: 'a@x.com' }, { details: { id: 'a' } });
  assert.equal(err.code, 'DUPLICATE_ACCOUNT');
  assert.deepEqual(err.params, { email: 'a@x.com' });
  assert.deepEqual(err.details, { id: 'a' });
  assert.equal(err.message, 'DUPLICATE_ACCOUNT');
  assert.ok(err instanceof Error);
  assert.deepEqual(new DomainError('ACCOUNT_NOT_FOUND').params, {});
});

test('DomainError.is narrows by code', () => {
  const err: unknown = new DomainError('ACCOUNT_ALREADY_SAVED');
  assert.equal(DomainError.is(err), true);
  assert.equal(DomainError.is(err, 'ACCOUNT_ALREADY_SAVED'), true);
  assert.equal(DomainError.is(err, 'ACCOUNT_NOT_FOUND'), false);
  assert.equal(DomainError.is(new Error('ACCOUNT_ALREADY_SAVED')), false);
});

const INTERNAL_VI = 'Lỗi nội bộ của dashboard. Xem console của server để biết chi tiết.';

test('Vietnamese messages, with the cause formatted for codes that explain another failure', () => {
  assert.equal(formatError(new DomainError('DUPLICATE_ACCOUNT', { email: 'b@x.com' }), 'vi'), 'Account b@x.com đã có trong dashboard.');
  const mismatch = new DomainError('SWITCH_RESULT_MISMATCH', { check: 'current-token-not-parked', email: 'a@x.com' });
  assert.equal(
    formatError(new DomainError('SWITCH_FAILED_RESTORED', {}, { cause: mismatch }), 'vi'),
    'Switch thất bại, đã khôi phục nguyên trạng: token của a@x.com không có trong kho của nó',
  );
  const eperm = Object.assign(new Error('EPERM: operation not permitted, rename'), { code: 'EPERM' });
  assert.match(formatError(new DomainError('SWITCH_FAILED_RESTORED', {}, { cause: eperm }), 'vi'), /: EPERM: operation not permitted/);
});

test('anything that is not a DomainError gets the generic message (no internals leak)', () => {
  assert.equal(formatError(new Error('ENOENT C:\\secret\\path'), 'vi'), INTERNAL_VI);
  assert.equal(formatError('boom', 'vi'), INTERNAL_VI);
});

test('the console and the CLI speak English; ASCII for the CLI: diacritics and đ removed, punctuation kept', () => {
  assert.equal(formatErrorForConsole(new DomainError('NOT_A_DRAFT')), 'Only a draft account can be discarded');
  assert.equal(stripDiacritics('Không có account "x". Đã huỷ — ổn'), 'Khong co account "x". Da huy — on');
  assert.equal(
    formatErrorAscii(new DomainError('ACCOUNT_QUERY_AMBIGUOUS', { query: 'pnk', known: 'a, b' })),
    '"pnk" matches several accounts: a, b',
  );
});

test('every code has a message and an HTTP status (also checked by the type system)', () => {
  assert.deepEqual(Object.keys(HTTP_STATUS).sort(), Object.keys(ERROR_MESSAGES_VI).sort());
  for (const [code, status] of Object.entries(HTTP_STATUS)) {
    assert.ok(status >= 400 && status < 600, code);
    if (status === 401) assert.equal(code, 'UNAUTHORIZED', '401 means "locked" to the pages: only for a missing session');
  }
});

test('toErrorResponse: status + message + code + details; unexpected errors -> 500, logged', () => {
  const logged: unknown[] = [];
  const log = (err: unknown) => logged.push(err);
  const sessions = [{ pid: 1 }];
  const conflict = toErrorResponse(new DomainError('SESSIONS_CHANGED', {}, { details: { sessions } }), 'vi', log);
  assert.equal(conflict.status, 409);
  assert.equal(conflict.body.code, 'SESSIONS_CHANGED');
  assert.deepEqual(conflict.body.sessions, sessions);
  assert.match(conflict.body.error, /session Claude Code mới/);
  assert.deepEqual(logged, [], 'expected errors are not logged');

  const forged = toErrorResponse(new DomainError('NOT_A_DRAFT', {}, { details: { error: 'x', code: 'y' } }), 'vi', log);
  assert.deepEqual(
    [forged.body.error, forged.body.code],
    [formatError(new DomainError('NOT_A_DRAFT'), 'vi'), 'NOT_A_DRAFT'],
    'details cannot override error/code',
  );

  const bug = new TypeError("Cannot read properties of undefined (reading 'x')");
  assert.deepEqual(toErrorResponse(bug, 'vi', log), { status: 500, body: { error: INTERNAL_VI, code: 'INTERNAL' } });
  assert.deepEqual(logged, [bug]);
});
