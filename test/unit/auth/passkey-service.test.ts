// PasskeyService with a fake WebAuthn library: the authenticator is simulated, the rules under
// test are ours (setup code, N4 step-up for adding a passkey, purpose-bound single-use challenges).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PasskeyCredentialStore } from '../../../src/infrastructure/auth/passkey-credential-store.ts';
import { PasskeyService, type WebAuthnLibrary } from '../../../src/infrastructure/auth/passkey-service.ts';

interface FakeAssertion {
  id: string;
  challenge: string;
}

/** Simulates the browser + authenticator: an assertion simply echoes the challenge it signed. */
function fakeWebAuthn() {
  let n = 0;
  const lib = {
    generateRegistrationOptions: async () => ({ challenge: `reg-${++n}` }),
    generateAuthenticationOptions: async () => ({ challenge: `auth-${++n}` }),
    async verifyRegistrationResponse({
      response,
      expectedChallenge,
    }: {
      response: FakeAssertion;
      expectedChallenge: (c: string) => boolean;
    }) {
      if (!expectedChallenge(response.challenge)) throw new Error('Unexpected registration response challenge');
      return { verified: true, registrationInfo: { credential: { id: response.id, publicKey: new Uint8Array([1, 2]), counter: 0 } } };
    },
    async verifyAuthenticationResponse({
      response,
      expectedChallenge,
    }: {
      response: FakeAssertion;
      expectedChallenge: (c: string) => boolean;
    }) {
      if (!expectedChallenge(response.challenge)) throw new Error('Unexpected authentication response challenge');
      return { verified: true, authenticationInfo: { newCounter: 7 } };
    },
  };
  return lib as unknown as WebAuthnLibrary;
}

