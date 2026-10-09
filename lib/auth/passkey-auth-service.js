// WebAuthn (Windows Hello / platform passkey) registration + authentication.
// First registration requires a one-time setup code printed to the server console,
// so nobody else can enroll their own passkey before the owner does.
import crypto from 'node:crypto';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { hasCredentials, listCredentials, findCredential, addCredential, updateCounter } from './passkey-credential-store.js';

const RP_NAME = 'Claude Account Dashboard';
const RP_ID = 'localhost'; // WebAuthn needs a domain; 127.0.0.1 is not a valid RP ID
const CEREMONY_TIMEOUT_MS = 3 * 60 * 1000; // time the user has to answer the Windows Hello prompt
const CHALLENGE_TTL_MS = CEREMONY_TIMEOUT_MS + 30 * 1000;
const MAX_SETUP_ATTEMPTS = 5;

let expectedOrigin = null;
const challenges = new Map(); // challenge -> { exp, purpose } (single-use)
let setupCode = null;
let setupAttempts = 0;

export function initPasskeyAuth(port) {
  expectedOrigin = `http://localhost:${port}`;
  if (!hasCredentials()) rotateSetupCode();
}

function rotateSetupCode() {
  setupCode = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  setupAttempts = 0;
  console.log(`\n[passkey] Chưa có passkey. Mã setup để đăng ký lần đầu: ${setupCode}\n`);
}

function checkSetupCode(input) {
  if (!setupCode) return false; // no code issued: an empty input must not "match" an empty code
  const a = Buffer.from(String(input || ''));
  const b = Buffer.from(setupCode || '');
  const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!ok && ++setupAttempts >= MAX_SETUP_ATTEMPTS) rotateSetupCode(); // brute-force guard
  return ok;
}

/**
 * Each challenge is bound to a purpose ('register', 'login', 'delete:<id>', ...)
 * so an assertion made for one action can never be replayed for another.
 */
function rememberChallenge(options, purpose) {
  challenges.set(options.challenge, { exp: Date.now() + CHALLENGE_TTL_MS, purpose });
  return options;
}

/** Returns a single-use challenge checker for the verify functions. */
function expectChallenge(purpose) {
  return (challenge) => {
    const entry = challenges.get(challenge);
    challenges.delete(challenge);
    return Boolean(entry && entry.exp > Date.now() && entry.purpose === purpose);
  };
}

export function authStatus() {
  return { registered: hasCredentials() };
}

/**
 * Registration allowed: first-time with the setup code, or the owner adding a device, which needs
 * a session AND a fresh step-up assertion ("add-passkey:owner"): a stolen session cookie alone must
 * not be enough to enroll a permanent passkey.
 */
export async function registrationOptions({ setupCode: input, authenticated, assertion }) {
  if (hasCredentials()) {
    if (!authenticated) throw new Error('Đã có passkey. Hãy xác thực trước khi thêm thiết bị mới.');
    await verifyAuthentication(assertion, 'add-passkey:owner');
  } else if (!checkSetupCode(input)) {
    throw new Error('Mã setup không đúng (xem console của server).');
  }

  return rememberChallenge(
    await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID: RP_ID,
      userName: 'owner',
      userDisplayName: 'Dashboard owner',
      attestationType: 'none',
      timeout: CEREMONY_TIMEOUT_MS,
      excludeCredentials: listCredentials().map((c) => ({ id: c.id, transports: c.transports })),
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
      preferredAuthenticatorType: 'localDevice',
    }),
    'register',
  );
}

export async function verifyRegistration(response) {
  const { verified, registrationInfo } = await verifyRegistrationResponse({
    response,
    expectedChallenge: expectChallenge('register'),
    expectedOrigin,
    expectedRPID: RP_ID,
    requireUserVerification: true,
  });
  if (!verified) throw new Error('Đăng ký passkey thất bại');
  addCredential(registrationInfo.credential);
  setupCode = null; // one-time
  return true;
}

/** Options for a passkey assertion; `purpose` = 'login' or a step-up action like 'delete:<id>'. */
export async function authenticationOptions(purpose = 'login') {
  if (!hasCredentials()) throw new Error('Chưa đăng ký passkey');
  return rememberChallenge(
    await generateAuthenticationOptions({
      rpID: RP_ID,
      allowCredentials: listCredentials().map((c) => ({ id: c.id, transports: c.transports })),
      userVerification: 'required',
      timeout: CEREMONY_TIMEOUT_MS,
    }),
    purpose,
  );
}

/** Verifies an assertion created for `purpose`; throws if invalid, expired, or made for another purpose. */
export async function verifyAuthentication(response, purpose = 'login') {
  if (!response?.id) throw new Error('Cần xác thực passkey cho thao tác này');
  const credential = findCredential(response.id);
  if (!credential) throw new Error('Passkey không được nhận diện');
  let result;
  try {
    result = await verifyAuthenticationResponse({
      response,
      expectedChallenge: expectChallenge(purpose),
      expectedOrigin,
      expectedRPID: RP_ID,
      credential,
      requireUserVerification: true,
    });
  } catch (err) {
    console.warn(`[passkey] verify failed (${purpose}): ${err.message}`);
    throw new Error('Xác thực passkey không hợp lệ hoặc đã hết hạn cho thao tác này — thử lại.', { cause: err });
  }
  const { verified, authenticationInfo } = result;
  if (!verified) throw new Error('Xác thực thất bại');
  updateCounter(credential.id, authenticationInfo.newCounter);
  return true;
}
