---
paths:
  - "src/application/accounts/**"
  - "src/application/operations/**"
  - "src/infrastructure/claude-code/file-token-vault.ts"
  - "src/infrastructure/claude-code/fs-vault-storage.ts"
  - "src/infrastructure/claude-code/vault-*.ts"
  - "src/infrastructure/persistence/**"
  - "src/infrastructure/system/**"
---

# Tokens, vaults and the switch (where a mistake loses an account)

- **Single active account:** every session uses the one live config `~/.claude` + `~/.claude.json` (never
  set `CLAUDE_CONFIG_DIR` for interactive work). Other accounts only park their token in `~/.claude-<id>`.
  The active account is DERIVED (the `accountUuid` logged in to `~/.claude`), never stored.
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