function setup({ withCredential = false } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-passkey-'));
  const file = path.join(dir, 'passkeys.json');
  if (withCredential)
    fs.writeFileSync(file, JSON.stringify([{ id: 'cred-1', publicKey: 'AAAA', counter: 0, transports: ['internal'], createdAt: 'x' }]));
  const announced: string[] = [];
  let now = 1_000_000;
  const service = new PasskeyService({
    credentials: new PasskeyCredentialStore(file),
    origin: 'http://localhost:4317',
    webauthn: fakeWebAuthn(),
    now: () => now,
    announce: (line) => announced.push(line),
    warn: () => {},
  });
  const setupCode = () => /: (\d{6})/.exec(announced.at(-1) ?? '')?.[1] ?? '';
  return {
    service,
    file,
    announced,
    setupCode,
    advance: (ms: number) => (now += ms),
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

test('first registration: needs the console setup code; 5 wrong codes rotate it', async () => {
  const t = setup();
  try {
    t.service.start();
    const first = t.setupCode();
    assert.match(first, /^\d{6}$/);
    for (let i = 0; i < 5; i++)
      await assert.rejects(t.service.registrationOptions({ setupCode: 'nope', authenticated: false }), { code: 'SETUP_CODE_INVALID' });
    assert.notEqual(t.setupCode(), first, 'rotated after 5 failures');
    const options = (await t.service.registrationOptions({ setupCode: t.setupCode(), authenticated: false })) as { challenge: string };
    await t.service.verifyRegistration({ id: 'cred-new', challenge: options.challenge });
    assert.deepEqual(t.service.status(), { registered: true });
    assert.equal(JSON.parse(fs.readFileSync(t.file, 'utf8'))[0].id, 'cred-new');
  } finally {
    t.cleanup();
  }
});

test('N4: adding a passkey later needs a session AND a step-up made for add-passkey:owner', async () => {
  const t = setup({ withCredential: true });
  try {
    await assert.rejects(t.service.registrationOptions({ authenticated: false }), { code: 'PASSKEY_NEEDS_SESSION' });
    await assert.rejects(t.service.registrationOptions({ authenticated: true }), { code: 'STEP_UP_REQUIRED' });
    await assert.rejects(t.service.registrationOptions({ authenticated: true, assertion: { id: 'unknown-cred' } }), {
      code: 'PASSKEY_UNKNOWN',
    });
    const forDelete = (await t.service.authenticationOptions('delete:a')) as { challenge: string };
    await assert.rejects(
      t.service.registrationOptions({ authenticated: true, assertion: { id: 'cred-1', challenge: forDelete.challenge } }),
      { code: 'PASSKEY_ASSERTION_INVALID' },
      'an assertion made for another action is refused',
    );
    const forAdd = (await t.service.authenticationOptions('add-passkey:owner')) as { challenge: string };
    const options = await t.service.registrationOptions({ authenticated: true, assertion: { id: 'cred-1', challenge: forAdd.challenge } });
    assert.ok(options);
  } finally {
    t.cleanup();
  }
});

test('step-up challenges: bound to their purpose, single use, expire; the counter is saved', async () => {
  const t = setup({ withCredential: true });
  try {
    const { challenge } = (await t.service.authenticationOptions('delete:a')) as { challenge: string };
    await assert.rejects(t.service.verifyAuthentication({ id: 'cred-1', challenge }, 'delete:b'), { code: 'PASSKEY_ASSERTION_INVALID' });
    await assert.rejects(
      t.service.verifyAuthentication({ id: 'cred-1', challenge }, 'delete:a'),
      { code: 'PASSKEY_ASSERTION_INVALID' },
      'consumed by the failed attempt',
    );

    const fresh = (await t.service.authenticationOptions('delete:a')) as { challenge: string };
    await t.service.verifyAuthentication({ id: 'cred-1', challenge: fresh.challenge }, 'delete:a');
    assert.equal(JSON.parse(fs.readFileSync(t.file, 'utf8'))[0].counter, 7);
    await assert.rejects(
      t.service.verifyAuthentication({ id: 'cred-1', challenge: fresh.challenge }, 'delete:a'),
      { code: 'PASSKEY_ASSERTION_INVALID' },
      'single use',
    );

    const late = (await t.service.authenticationOptions('delete:a')) as { challenge: string };
    t.advance(4 * 60 * 1000);
    await assert.rejects(
      t.service.verifyAuthentication({ id: 'cred-1', challenge: late.challenge }, 'delete:a'),
      { code: 'PASSKEY_ASSERTION_INVALID' },
      'expired',
    );
    await assert.rejects(t.service.verifyAuthentication(undefined, 'delete:a'), { code: 'STEP_UP_REQUIRED' });
  } finally {
    t.cleanup();
  }
});

test('no passkey yet: no login options', async () => {
  const t = setup();
  try {
    await assert.rejects(t.service.authenticationOptions(), { code: 'PASSKEY_NOT_REGISTERED' });
  } finally {
    t.cleanup();
  }
});

test('a broken passkeys.json is an error, never "no passkeys" (that would offer a new setup code)', () => {
  const t = setup();
  try {
    fs.writeFileSync(t.file, '[{broken');
    assert.throws(() => t.service.status(), { code: 'APP_DATA_FILE_INVALID' });
    assert.throws(() => t.service.start(), { code: 'APP_DATA_FILE_INVALID' });
    assert.deepEqual(t.announced, [], 'no setup code issued');
  } finally {
    t.cleanup();
  }
});

test('B9: an expired, reused or senseless registration answer is a refusal the page can explain, and can be done again', async () => {
  const t = setup();
  t.service.start();
  const register = async (wait = 0) => {
    const { challenge } = await t.service.registrationOptions({ setupCode: t.setupCode(), authenticated: false });
    t.advance(wait);
    return t.service.verifyRegistration({ id: 'cred-1', challenge });
  };
  await assert.rejects(register(4 * 60_000), { code: 'PASSKEY_REGISTRATION_FAILED' });
  for (const junk of [undefined, null, 'x', {}, { challenge: 'never made' }])
    await assert.rejects(t.service.verifyRegistration(junk), { code: 'PASSKEY_REGISTRATION_FAILED' });
  await register();
  assert.equal(t.service.status().registered, true);
  t.cleanup();
});
