import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequestGuard } from '../src/interfaces/http/request-guard.ts';

const guard = createRequestGuard(4317);
const req = (headers, method = 'GET') => ({ method, headers: { host: 'localhost:4317', ...headers } });

test('accepts same-origin requests on localhost / 127.0.0.1', () => {
  assert.equal(guard(req({})), true);
  assert.equal(guard(req({ host: '127.0.0.1:4317' })), true);
  assert.equal(guard(req({ origin: 'http://localhost:4317', 'content-type': 'application/json' }, 'POST')), true);
});

test('rejects foreign Host (DNS rebinding) and foreign Origin (CSRF)', () => {
  assert.equal(guard(req({ host: 'evil.com' })), false);
  assert.equal(guard(req({ host: 'localhost:9999' })), false);
  assert.equal(guard(req({ origin: 'http://evil.com' })), false);
});

test('rejects non-JSON POST bodies', () => {
  assert.equal(guard(req({ 'content-type': 'text/plain' }, 'POST')), false);
  assert.equal(guard(req({}, 'POST')), false);
});
