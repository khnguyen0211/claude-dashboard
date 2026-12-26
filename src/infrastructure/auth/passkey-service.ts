// WebAuthn (Windows Hello / platform passkey): registration, login and step-up assertions.
// - The first registration needs a one-time 6-digit setup code printed on the server console, so
//   nobody can enroll a passkey before the owner. 5 wrong codes -> a new code.
// - Adding another passkey later needs a session AND a fresh step-up "add-passkey:owner" (N4).
// - Every challenge is bound to a purpose ('register', 'login', 'delete:<id>', ...) and is single
//   use: an assertion made for one action can never be replayed for another.
import crypto from 'node:crypto';
import * as simpleWebAuthn from '@simplewebauthn/server';
import type { AuthenticationResponseJSON, RegistrationResponseJSON } from '@simplewebauthn/server';
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { PasskeyCredentialStore } from './passkey-credential-store.ts';
import { OWNER_STEP_UP_ID, stepUpPurpose } from '../../domain/shared/step-up-purpose.ts';

const RP_NAME = 'Claude Account Dashboard';
const RP_ID = 'localhost'; // WebAuthn needs a domain; 127.0.0.1 is not a valid RP ID
const CEREMONY_TIMEOUT_MS = 3 * 60 * 1000; // time the user has to answer the Windows Hello prompt
const CHALLENGE_TTL_MS = CEREMONY_TIMEOUT_MS + 30 * 1000;
const MAX_SETUP_ATTEMPTS = 5;

/** The @simplewebauthn/server functions used here (tests replace them; no authenticator needed). */
export type WebAuthnLibrary = Pick<
  typeof simpleWebAuthn,
  'generateRegistrationOptions' | 'verifyRegistrationResponse' | 'generateAuthenticationOptions' | 'verifyAuthenticationResponse'
>;

export interface PasskeyServiceOptions {
  readonly credentials: PasskeyCredentialStore;
  /** Page origin the browser reports, e.g. http://localhost:4317. */
  readonly origin: string;
  readonly webauthn?: WebAuthnLibrary;
  readonly now?: () => number;
  /** Where the setup code is shown (the server console). */
  readonly announce?: (line: string) => void;
  readonly warn?: (line: string) => void;
}

export interface RegistrationRequest {
  readonly setupCode?: string | undefined;
  readonly assertion?: unknown;
  readonly authenticated: boolean;
}

export class PasskeyService {
  readonly #credentials: PasskeyCredentialStore;
  readonly #origin: string;
  readonly #webauthn: WebAuthnLibrary;
  readonly #now: () => number;
  readonly #announce: (line: string) => void;
  readonly #warn: (line: string) => void;
  readonly #challenges = new Map<string, { exp: number; purpose: string }>();
  #setupCode: string | null = null;
  #setupAttempts = 0;

  constructor({
    credentials,
    origin,
    webauthn = simpleWebAuthn,
    now = Date.now,
    announce = console.log,
    warn = console.warn,
  }: PasskeyServiceOptions) {
    this.#credentials = credentials;
    this.#origin = origin;
    this.#webauthn = webauthn;
    this.#now = now;
    this.#announce = announce;
    this.#warn = warn;
  }

  /** Call once at startup: issues the setup code when no passkey exists yet. */
  start(): void {
    if (!this.#credentials.hasAny()) this.#rotateSetupCode();
  }

  status(): { registered: boolean } {
    return { registered: this.#credentials.hasAny() };
  }

  async registrationOptions({ setupCode, assertion, authenticated }: RegistrationRequest) {
    if (this.#credentials.hasAny()) {
      if (!authenticated) throw new DomainError('PASSKEY_NEEDS_SESSION');
      await this.verifyAuthentication(assertion, stepUpPurpose('add-passkey', OWNER_STEP_UP_ID));
    } else if (!this.#checkSetupCode(setupCode)) {
      throw new DomainError('SETUP_CODE_INVALID');
    }
    const options = await this.#webauthn.generateRegistrationOptions({
      rpName: RP_NAME,
      rpID: RP_ID,
      userName: 'owner',
      userDisplayName: 'Dashboard owner',
      attestationType: 'none',
      timeout: CEREMONY_TIMEOUT_MS,
      excludeCredentials: this.#credentials.list().map((c) => ({ id: c.id, ...(c.transports ? { transports: c.transports } : {}) })),
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
      preferredAuthenticatorType: 'localDevice',
    });
    return this.#remember(options, 'register');
  }

