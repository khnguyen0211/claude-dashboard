---
paths:
  - "test/**"
---

# Test rules

- **Tests never touch the owner's real state and never start a real Claude.** Use `test/support/sandbox.js`
  (temp `CAD_HOME`, `CAD_DATA_DIR`, `CAD_ACCOUNTS_FILE`; refuses the real home) and the fake `claude` put
  first on PATH (`test/support/fake-claude.mjs`). Only `test/real-claude/` uses the real one, on purpose.
- **Bug fix = failing test first** (see it red), then the fix. Never delete or weaken a test to get green;
  change a characterization test only for an intended behaviour change and say why in the commit.
- Layers: `test/unit/<area>/` (pure logic, use cases with fakes from `test/support/*-fakes.ts`),
  `test/characterization/` (every HTTP endpoint + CLI through the real composition root), `test/ui/` (real
  browser: layout at 4 widths in `*-layout.ui.js`, real clicks in `*-actions.ui.js`).
- UI tests run with reduced motion and save screenshots to `test-output/ui/`: open and look at them.
- A new layout rule must be proven red on the broken layout before it is trusted.
- Unit tests in TypeScript import modules without DOM types only (root `tsc` has no DOM).
- `test/agent-evals/` runs the REAL `claude` on throwaway repo copies (costs tokens): never from `npm test`;
  grade on evidence (diff, commands, hook events), not on what the agent said. See `docs/agent-evals.md`.
- **A world where nothing breaks proves nothing.** Break it on purpose: `test/support/faults.js` (a held lock, a folder in use, Claude Code
  that fails, prints garbage or cuts a character), `fakeSessionManager` (`unread`, sessions that appear while others close). A fake
  behaves like the real thing after an action: what was closed is gone from its list.
- **Never wait a fixed time for something to happen**: wait for it, with a limit. A fixed wait is red on a busy machine, slow on a fast one.
- Snapshots (`test/snapshots/`, `CAD_UPDATE_SNAPSHOTS=1`) change only for a behaviour the plan allows; the commit says which.
