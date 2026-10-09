# CLAUDE.md

Local dashboard for multiple Claude Code accounts, gated by a Windows Hello passkey. Read `README.md` first: architecture, code conventions and how to extend are documented there.

Key rules when changing this project:

- Only show data that comes directly from Claude Code (profile, credentials metadata, API-reported token usage in session logs) or is a plain sum of it. Never show inferred values (e.g. rate-limit windows guessed from logs).
- Never return OAuth tokens from any API. Escape all dynamic HTML with `esc()` from `dashboard/html-escape.js`.
- Destructive or sensitive actions require a step-up passkey assertion bound to `<action>:<accountId>` (see `src/infrastructure/auth/passkey-service.ts`). Exception by owner's decision: switching the active account.
- Single-active-account model: every session uses the one live config `~/.claude` (never set `CLAUDE_CONFIG_DIR` for interactive work); other accounts only park their token in a vault `~/.claude-<id>`. Never copy a token: move it (see `lib/accounts/active-account-switcher.js`). Claude is always launched with `--dangerously-skip-permissions`.
- A switch closes EVERY Claude Code process (owner's decision; Claude desktop app excluded). Anything that touches tokens or starts a `claude` that may refresh one (switch, `claude -p`, login, logout) respects `accountSwitchLock` (`lib/accounts/account-switch-lock.js`). Multi-file token changes are all-or-nothing (`FileSnapshot` rollback).
- Everything about Claude Code's files, flags and output formats lives in `src/infrastructure/claude-code/` (the anti-corruption layer); other code uses its types/ports. Start `claude` only through `ClaudeCliRunner` (no shell; the npm shim resolves to the package's `claude.exe`).
- Every `claude` the app starts gets `--dangerously-skip-permissions` (`SKIP_PERMISSIONS_FLAG`) and the env from `claudeEnvFor` (drops npm's `node_modules\.bin` PATH entries, which once made the dashboard run a stray old Claude Code).
- Only rely on what Claude Code documents or prints (`claude --help`, `claude agents --json`, `claude auth …`, settings/hooks). Record the Claude Code version when a behaviour was verified; never invent flags or formats.
- User-facing failures are `DomainError('<CODE>', params)` (codes in `src/domain/shared/error-codes.ts`; TypeScript then requires the Vietnamese message and the HTTP status). Never throw Vietnamese text. Only infrastructure touches fs/child_process/os (`npm run depcruise`).
- Keep modules small (< 200 lines), kebab-case descriptive filenames, English code/comments, Vietnamese user-facing text.
- Run `npm run check` after changes (typecheck, lint, layer rules, tests; tests never start a real Claude: sandbox home `CAD_HOME` + fake `claude` from `test/support/`). `npm run test:real-claude` checks the process handling against real Claude Code (`--dangerously-skip-permissions`; only touches processes it starts). Test UI changes against a copy of the app on another port (`PORT=4399`, with `CAD_DATA_DIR` / `CAD_ACCOUNTS_FILE` pointing to copies) so the owner's real state (`%LOCALAPPDATA%\claude-account-dashboard`) is untouched.
