#!/usr/bin/env node
// SessionStart hook entry: a conversation is resumed, or goes on under a new id. Continuing one with another account makes
// Claude Code ask and then work in a COPY (new session id, same process; checked with 2.1.358, plans/16 §3.2). The copy
// inherits what is known about the original's cache, so its first prompt is judged like the original's would be.
// `context_tokens` (documented for resume / fork) is the exact size the next prompt sends again.
// Prints nothing (stdout would go into Claude's context) and never fails: without data the guard lets prompts through.
import { snapshotAtStart } from './cache-guard-rules.mjs';
import { linkProcess, linkedSession, readState, readStdinJson, writeState } from './cache-guard-state.mjs';

try {
  const input = await readStdinJson();
  if (input?.session_id) {
    const own = readState(input.session_id);
    const from = input.source === 'fork' && !own.snapshot ? readState(linkedSession()) : own;
    const snapshot = snapshotAtStart(from.snapshot ?? null, input);
    if (snapshot) writeState(input.session_id, { snapshot, lastBlock: own.lastBlock ?? null });
    linkProcess(input.session_id);
  }
} catch {
  // fail open
}
process.exit(0);
