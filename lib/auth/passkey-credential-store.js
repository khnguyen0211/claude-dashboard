// Persists registered WebAuthn credentials (public keys only — nothing secret) in data/passkeys.json.
import path from 'node:path';
import { DATA_DIR } from '../app-paths.js';
import { writeJsonAtomic } from '../../src/infrastructure/persistence/json-file.ts';
import { readAppDataFile } from '../../src/infrastructure/persistence/app-data-file.ts';

const STORE_FILE = path.join(DATA_DIR, 'passkeys.json');

let cache = null;

function load() {
  if (!cache) {
    cache = readAppDataFile(STORE_FILE) ?? [];
  }
  return cache;
}

function save() {
  writeJsonAtomic(STORE_FILE, cache);
}

export function hasCredentials() {
  return load().length > 0;
}

/** Credentials in the shape @simplewebauthn/server expects (publicKey as bytes). */
export function listCredentials() {
  return load().map((c) => ({
    id: c.id,
    publicKey: Buffer.from(c.publicKey, 'base64url'),
    counter: c.counter,
    transports: c.transports,
  }));
}

export function findCredential(id) {
  return listCredentials().find((c) => c.id === id) || null;
}

export function addCredential(credential) {
  load().push({
    id: credential.id,
    publicKey: Buffer.from(credential.publicKey).toString('base64url'),
    counter: credential.counter,
    transports: credential.transports || [],
    createdAt: new Date().toISOString(),
  });
  save();
}

export function updateCounter(id, counter) {
  const c = load().find((x) => x.id === id);
  if (c) {
    c.counter = counter;
    save();
  }
}
