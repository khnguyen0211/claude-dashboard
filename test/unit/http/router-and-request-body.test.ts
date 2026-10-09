import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import type { IncomingMessage } from 'node:http';
import { Router, ok, createRouteContext } from '../../../src/interfaces/http/router.ts';
import { readJsonBody, readJsonObject } from '../../../src/interfaces/http/request-body.ts';
import {
  optionalBoolean,
  optionalIntegerArray,
  optionalObject,
  optionalString,
  requiredString,
} from '../../../src/interfaces/http/request-fields.ts';

/** A request whose body is fed by the test. */
function fakeRequest(url = '/'): PassThrough & { url: string } {
  return Object.assign(new PassThrough(), { url });
}
const asRequest = (r: PassThrough) => r as unknown as IncomingMessage;

test('router: method + segments must match; :params are captured and URI-decoded', () => {
  const router = new Router().get('/api/accounts', () => ok('list')).post('/api/accounts/:id/login/code', () => ok('code'), 'public');
  assert.equal(router.match('GET', '/api/accounts')?.route.access, 'session');
  const m = router.match('POST', '/api/accounts/acc%2D1/login/code');
  assert.deepEqual([m?.params, m?.route.access], [{ id: 'acc-1' }, 'public']);
  assert.equal(router.match('GET', '/api/accounts/acc-1/login/code'), null, 'method matters');
  assert.equal(router.match('POST', '/api/accounts/acc-1/login'), null, 'segment count matters');
  assert.throws(() => router.match('POST', '/api/accounts/%E0%A4/login/code'), { code: 'INVALID_REQUEST' });
});

test('route context: query parsed, body read once', async () => {
  const router = new Router().post('/x/:id', () => ok(null));
  const req = fakeRequest('/x/1?fresh=1');
  const match = router.match('POST', '/x/1');
  assert.ok(match);
  const ctx = createRouteContext(asRequest(req), match, true);
  assert.equal(ctx.query.get('fresh'), '1');
  req.end('{"a":1}');
  const [first, second] = await Promise.all([ctx.body(), ctx.body()]);
  assert.deepEqual(first, { a: 1 });
  assert.equal(first, second);
});

test('readJsonBody: empty -> {}, JSON parsed, multi-byte characters split across chunks', async () => {
  const empty = fakeRequest();
  empty.end();
  assert.deepEqual(await readJsonBody(asRequest(empty)), {});
  const req = fakeRequest();
  const bytes = Buffer.from(JSON.stringify({ name: 'Phạm Nguyễn' }));
  const promise = readJsonBody(asRequest(req));
  req.write(bytes.subarray(0, 14)); // cuts "ạ" in the middle
  req.end(bytes.subarray(14));
  assert.deepEqual(await promise, { name: 'Phạm Nguyễn' });
});

test('readJsonBody: invalid JSON -> INVALID_JSON; too large -> BODY_TOO_LARGE and the stream is destroyed (N8)', async () => {
  const bad = fakeRequest();
  bad.end('{nope');
  await assert.rejects(readJsonBody(asRequest(bad)), { code: 'INVALID_JSON' });

  const big = fakeRequest();
  const promise = readJsonBody(asRequest(big), 10);
  big.write('{"a":"0123456789"}');
  await assert.rejects(promise, { code: 'BODY_TOO_LARGE' });
  assert.equal(big.destroyed, true);
});

test('readJsonBody: a stream error rejects instead of hanging (N8)', async () => {
  const req = fakeRequest();
  const promise = readJsonBody(asRequest(req));
  req.destroy(new Error('socket hang up'));
  await assert.rejects(promise, /socket hang up/);
});

test('readJsonObject: arrays and primitives are INVALID_REQUEST', async () => {
  for (const raw of ['[1]', '"x"', '42', 'null']) {
    const req = fakeRequest();
    req.end(raw);
    await assert.rejects(readJsonObject(asRequest(req)), { code: 'INVALID_REQUEST' }, raw);
  }
});

test('request fields: typed access, wrong types rejected, absent/null tolerated where optional', () => {
  const body = { s: 'x', b: true, n: [1, 2], o: { id: 'c' }, nul: null, bad: 5 };
  assert.equal(optionalString(body, 's'), 'x');
  assert.equal(optionalString(body, 'missing'), undefined);
  assert.equal(optionalString(body, 'nul'), undefined);
  assert.throws(() => optionalString(body, 'bad'), { code: 'INVALID_REQUEST' });
  assert.throws(() => requiredString(body, 'missing'), { code: 'INVALID_REQUEST' });
  assert.equal(optionalBoolean(body, 'b'), true);
  assert.equal(optionalBoolean(body, 'missing'), false);
  assert.throws(() => optionalBoolean(body, 's'), { code: 'INVALID_REQUEST' });
  assert.deepEqual(optionalIntegerArray(body, 'n'), [1, 2]);
  assert.throws(() => optionalIntegerArray({ n: [1, '2'] }, 'n'), { code: 'INVALID_REQUEST' });
  assert.throws(() => optionalIntegerArray({ n: [1.5] }, 'n'), { code: 'INVALID_REQUEST' });
  assert.deepEqual(optionalObject(body, 'o'), { id: 'c' });
  assert.throws(() => optionalObject(body, 'n'), { code: 'INVALID_REQUEST' });
});
