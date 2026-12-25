#!/usr/bin/env node
// Status line entry (settings.json "statusLine"): Claude Code sends session JSON on stdin and shows what we print.
// Records the session's `prompt_cache` snapshot for the prompt hook, then prints "model · folder · cache state".
// Never fails loudly: a broken status line must not get in the owner's way.
import { DEFAULT_MIN_TOKENS, snapshotFromStatus, statusLine, withAccount } from './cache-guard-rules.mjs';
import { currentAccount, pruneOldStates, readState, readStdinJson, writeState } from './cache-guard-state.mjs';

const nowSec = Math.floor(Date.now() / 1000);
const minTokens = Number(process.env.CACHE_GUARD_MIN_TOKENS) || DEFAULT_MIN_TOKENS;

try {
  const status = await readStdinJson();
  const account = currentAccount();
  let snapshot = snapshotFromStatus(status, nowSec);
  if (status?.session_id) {
    const saved = readState(status.session_id);
    if (snapshot) {
      snapshot = withAccount(snapshot, saved.snapshot, account);
      // keep a pending "re-send to confirm" mark: a status line refresh must not cancel it
      writeState(status.session_id, { snapshot, lastBlock: saved.lastBlock ?? null });
      if (!saved.snapshot) pruneOldStates(); // once per new session is often enough
    } else {
      // right after a resume Claude Code has no prompt_cache yet: show what the last run recorded
      snapshot = saved.snapshot ?? null;
    }
  }
  process.stdout.write(statusLine(status, snapshot, nowSec, minTokens, account));
} catch {
  process.stdout.write('cache guard: status line error');
}
