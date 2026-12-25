#!/usr/bin/env node
// UserPromptSubmit hook entry: runs after Enter, before the prompt reaches Claude. When the session's cache has gone
// cold (expired, or this terminal uses another account since) and re-caching it is big, block the prompt (documented: {"decision":"block","reason"} — the prompt never
// reaches Claude, so it costs no usage) and explain the cheaper ways out. Re-sending the same prompt confirms it.
// Fails open: any error, missing data or CACHE_GUARD_OFF=1 lets the prompt through untouched.
import { DEFAULT_MIN_TOKENS, decidePrompt } from './cache-guard-rules.mjs';
import { currentAccount, readState, readStdinJson, writeState } from './cache-guard-state.mjs';

try {
  const input = process.env.CACHE_GUARD_OFF === '1' ? null : await readStdinJson();
  if (input?.session_id) {
    const nowSec = Math.floor(Date.now() / 1000);
    const state = readState(input.session_id);
    const decision = decidePrompt({
      snapshot: state.snapshot ?? null,
      lastBlock: state.lastBlock ?? null,
      prompt: input.prompt,
      nowSec,
      account: currentAccount(),
      minTokens: Number(process.env.CACHE_GUARD_MIN_TOKENS) || DEFAULT_MIN_TOKENS,
    });
    if (decision.action === 'block') {
      writeState(input.session_id, { ...state, lastBlock: decision.block });
      process.stdout.write(JSON.stringify({ decision: 'block', reason: decision.message }));
    } else if (decision.action === 'allow-confirmed') {
      writeState(input.session_id, { ...state, lastBlock: null });
    }
  }
} catch {
  // fail open: never stop the owner because the guard broke
}
process.exit(0);
