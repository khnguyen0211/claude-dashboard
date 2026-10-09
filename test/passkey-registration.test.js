// Adding a passkey when one exists needs a session AND a fresh step-up assertion (N4).
// Runs against a temp data dir with a fake stored credential: CAD_DATA_DIR is set before loading.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-passkey-'));
process.env.CAD_DATA_DIR = dataDir;
const withCredential = path.join(dataDir, 'passkeys.json');
fs.writeFileSync(withCredential, JSON.stringify([{ id: 'cred-1', publicKey: 'AAAA', counter: 0, transports: ['internal'] }]));
const { registrationOptions } = await import('../lib/auth/passkey-auth-service.js');

after(() => fs.rmSync(dataDir, { recursive: true, force: true }));

test('without a session: refused', async () => {
  await assert.rejects(registrationOptions({ authenticated: false }), { code: 'PASSKEY_NEEDS_SESSION' });
});

test('with a session but no step-up assertion: refused', async () => {
  await assert.rejects(registrationOptions({ authenticated: true }), { code: 'STEP_UP_REQUIRED' });
});

test('with a session and an assertion made for something else: refused', async () => {
  await assert.rejects(registrationOptions({ authenticated: true, assertion: { id: 'unknown-cred' } }), { code: 'PASSKEY_UNKNOWN' });
});
