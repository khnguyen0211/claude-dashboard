import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { SESSION_IDLE_MS, SESSION_MAX_MS, SessionStore } from '../../../src/infrastructure/auth/session-store.ts';

const requestWith = (setCookie: string) => ({ headers: { cookie: `other=1; ${setCookie.split(';')[0]}` } });

function clock() {
  let now = 1_000_000;
  return { now: () => now, advance: (ms: number) => (now += ms) };
}

test('cookie: HttpOnly, SameSite=Strict, 8h; a forged or missing cookie is not a session', () => {
  const store = new SessionStore();
  const cookie = store.create();
  assert.match(cookie, /^cad_session=[\w-]{43}; HttpOnly; SameSite=Strict; Path=\/; Max-Age=28800$/);
  assert.equal(store.isAuthenticated(requestWith(cookie)), true);
  assert.equal(store.isAuthenticated({ headers: { cookie: 'cad_session=forged' } }), false);
  assert.equal(store.isAuthenticated({ headers: {} }), false);
});

test('ends after 30 min idle (activity extends it) and after 8 h in total; logout clears it', () => {
  const c = clock();
  const store = new SessionStore({ now: c.now });
  const cookie = store.create();
  c.advance(SESSION_IDLE_MS - 1);
  assert.equal(store.isAuthenticated(requestWith(cookie)), true, 'activity refreshes the idle timer');
  c.advance(SESSION_IDLE_MS - 1);
  assert.equal(store.isAuthenticated(requestWith(cookie)), true);
  c.advance(SESSION_IDLE_MS + 1);
  assert.equal(store.isAuthenticated(requestWith(cookie)), false, 'idle');

  const busy = store.create();
  for (let t = 0; t < SESSION_MAX_MS; t += SESSION_IDLE_MS / 2) {
    c.advance(SESSION_IDLE_MS / 2);
    store.isAuthenticated(requestWith(busy));
  }
  c.advance(1); // the limit is "more than 8 h"
  assert.equal(store.isAuthenticated(requestWith(busy)), false, 'hard limit even when active');

  const other = store.create();
  assert.match(store.destroy(requestWith(other)), /Max-Age=0$/);
  assert.equal(store.isAuthenticated(requestWith(other)), false);
});

test('dev persistence: hashes survive a restart, the token itself is never written', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-sessions-'));
  try {
    const file = path.join(dir, 'dev-sessions.json');
    const c = clock();
    const cookie = new SessionStore({ persistFile: file, now: c.now }).create();
    const token = cookie.split(';')[0]?.split('=')[1] ?? '';
    assert.equal(fs.readFileSync(file, 'utf8').includes(token), false);
    assert.equal(new SessionStore({ persistFile: file, now: c.now }).isAuthenticated(requestWith(cookie)), true, 'after restart');
    c.advance(SESSION_IDLE_MS + 1);
    assert.equal(
      new SessionStore({ persistFile: file, now: c.now }).isAuthenticated(requestWith(cookie)),
      false,
      'expired ones are not restored',
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
