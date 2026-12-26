---
paths:
  - "src/application/accounts/**"
  - "src/application/operations/**"
  - "src/infrastructure/claude-code/file-token-vault.ts"
  - "src/infrastructure/claude-code/fs-vault-storage.ts"
  - "src/infrastructure/claude-code/vault-*.ts"
  - "src/infrastructure/persistence/**"
  - "src/infrastructure/claude-code/claude-{cli-runner,session-*,process-*,login-*}.ts"
  - "src/application/projects/{launch-*,open-folder,terminal-opening}.ts"
  - "src/composition/**"
  - "src/infrastructure/system/**"
---

# Tokens, vaults and the switch (where a mistake loses an account)

- **One account for the machine, others side by side only through `LaunchProject`** (decision 87, plans/16): the machine's
  account uses the live config `~/.claude` + `~/.claude.json`. Another connected account may run a project's terminal in its
  own vault `~/.claude-<id>` (`CLAUDE_CONFIG_DIR`): its token stays there, and `AccountWorkspaces` first links / copies the
  owner's setup into the vault (what is shared = data, `shared-config-entries.json`; never the token, the profile, `sessions/`).
  Nothing else sets `CLAUDE_CONFIG_DIR` for interactive work. The active account is DERIVED (the `accountUuid` logged in to
  `~/.claude`), never stored. An account with a running terminal is not logged out or removed (`RunningAccounts`).
- **A token is moved, never copied** (Claude rotates refresh tokens: two copies = one dies). Only
  `TokenVault` moves tokens; it never returns a token, only facts and SHA-256 fingerprints.
- **Multi-file changes are sagas** (`runSaga` + `OperationJournal`): each step idempotent with a
  compensation, byte-for-byte snapshot, journal holds fingerprints only. `RecoverPendingSwitch` finishes or
  undoes a switch that died midway, at startup of the server AND the CLI. A new multi-file operation adds a
  record type + its own recovery.
- **The machine lock** (`SwitchLock`) is shared by the dashboard and the CLI; hold it for anything that
  writes tokens or `~/.claude*`.
- **Order of a switch:** compatibility check → lock → close every Claude Code session the owner confirmed
  (a new one meanwhile = `SESSIONS_CHANGED`) → merge legacy folders once → move tokens → verify identity →
  publish `AccountSwitched`. Closing sessions comes BEFORE any write.
- Policy refusals come from `AccountPolicy.assertAllowed` with the specific `DomainError` the UI explains.
- Reactions (cache invalidation, audit log) subscribe to `EventBus` events; don't call them from the use case.
- Tests for this area inject a failure at EVERY write and crash at every step, then check each token is in
  exactly one place (`test/unit/application/*switch*`, `token-move`, `recover-pending-switch`). Keep that.
- **A token is in one place on the whole disk, temp files included.** What an atomic write leaves when its process is killed is
  removed at the next start (`half-written-files.ts`). `npm run test:e2e` kills the real CLI before each of its file changes: run it
  after any change here.
- **Anything that opens a terminal, uses a token or removes a vault checks the lock right before it acts**, not only at the start: what
  comes in between (finding a conversation, Windows Hello) takes seconds. A new route says which kind it is in
  `test/characterization/route-kinds.test.js` (forgetting it is red).
- **A list of sessions that could not be read is not an empty list** (`unread`, `SESSIONS_UNKNOWN`); a `claude` in an unknown place is
  shown and asked about (`recognised: false`). The pages may show a list a few seconds old (`SharedSessionList`); what decides never does.
- **A pid alone names nobody**: Windows gives it to another program. Compare when the process started, or when the machine did.
- **Only what was just read is removed.** "It was stale a moment ago" let two processes hold the lock at once.
