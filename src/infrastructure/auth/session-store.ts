// Passkey login sessions behind an HttpOnly cookie. Only a SHA-256 hash of each cookie token is
// kept, never the token. Sessions end after 30 min idle or 8 h in total.
// In memory by default (restarting the server locks the dashboard). Dev mode (`npm run dev`)
// persists them to a file so automatic restarts on code changes don't ask for Windows Hello again.
import crypto from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { readJsonOrNull, writeJsonAtomic } from '../persistence/json-file.ts';

const COOKIE = 'cad_session';
export const SESSION_IDLE_MS = 30 * 60 * 1000;
export const SESSION_MAX_MS = 8 * 3600 * 1000;
/** Dev persistence: refresh the file at most once a minute per session. */
const PERSIST_LAST_SEEN_MS = 60 * 1000;

interface Session {
  createdAt: number;
  lastSeen: number;
  savedAt: number;
}

type RequestWithCookies = Pick<IncomingMessage, 'headers'>;

const hash = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

function readCookie(req: RequestWithCookies): string | null {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === COOKIE) return value.join('=');
  }
  return null;
}

export interface SessionStoreOptions {
  /** Dev mode: file that keeps sessions across restarts (hashes + timestamps only). */
  readonly persistFile?: string;
  readonly now?: () => number;
}

export class SessionStore {
  readonly #sessions = new Map<string, Session>(); // sha256(token) -> session
  readonly #persistFile: string | undefined;
  readonly #now: () => number;

  constructor({ persistFile, now = Date.now }: SessionStoreOptions = {}) {
    this.#persistFile = persistFile;
    this.#now = now;
    if (persistFile) this.#load(persistFile);
  }

  /** True if the request carries a live session; refreshes its idle timer. */
  isAuthenticated(req: RequestWithCookies): boolean {
    const token = readCookie(req);
    const key = token ? hash(token) : null;
    const session = key ? this.#sessions.get(key) : undefined;
    if (!key || !session) return false;
    const now = this.#now();
    if (this.#isExpired(session, now)) {
      this.#sessions.delete(key);
      this.#save();
      return false;
    }
    session.lastSeen = now;
    if (this.#persistFile && now - session.savedAt > PERSIST_LAST_SEEN_MS) {
      session.savedAt = now;
      this.#save();
    }
    return true;
  }

  /** Creates a session; returns the Set-Cookie header value. */
  create(): string {
    const token = crypto.randomBytes(32).toString('base64url');
    const now = this.#now();
    this.#sessions.set(hash(token), { createdAt: now, lastSeen: now, savedAt: now });
    this.#save();
    return `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MAX_MS / 1000}`;
  }

  /** Ends the request's session; returns a clearing Set-Cookie header value. */
  destroy(req: RequestWithCookies): string {
    const token = readCookie(req);
    if (token && this.#sessions.delete(hash(token))) this.#save();
    return `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`;
  }

  #isExpired(s: Session, now: number): boolean {
    return now - s.lastSeen > SESSION_IDLE_MS || now - s.createdAt > SESSION_MAX_MS;
  }

  #load(file: string): void {
    const saved = readJsonOrNull(file); // missing / unreadable: start empty (dev convenience only)
    if (!saved || typeof saved !== 'object') return;
    const now = this.#now();
    for (const [key, value] of Object.entries(saved as Record<string, Partial<Session>>)) {
      const createdAt = Number(value?.createdAt);
      const lastSeen = Number(value?.lastSeen);
      const session = { createdAt, lastSeen, savedAt: lastSeen };
      if (Number.isFinite(createdAt) && Number.isFinite(lastSeen) && !this.#isExpired(session, now)) this.#sessions.set(key, session);
    }
  }

  #save(): void {
    if (!this.#persistFile) return;
    const now = this.#now();
    const live = [...this.#sessions]
      .filter(([, s]) => !this.#isExpired(s, now))
      .map(([key, s]) => [key, { createdAt: s.createdAt, lastSeen: s.lastSeen }] as const);
    writeJsonAtomic(this.#persistFile, Object.fromEntries(live));
  }
}
