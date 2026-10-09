// Registered WebAuthn credentials (public keys only: nothing secret) in <data>/passkeys.json.
// A broken file is APP_DATA_FILE_INVALID, never "no passkeys": that would offer a new setup code
// and let anyone at the console enroll a passkey.
import type { WebAuthnCredential } from '@simplewebauthn/server';
import { readAppDataFile } from '../persistence/app-data-file.ts';
import { writeJsonAtomic } from '../persistence/json-file.ts';

interface StoredCredential {
  id: string;
  publicKey: string; // base64url
  counter: number;
  transports: string[];
  createdAt: string;
}

export class PasskeyCredentialStore {
  readonly #file: string;
  #cache: StoredCredential[] | null = null;

  constructor(file: string) {
    this.#file = file;
  }

  hasAny(): boolean {
    return this.#load().length > 0;
  }

  /** Credentials in the shape @simplewebauthn/server expects (public key as bytes). */
  list(): WebAuthnCredential[] {
    return this.#load().map((c) => ({
      id: c.id,
      publicKey: new Uint8Array(Buffer.from(c.publicKey, 'base64url')),
      counter: c.counter,
      transports: c.transports,
    }));
  }

  find(id: string): WebAuthnCredential | null {
    return this.list().find((c) => c.id === id) ?? null;
  }

  add(credential: WebAuthnCredential, createdAt = new Date()): void {
    this.#load().push({
      id: credential.id,
      publicKey: Buffer.from(credential.publicKey).toString('base64url'),
      counter: credential.counter,
      transports: credential.transports ?? [],
      createdAt: createdAt.toISOString(),
    });
    this.#save();
  }

  /** Signature counter after a successful assertion (detects cloned authenticators). */
  updateCounter(id: string, counter: number): void {
    const credential = this.#load().find((c) => c.id === id);
    if (!credential) return;
    credential.counter = counter;
    this.#save();
  }

  #load(): StoredCredential[] {
    if (!this.#cache) {
      const stored = readAppDataFile(this.#file);
      this.#cache = Array.isArray(stored) ? (stored as StoredCredential[]) : [];
    }
    return this.#cache;
  }

  #save(): void {
    writeJsonAtomic(this.#file, this.#cache ?? []);
  }
}