  async verifyRegistration(response: unknown): Promise<void> {
    let result;
    try {
      result = await this.#webauthn.verifyRegistrationResponse({
        response: response as RegistrationResponseJSON,
        expectedChallenge: this.#expectChallenge('register'),
        expectedOrigin: this.#origin,
        expectedRPID: RP_ID,
        requireUserVerification: true,
      });
    } catch (err) {
      this.#warn(`[passkey] registration failed: ${err instanceof Error ? err.message : String(err)}`);
      throw new DomainError('PASSKEY_REGISTRATION_FAILED', {}, { cause: err });
    }
    const { verified, registrationInfo } = result;
    if (!verified || !registrationInfo) throw new DomainError('PASSKEY_REGISTRATION_FAILED');
    this.#credentials.add(registrationInfo.credential);
    this.#setupCode = null; // one-time
  }

  /** Options for an assertion; `purpose` = 'login' or a step-up like 'delete:<id>'. */
  async authenticationOptions(purpose = 'login') {
    if (!this.#credentials.hasAny()) throw new DomainError('PASSKEY_NOT_REGISTERED');
    const options = await this.#webauthn.generateAuthenticationOptions({
      rpID: RP_ID,
      allowCredentials: this.#credentials.list().map((c) => ({ id: c.id, ...(c.transports ? { transports: c.transports } : {}) })),
      userVerification: 'required',
      timeout: CEREMONY_TIMEOUT_MS,
    });
    return this.#remember(options, purpose);
  }

  /** Throws unless `response` is a valid, fresh assertion made for exactly `purpose`. */
  async verifyAuthentication(response: unknown, purpose = 'login'): Promise<void> {
    const id = (response as { id?: unknown } | null | undefined)?.id;
    if (typeof id !== 'string' || !id) throw new DomainError('STEP_UP_REQUIRED');
    const credential = this.#credentials.find(id);
    if (!credential) throw new DomainError('PASSKEY_UNKNOWN');
    let result;
    try {
      result = await this.#webauthn.verifyAuthenticationResponse({
        response: response as AuthenticationResponseJSON,
        expectedChallenge: this.#expectChallenge(purpose),
        expectedOrigin: this.#origin,
        expectedRPID: RP_ID,
        credential,
        requireUserVerification: true,
      });
    } catch (err) {
      this.#warn(`[passkey] verify failed (${purpose}): ${err instanceof Error ? err.message : String(err)}`);
      throw new DomainError('PASSKEY_ASSERTION_INVALID', {}, { cause: err });
    }
    if (!result.verified) throw new DomainError('PASSKEY_ASSERTION_INVALID');
    this.#credentials.updateCounter(credential.id, result.authenticationInfo.newCounter);
  }

  #rotateSetupCode(): void {
    this.#setupCode = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    this.#setupAttempts = 0;
    this.#announce(`\n[passkey] No passkey yet. Setup code for the first registration: ${this.#setupCode}\n`);
  }

  #checkSetupCode(input: string | undefined): boolean {
    if (!this.#setupCode) return false; // no code issued: an empty input must not "match"
    const a = Buffer.from(String(input ?? ''));
    const b = Buffer.from(this.#setupCode);
    const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
    if (!ok && ++this.#setupAttempts >= MAX_SETUP_ATTEMPTS) this.#rotateSetupCode(); // brute-force guard
    return ok;
  }

  #remember<T extends { challenge: string }>(options: T, purpose: string): T {
    this.#pruneExpired();
    this.#challenges.set(options.challenge, { exp: this.#now() + CHALLENGE_TTL_MS, purpose });
    return options;
  }

  /** Single-use checker: the challenge is consumed whether or not it matches. */
  #expectChallenge(purpose: string): (challenge: string) => boolean {
    return (challenge) => {
      const entry = this.#challenges.get(challenge);
      this.#challenges.delete(challenge);
      return Boolean(entry && entry.exp > this.#now() && entry.purpose === purpose);
    };
  }

  /** Abandoned ceremonies (dialog closed) would otherwise stay in memory forever. */
  #pruneExpired(): void {
    const now = this.#now();
    for (const [challenge, entry] of this.#challenges) if (entry.exp <= now) this.#challenges.delete(challenge);
  }
}
