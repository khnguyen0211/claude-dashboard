// Login sessions backed by an HttpOnly cookie. Kept in memory: restarting the server logs
// everyone out — except in dev mode (`npm run dev`), where sessions are also written to a file
// so that automatic restarts on code changes don't ask for Windows Hello again.
// Only a SHA-256 hash of each cookie token is stored, never the token itself.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const COOKIE = 'cad_session';
const IDLE_MS = 30 * 60 * 1000; // lock after 30 min without requests
const MAX_MS = 8 * 3600 * 1000; // hard limit per session
const PERSIST_LAST_SEEN_MS = 60 * 1000; // dev: refresh the file at most once a minute per session

const sessions = new Map(); // sha256(token) -> { createdAt, lastSeen, savedAt }
let persistFile = null;

const hash = (token) => crypto.createHash('sha256').update(token).digest('hex');

function readCookie(req) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return v.join('=');
  }
  return null;
}

const isExpired = (s, now) => now - s.lastSeen > IDLE_MS || now - s.createdAt > MAX_MS;

function save() {
  if (!persistFile) return;
  const now = Date.now();
  const live = [...sessions].filter(([, s]) => !isExpired(s, now)).map(([h, s]) => [h, { createdAt: s.createdAt, lastSeen: s.lastSeen }]);
  fs.mkdirSync(path.dirname(persistFile), { recursive: true });
  fs.writeFileSync(persistFile, JSON.stringify(Object.fromEntries(live)));
}

/** Dev mode: keep sessions across restarts (same idle/max limits still apply). */
export function enableSessionPersistence(file) {
  persistFile = file;
  try {
    const now = Date.now();
    for (const [h, s] of Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')))) {
      if (!isExpired(s, now)) sessions.set(h, { ...s, savedAt: s.lastSeen });
    }
  } catch {
    // no file yet / unreadable -> start empty
  }
}

/** True if the request carries a live session; refreshes its idle timer. */
export function isAuthenticated(req) {
  const token = readCookie(req);
  const key = token && hash(token);
  const s = key && sessions.get(key);
  if (!s) return false;
  const now = Date.now();
  if (isExpired(s, now)) {
    sessions.delete(key);
    save();
    return false;
  }
  s.lastSeen = now;
  if (persistFile && now - s.savedAt > PERSIST_LAST_SEEN_MS) {
    s.savedAt = now;
    save();
  }
  return true;
}

/** Creates a session and returns the Set-Cookie header value. */
export function createSession() {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  sessions.set(hash(token), { createdAt: now, lastSeen: now, savedAt: now });
  save();
  return `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${MAX_MS / 1000}`;
}

/** Destroys the request's session and returns a clearing Set-Cookie value. */
export function destroySession(req) {
  const token = readCookie(req);
  if (token) {
    sessions.delete(hash(token));
    save();
  }
  return `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0`;
}
