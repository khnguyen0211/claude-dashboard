// Cache guard state: one small JSON per session, written by the status line (the only place Claude Code hands out
// `prompt_cache`) and read by the UserPromptSubmit hook (whose input does not carry it). Lives next to the installed
// scripts (`~/.claude/hooks/cache-guard/state/`), so terminals of every account share it: a conversation continued with
// another account finds what the first one recorded (plans/16 §3.2). CACHE_GUARD_STATE_DIR overrides it (tests, sandboxes).
// The claude dir is ~/.claude, or CLAUDE_CONFIG_DIR when set (documented: code.claude.com/docs/en/settings).
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const KEEP_DAYS = 14; // state of sessions untouched for two weeks is dropped

export function claudeDir(env = process.env) {
  return env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
}

export function stateDir(env = process.env) {
  return env.CACHE_GUARD_STATE_DIR || path.join(import.meta.dirname, 'state');
}

/**
 * Which account this terminal is signed in to, as a short hash (never the id itself), or null when unknown. Claude Code
 * keeps the account's details in its state file (claude-directory docs); the field names are not documented (seen
 * 2.1.358), so a change only takes the guard back to judging by time. Caches are per organization, hence that id first.
 */
export function currentAccount(env = process.env) {
  try {
    const file = path.join(env.CLAUDE_CONFIG_DIR || os.homedir(), '.claude.json');
    const { organizationUuid, accountUuid } = JSON.parse(fs.readFileSync(file, 'utf8')).oauthAccount;
    const id = organizationUuid || accountUuid;
    return id ? createHash('sha256').update(id).digest('hex').slice(0, 16) : null;
  } catch {
    return null;
  }
}

// Session ids are UUIDs; anything else must never become a path.
const safeId = (sessionId) => (/^[\w-]{1,100}$/.test(String(sessionId ?? '')) ? String(sessionId) : null);

function fileFor(sessionId, env) {
  const id = safeId(sessionId);
  return id ? path.join(stateDir(env), `${id}.json`) : null;
}

/** `{ snapshot, lastBlock }` of a session, or empty when nothing was recorded. */
export function readState(sessionId, env = process.env) {
  const file = fileFor(sessionId, env);
  if (!file) return {};
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
}

export function writeState(sessionId, state, env = process.env) {
  const file = fileFor(sessionId, env);
  if (!file) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(state));
  fs.renameSync(temp, file); // the hook never reads half a file
}

/**
 * Which session a Claude Code process works on: how a copy finds its original. Claude Code tells its hooks its own process
 * id (CLAUDE_PID, documented in env-vars); without it a copy simply starts without a state.
 */
const processFile = (env) => (/^\d+$/.test(env.CLAUDE_PID ?? '') ? `process-${env.CLAUDE_PID}` : null);

export function linkProcess(sessionId, env = process.env) {
  const file = processFile(env);
  if (file) writeState(file, { session: sessionId }, env);
}

export function linkedSession(env = process.env) {
  const file = processFile(env);
  return file ? (readState(file, env).session ?? null) : null;
}

export function pruneOldStates(env = process.env, nowMs = Date.now()) {
  const dir = stateDir(env);
  let names;
  try {
    names = fs.readdirSync(dir);
  } catch {
    return;
  }
  for (const name of names) {
    const file = path.join(dir, name);
    try {
      if (nowMs - fs.statSync(file).mtimeMs > KEEP_DAYS * 86_400_000) fs.rmSync(file, { force: true });
    } catch {
      // another session may be writing it; try again next time
    }
  }
}

/** Whole stdin as parsed JSON (Claude Code sends one object), or null. */
export async function readStdinJson() {
  let text = '';
  for await (const chunk of process.stdin) text += chunk;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
